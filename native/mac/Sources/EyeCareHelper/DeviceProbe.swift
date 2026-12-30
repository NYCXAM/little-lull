import AppKit
import CoreAudio
import CoreMediaIO
import Darwin
import Foundation

struct DeviceUse: Codable {
    let mic_apps: [String]?
    let mic_unnamed: Int
    let camera: Bool?
}

/// Polls CoreAudio process objects and CoreMediaIO camera devices on separate utility queues
/// so a slow or hung driver never delays the 1 Hz tick loop or the other probe.
final class DeviceProbe {
    private static let pollIntervalSeconds = 2
    private static let maxAgeSeconds: TimeInterval = 10.0

    private let ownPid: pid_t = getpid()
    // Use .userInitiated so polling does not starve on saturated E-cores while remaining isolated from the 1 Hz main tick.
    private let micQueue = DispatchQueue(label: "com.adaptiveeyecare.helper.mic", qos: .userInitiated)
    private let camQueue = DispatchQueue(label: "com.adaptiveeyecare.helper.camera", qos: .userInitiated)
    private var micTimer: DispatchSourceTimer?
    private var camTimer: DispatchSourceTimer?

    private let lock = NSLock()
    private var micApps: [String]?
    private var micUnnamed: Int = 0
    private var micUpdatedAt: TimeInterval?
    private var cameraRunning: Bool?
    private var cameraUpdatedAt: TimeInterval?

    deinit {
        stop()
    }

    func start() {
        stop()

        let mt = DispatchSource.makeTimerSource(queue: micQueue)
        mt.schedule(deadline: .now(), repeating: .seconds(Self.pollIntervalSeconds), leeway: .milliseconds(200))
        mt.setEventHandler { [weak self] in
            self?.pollMicrophone()
        }
        micTimer = mt
        mt.resume()

        let ct = DispatchSource.makeTimerSource(queue: camQueue)
        ct.schedule(deadline: .now(), repeating: .seconds(Self.pollIntervalSeconds), leeway: .milliseconds(200))
        ct.setEventHandler { [weak self] in
            self?.pollCamera()
        }
        camTimer = ct
        ct.resume()
    }

    func stop() {
        micTimer?.cancel()
        micTimer = nil
        camTimer?.cancel()
        camTimer = nil
    }

    func snapshot() -> DeviceUse {
        lock.lock()
        let now = ProcessInfo.processInfo.systemUptime
        let mApps = micApps
        let mUnnamed = micUnnamed
        let mAt = micUpdatedAt
        let cam = cameraRunning
        let cAt = cameraUpdatedAt
        lock.unlock()

        let micFresh = mAt.map { now - $0 <= Self.maxAgeSeconds } ?? false
        let camFresh = cAt.map { now - $0 <= Self.maxAgeSeconds } ?? false
        return DeviceUse(
            mic_apps: micFresh ? mApps : nil,
            mic_unnamed: (micFresh && mApps != nil) ? mUnnamed : 0,
            camera: camFresh ? cam : nil
        )
    }

    private func pollMicrophone() {
        let result = Self.readMicrophone(ownPid: ownPid)
        let now = ProcessInfo.processInfo.systemUptime
        lock.lock()
        if let result {
            micApps = result.apps
            micUnnamed = result.unnamed
        } else {
            micApps = nil
            micUnnamed = 0
        }
        micUpdatedAt = now
        lock.unlock()
    }

    private func pollCamera() {
        let running = Self.readCamera()
        let now = ProcessInfo.processInfo.systemUptime
        lock.lock()
        cameraRunning = running
        cameraUpdatedAt = now
        lock.unlock()
    }

    private static func readMicrophone(ownPid: pid_t) -> (apps: [String], unnamed: Int)? {
        guard #available(macOS 14.2, *) else {
            return nil
        }
        let systemObject = AudioObjectID(kAudioObjectSystemObject)
        var listAddr = AudioObjectPropertyAddress(
            mSelector: AudioObjectPropertySelector(kAudioHardwarePropertyProcessObjectList),
            mScope: AudioObjectPropertyScope(kAudioObjectPropertyScopeGlobal),
            mElement: AudioObjectPropertyElement(kAudioObjectPropertyElementMain)
        )
        guard AudioObjectHasProperty(systemObject, &listAddr) else {
            return nil
        }

        let elemSize = MemoryLayout<AudioObjectID>.stride
        var processIDs: [AudioObjectID] = []
        var count = 0
        var gotList = false
        for _ in 0..<2 {
            var dataSize: UInt32 = 0
            let sizeStatus = AudioObjectGetPropertyDataSize(systemObject, &listAddr, 0, nil, &dataSize)
            guard sizeStatus == OSStatus(kAudioHardwareNoError) else {
                return nil
            }
            let capacity = Int(dataSize) / elemSize
            if capacity == 0 {
                return ([], 0)
            }
            var buffer = [AudioObjectID](repeating: 0, count: capacity)
            var actualSize = UInt32(capacity * elemSize)
            let readStatus = buffer.withUnsafeMutableBytes { rawBuf -> OSStatus in
                guard let base = rawBuf.baseAddress else { return OSStatus(-1) }
                return AudioObjectGetPropertyData(systemObject, &listAddr, 0, nil, &actualSize, base)
            }
            if readStatus == OSStatus(kAudioHardwareBadPropertySizeError) {
                continue
            }
            guard readStatus == OSStatus(kAudioHardwareNoError) else {
                return nil
            }
            processIDs = buffer
            count = min(capacity, Int(actualSize) / elemSize)
            gotList = true
            break
        }
        guard gotList else {
            return nil
        }

        var runningAddr = AudioObjectPropertyAddress(
            mSelector: AudioObjectPropertySelector(kAudioProcessPropertyIsRunningInput),
            mScope: AudioObjectPropertyScope(kAudioObjectPropertyScopeGlobal),
            mElement: AudioObjectPropertyElement(kAudioObjectPropertyElementMain)
        )
        var pidAddr = AudioObjectPropertyAddress(
            mSelector: AudioObjectPropertySelector(kAudioProcessPropertyPID),
            mScope: AudioObjectPropertyScope(kAudioObjectPropertyScopeGlobal),
            mElement: AudioObjectPropertyElement(kAudioObjectPropertyElementMain)
        )
        var bundleAddr = AudioObjectPropertyAddress(
            mSelector: AudioObjectPropertySelector(kAudioProcessPropertyBundleID),
            mScope: AudioObjectPropertyScope(kAudioObjectPropertyScopeGlobal),
            mElement: AudioObjectPropertyElement(kAudioObjectPropertyElementMain)
        )

        var bundleSet = Set<String>()
        var unnamed = 0
        for i in 0..<count {
            let procID = processIDs[i]

            var isRunning: UInt32 = 0
            var runningSize = UInt32(MemoryLayout<UInt32>.size)
            let runStatus = AudioObjectGetPropertyData(procID, &runningAddr, 0, nil, &runningSize, &isRunning)
            guard runStatus == OSStatus(kAudioHardwareNoError), isRunning != 0 else {
                continue
            }

            var pid: pid_t = 0
            var pidSize = UInt32(MemoryLayout<pid_t>.size)
            let pidStatus = AudioObjectGetPropertyData(procID, &pidAddr, 0, nil, &pidSize, &pid)
            guard pidStatus == OSStatus(kAudioHardwareNoError) else {
                continue
            }
            if pid == ownPid {
                continue
            }

            var rawPtr: UnsafeRawPointer?
            var bundleSize = UInt32(MemoryLayout<UnsafeRawPointer?>.size)
            let bundleStatus = withUnsafeMutablePointer(to: &rawPtr) { ptr in
                AudioObjectGetPropertyData(procID, &bundleAddr, 0, nil, &bundleSize, UnsafeMutableRawPointer(ptr))
            }
            if bundleStatus == OSStatus(kAudioHardwareBadObjectError) {
                continue
            }

            var bundleID = ""
            if bundleStatus == OSStatus(kAudioHardwareNoError), let ptr = rawPtr {
                let cfStr = Unmanaged<CFString>.fromOpaque(ptr).takeRetainedValue()
                bundleID = (cfStr as String).trimmingCharacters(in: .whitespacesAndNewlines)
            }
            if bundleID.isEmpty && pid > 0 {
                bundleID = (NSRunningApplication(processIdentifier: pid)?.bundleIdentifier ?? "")
                    .trimmingCharacters(in: .whitespacesAndNewlines)
            }

            if bundleID.isEmpty {
                unnamed += 1
            } else {
                bundleSet.insert(bundleID)
            }
        }

        return (bundleSet.sorted(), unnamed)
    }

    private static func readCamera() -> Bool? {
        let systemObject = CMIOObjectID(kCMIOObjectSystemObject)
        var devicesAddr = CMIOObjectPropertyAddress(
            mSelector: CMIOObjectPropertySelector(kCMIOHardwarePropertyDevices),
            mScope: CMIOObjectPropertyScope(kCMIOObjectPropertyScopeGlobal),
            mElement: CMIOObjectPropertyElement(kCMIOObjectPropertyElementMain)
        )
        guard CMIOObjectHasProperty(systemObject, &devicesAddr) else {
            return nil
        }

        let elemSize = MemoryLayout<CMIODeviceID>.stride
        var deviceIDs: [CMIODeviceID] = []
        var count = 0
        var gotList = false
        for _ in 0..<2 {
            var dataSize: UInt32 = 0
            let sizeStatus = CMIOObjectGetPropertyDataSize(systemObject, &devicesAddr, 0, nil, &dataSize)
            guard sizeStatus == OSStatus(kCMIOHardwareNoError) else {
                return nil
            }
            let capacity = Int(dataSize) / elemSize
            if capacity == 0 {
                return false
            }
            var buffer = [CMIODeviceID](repeating: 0, count: capacity)
            var dataUsed: UInt32 = 0
            let bufSize = UInt32(capacity * elemSize)
            let readStatus = buffer.withUnsafeMutableBytes { rawBuf -> OSStatus in
                guard let base = rawBuf.baseAddress else { return OSStatus(-1) }
                return CMIOObjectGetPropertyData(systemObject, &devicesAddr, 0, nil, bufSize, &dataUsed, base)
            }
            if readStatus == OSStatus(kCMIOHardwareBadPropertySizeError) {
                continue
            }
            guard readStatus == OSStatus(kCMIOHardwareNoError) else {
                return nil
            }
            deviceIDs = buffer
            count = min(capacity, Int(dataUsed) / elemSize)
            gotList = true
            break
        }
        guard gotList else {
            return nil
        }
        if count == 0 {
            return false
        }

        // Wildcard scope/element matches whether a camera driver or CMIOExtension exposes this flag on global or input scope.
        var runningAddr = CMIOObjectPropertyAddress(
            mSelector: CMIOObjectPropertySelector(kCMIODevicePropertyDeviceIsRunningSomewhere),
            mScope: CMIOObjectPropertyScope(kCMIOObjectPropertyScopeWildcard),
            mElement: CMIOObjectPropertyElement(kCMIOObjectPropertyElementWildcard)
        )
        var anyReadable = false
        for i in 0..<count {
            let devID = deviceIDs[i]
            var isRunning: UInt32 = 0
            var dataUsed: UInt32 = 0
            let devStatus = CMIOObjectGetPropertyData(
                devID,
                &runningAddr,
                0,
                nil,
                UInt32(MemoryLayout<UInt32>.size),
                &dataUsed,
                &isRunning
            )
            guard devStatus == OSStatus(kCMIOHardwareNoError) else {
                continue
            }
            anyReadable = true
            if isRunning != 0 {
                return true
            }
        }
        return anyReadable ? false : nil
    }
}
