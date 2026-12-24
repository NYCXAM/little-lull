import AppKit
import CoreGraphics
import CoreMedia
import CoreVideo
import Darwin
import Foundation
import ScreenCaptureKit

struct CaptureStatus: Codable {
    let active: Bool
    let mode: String
    let status: String
    let preflight_access: Bool
    let error: String
    let exclude_bundle_ids: [String]
    let exclude_self: Bool
    let excluded_apps_matched: [String]
    let frame_count: Int
    let frame_width: Int
    let frame_height: Int
    let mean_luma: Double?
    let patch_p10: Double?
    let patch_p50: Double?
    let patch_p90: Double?
    let patch_min: Double?
    let patch_max: Double?
    let patches_count: Int
    let capture_ms: Double?
    let compute_ms: Double?
    let total_ms: Double?
}

struct PatchStats {
    let meanLuma: Double
    let p10: Double
    let p50: Double
    let p90: Double
    let minVal: Double
    let maxVal: Double
    let patchesCount: Int
    let computeMs: Double
}

final class CaptureProbe: NSObject, SCStreamOutput, SCStreamDelegate {
    private let lock = NSLock()
    private let sampleQueue = DispatchQueue(label: "com.adaptiveeyecare.lab.capture", qos: .userInitiated)
    private var active = false
    private var mode = "screenshot" // "screenshot" or "stream"
    private var statusText = "stopped"
    private var lastError = ""
    private var excludeBundleIds: [String] = []
    private var excludeSelf = false
    private var excludedMatched: [String] = []

    private var frameCount = 0
    private var frameWidth = 0
    private var frameHeight = 0
    private var lastStats: PatchStats?
    private var lastCaptureMs: Double?
    private var lastTotalMs: Double?

    private var timer: DispatchSourceTimer?
    private var stream: SCStream?
    private var streamRunning = false
    private var inFlight = false
    private var currentDisplayID: CGDirectDisplayID = CGMainDisplayID()
    private var cachedFilter: (displayID: CGDirectDisplayID, key: String, filter: SCContentFilter, cfg: SCStreamConfiguration, matched: [String])?
    private weak var windowProbe: WindowProbe?
    private weak var dimmerProbe: DimmerProbe?

    init(windowProbe: WindowProbe, dimmerProbe: DimmerProbe) {
        self.windowProbe = windowProbe
        self.dimmerProbe = dimmerProbe
        super.init()
    }

    func overlaysChanged() {
        let shouldReconfig: Bool = lock.withLock {
            self.cachedFilter = nil
            return self.active && self.excludeSelf && self.mode == "stream"
        }
        if shouldReconfig {
            Task { await self.reconfigureStream() }
        }
    }

    func setExclusions(bundleIds: [String], excludeSelf: Bool) {
        lock.lock()
        self.excludeBundleIds = bundleIds
        self.excludeSelf = excludeSelf
        self.cachedFilter = nil
        let wasActive = self.active
        let curMode = self.mode
        lock.unlock()
        if wasActive && curMode == "stream" {
            // Reapply filter on running stream
            Task { await self.reconfigureStream() }
        }
    }

    func start(mode: String, excludeBundleIds: [String]?, excludeSelf: Bool?) {
        stop()
        lock.lock()
        self.active = true
        self.mode = (mode == "stream") ? "stream" : "screenshot"
        if let ids = excludeBundleIds { self.excludeBundleIds = ids }
        if let ex = excludeSelf { self.excludeSelf = ex }
        self.statusText = "starting"
        self.lastError = ""
        self.frameCount = 0
        self.lastStats = nil
        self.lastCaptureMs = nil
        self.lastTotalMs = nil
        let selectedMode = self.mode
        lock.unlock()

        if selectedMode == "stream" {
            Task { await self.startStream() }
        } else {
            startScreenshotLoop()
        }
    }

    func stop() {
        lock.lock()
        active = false
        statusText = "stopped"
        inFlight = false
        cachedFilter = nil
        let existingTimer = timer
        timer = nil
        let existingStream = stream
        stream = nil
        streamRunning = false
        lock.unlock()

        existingTimer?.cancel()
        if let s = existingStream {
            Task { try? await s.stopCapture() }
        }
    }

    private func startScreenshotLoop() {
        let t = DispatchSource.makeTimerSource(queue: sampleQueue)
        t.schedule(deadline: .now() + .milliseconds(100), repeating: .seconds(1), leeway: .milliseconds(25))
        t.setEventHandler { [weak self] in
            self?.triggerOneScreenshot()
        }
        lock.lock()
        timer = t
        lock.unlock()
        t.resume()
    }

    private func buildFilterAndConfig(for targetDisplayID: CGDirectDisplayID) async throws -> (SCContentFilter, SCStreamConfiguration, [String]) {
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)
        guard let display = content.displays.first(where: { $0.displayID == targetDisplayID }) ?? content.displays.first else {
            throw NSError(domain: "EyeCareLab", code: 1, userInfo: [NSLocalizedDescriptionKey: "no_display"])
        }

        let (wantedBundles, wantSelf): (Set<String>, Bool) = lock.withLock {
            (Set(self.excludeBundleIds), self.excludeSelf)
        }

        var excludedApps: [SCRunningApplication] = []
        var matchedNames: [String] = []
        for app in content.applications {
            let matchBundle = !app.bundleIdentifier.isEmpty && wantedBundles.contains(app.bundleIdentifier)
            let matchName = wantedBundles.contains(app.applicationName)
            if matchBundle || matchName {
                excludedApps.append(app)
                matchedNames.append(app.bundleIdentifier.isEmpty ? app.applicationName : app.bundleIdentifier)
            }
        }

        let overlayIDs: Set<UInt32> = wantSelf ? Set(dimmerProbe?.overlayWindowIDs() ?? []) : []
        let filter: SCContentFilter
        if excludedApps.isEmpty && !overlayIDs.isEmpty {
            let excludedWins = content.windows.filter { overlayIDs.contains($0.windowID) }
            if !excludedWins.isEmpty {
                matchedNames.append("overlay:\(excludedWins.map { String($0.windowID) }.sorted().joined(separator: ","))")
            }
            filter = SCContentFilter(display: display, excludingWindows: excludedWins)
        } else if !overlayIDs.isEmpty {
            let excludedPids = Set(excludedApps.map { $0.processID })
            let excludedWins = content.windows.filter { win in
                if overlayIDs.contains(win.windowID) { return true }
                if let app = win.owningApplication, excludedPids.contains(app.processID) { return true }
                return false
            }
            matchedNames.append("overlay:\(overlayIDs.sorted().map(String.init).joined(separator: ","))")
            filter = SCContentFilter(display: display, excludingWindows: excludedWins)
        } else {
            filter = SCContentFilter(display: display, excludingApplications: excludedApps, exceptingWindows: [])
        }

        // Request full physical / backing pixels (NOT downscaled logical points).
        var pixelW = Int(display.width)
        var pixelH = Int(display.height)
        if let mode = CGDisplayCopyDisplayMode(display.displayID) {
            pixelW = mode.pixelWidth
            pixelH = mode.pixelHeight
        } else {
            let scale = Int(NSScreen.screens.first(where: {
                ($0.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? CGDirectDisplayID) == display.displayID
            })?.backingScaleFactor ?? 2.0)
            pixelW = Int(display.width) * max(1, scale)
            pixelH = Int(display.height) * max(1, scale)
        }

        let cfg = SCStreamConfiguration()
        cfg.width = pixelW
        cfg.height = pixelH
        cfg.pixelFormat = kCVPixelFormatType_32BGRA
        cfg.showsCursor = false
        cfg.scalesToFit = false
        cfg.minimumFrameInterval = CMTime(value: 1, timescale: 1)
        cfg.queueDepth = 2
        return (filter, cfg, matchedNames)
    }

    private func triggerOneScreenshot() {
        lock.lock()
        guard active && !inFlight else {
            lock.unlock()
            return
        }
        inFlight = true
        lock.unlock()

        let targetDisplay = windowProbe?.foregroundDisplayID() ?? CGMainDisplayID()

        Task {
            defer {
                self.lock.withLock {
                    self.inFlight = false
                }
            }
            let t0 = CFAbsoluteTimeGetCurrent()
            do {
                let cacheKey: String = self.lock.withLock {
                    "\(self.excludeBundleIds.sorted().joined(separator: ","))|\(self.excludeSelf)"
                }
                let cached = self.lock.withLock { () -> (SCContentFilter, SCStreamConfiguration, [String])? in
                    if let c = self.cachedFilter, c.displayID == targetDisplay, c.key == cacheKey {
                        return (c.filter, c.cfg, c.matched)
                    }
                    return nil
                }
                let (filter, cfg, matched): (SCContentFilter, SCStreamConfiguration, [String])
                if let hit = cached {
                    (filter, cfg, matched) = hit
                } else {
                    let built = try await self.buildFilterAndConfig(for: targetDisplay)
                    self.lock.withLock {
                        self.cachedFilter = (targetDisplay, cacheKey, built.0, built.1, built.2)
                    }
                    (filter, cfg, matched) = built
                }
                let image = try await SCScreenshotManager.captureImage(contentFilter: filter, configuration: cfg)
                let t1 = CFAbsoluteTimeGetCurrent()
                let captureMs = (t1 - t0) * 1000.0

                // Compute mean luma + 96 sparse patches strictly in memory, then discard image immediately.
                let stats: PatchStats? = autoreleasepool {
                    Self.analyzeCGImage(image)
                }
                let t2 = CFAbsoluteTimeGetCurrent()

                self.lock.withLock {
                    if self.active {
                        self.excludedMatched = matched
                        self.frameWidth = image.width
                        self.frameHeight = image.height
                        self.lastCaptureMs = captureMs
                        self.lastStats = stats
                        self.lastTotalMs = (t2 - t0) * 1000.0
                        self.frameCount += 1
                        self.statusText = (stats != nil) ? "ok" : "invalid_surface"
                        self.lastError = ""
                    }
                }
            } catch {
                let nsErr = error as NSError
                let denied = (nsErr.domain == SCStreamErrorDomain && nsErr.code == SCStreamError.userDeclined.rawValue) ||
                    nsErr.localizedDescription.localizedCaseInsensitiveContains("declined") ||
                    nsErr.localizedDescription.localizedCaseInsensitiveContains("permission")
                self.lock.withLock {
                    if self.active {
                        self.statusText = denied ? "denied" : "error"
                        self.lastError = "\(nsErr.domain)(\(nsErr.code)): \(nsErr.localizedDescription)"
                    }
                }
            }
        }
    }

    private func startStream() async {
        let targetDisplay = windowProbe?.foregroundDisplayID() ?? CGMainDisplayID()
        do {
            let (filter, cfg, matched) = try await buildFilterAndConfig(for: targetDisplay)
            let s = SCStream(filter: filter, configuration: cfg, delegate: self)
            try s.addStreamOutput(self, type: .screen, sampleHandlerQueue: sampleQueue)
            try await s.startCapture()
            let shouldStop: Bool = lock.withLock {
                if active {
                    stream = s
                    streamRunning = true
                    currentDisplayID = targetDisplay
                    excludedMatched = matched
                    statusText = "ok"
                    lastError = ""
                    return false
                }
                return true
            }
            if shouldStop {
                try? await s.stopCapture()
            }
        } catch {
            let nsErr = error as NSError
            let denied = (nsErr.domain == SCStreamErrorDomain && nsErr.code == SCStreamError.userDeclined.rawValue) ||
                nsErr.localizedDescription.localizedCaseInsensitiveContains("declined") ||
                nsErr.localizedDescription.localizedCaseInsensitiveContains("permission")
            lock.withLock {
                if active {
                    statusText = denied ? "denied" : "error"
                    lastError = "\(nsErr.domain)(\(nsErr.code)): \(nsErr.localizedDescription)"
                }
            }
        }
    }

    private func reconfigureStream() async {
        let state: (SCStream, CGDirectDisplayID)? = lock.withLock {
            guard active, let s = stream else { return nil }
            return (s, windowProbe?.foregroundDisplayID() ?? currentDisplayID)
        }
        guard let (s, targetDisplay) = state else { return }
        do {
            let (filter, cfg, matched) = try await buildFilterAndConfig(for: targetDisplay)
            try await s.updateContentFilter(filter)
            try await s.updateConfiguration(cfg)
            lock.withLock {
                excludedMatched = matched
                currentDisplayID = targetDisplay
            }
        } catch {
            let nsErr = error as NSError
            lock.withLock {
                lastError = "\(nsErr.domain)(\(nsErr.code)): \(nsErr.localizedDescription)"
            }
        }
    }

    func stream(_ stream: SCStream, didStopWithError error: any Error) {
        let nsErr = error as NSError
        lock.lock()
        if active {
            statusText = "stream_stopped"
            lastError = "\(nsErr.domain)(\(nsErr.code)): \(nsErr.localizedDescription)"
            streamRunning = false
        }
        lock.unlock()
    }

    private static let machTimebase: mach_timebase_info_data_t = {
        var info = mach_timebase_info_data_t()
        mach_timebase_info(&info)
        return info
    }()

    private static func machTicksToMs(_ ticks: UInt64) -> Double {
        guard machTimebase.denom > 0 else { return 0.0 }
        let numer = UInt64(machTimebase.numer)
        let denom = UInt64(machTimebase.denom)
        let ns = (ticks / denom) * numer + ((ticks % denom) * numer) / denom
        return Double(ns) / 1_000_000.0
    }

    func stream(_ stream: SCStream, didOutputSampleBuffer sampleBuffer: CMSampleBuffer, of type: SCStreamOutputType) {
        // Use one clock (mach_absolute_time) for both capture latency and compute time.
        // Per ScreenCaptureKit SCStream.h, SCStreamFrameInfo.displayTime is in mach_absolute_time ticks.
        let recvMach = mach_absolute_time()
        guard type == .screen, sampleBuffer.isValid else { return }
        guard let attachments = CMSampleBufferGetSampleAttachmentsArray(sampleBuffer, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]],
              let statusRaw = attachments.first?[.status] as? Int,
              let status = SCFrameStatus(rawValue: statusRaw),
              status == .complete else {
            return
        }
        guard let pixelBuffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }

        var captureMs: Double? = nil
        if let dispNum = attachments.first?[.displayTime] as? NSNumber {
            let dispMach = dispNum.uint64Value
            if recvMach >= dispMach {
                captureMs = Self.machTicksToMs(recvMach - dispMach)
            } else {
                // WindowServer may deliver a composited frame a few ms ahead of its scheduled VSync displayTime.
                captureMs = -Self.machTicksToMs(dispMach - recvMach)
            }
        }

        CVPixelBufferLockBaseAddress(pixelBuffer, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(pixelBuffer, .readOnly) }

        let w = CVPixelBufferGetWidth(pixelBuffer)
        let h = CVPixelBufferGetHeight(pixelBuffer)
        let bytesPerRow = CVPixelBufferGetBytesPerRow(pixelBuffer)
        guard let base = CVPixelBufferGetBaseAddress(pixelBuffer) else { return }

        let stats = Self.analyzeBGRA(ptr: base.assumingMemoryBound(to: UInt8.self), width: w, height: h, bytesPerRow: bytesPerRow)
        let doneMach = mach_absolute_time()
        let computeMs = Self.machTicksToMs(doneMach >= recvMach ? (doneMach - recvMach) : 0)
        let totalMs = (captureMs ?? 0.0) + computeMs

        lock.lock()
        if active {
            frameWidth = w
            frameHeight = h
            lastCaptureMs = captureMs
            lastStats = stats.map {
                PatchStats(
                    meanLuma: $0.meanLuma,
                    p10: $0.p10,
                    p50: $0.p50,
                    p90: $0.p90,
                    minVal: $0.minVal,
                    maxVal: $0.maxVal,
                    patchesCount: $0.patchesCount,
                    computeMs: computeMs
                )
            }
            lastTotalMs = totalMs
            frameCount += 1
            statusText = (stats != nil) ? "ok" : "invalid_surface"
            lastError = ""
        }
        lock.unlock()
    }

    private static func analyzeCGImage(_ image: CGImage) -> PatchStats? {
        let w = image.width
        let h = image.height
        guard w >= 128, h >= 96 else { return nil }
        guard let provider = image.dataProvider, let data = provider.data, let ptr = CFDataGetBytePtr(data) else {
            return nil
        }
        let bpp = image.bitsPerPixel / 8
        let bpr = image.bytesPerRow
        guard bpp == 4 else { return nil }
        let bitmapInfo = image.bitmapInfo
        let isBGRA = (bitmapInfo.rawValue & CGBitmapInfo.byteOrderMask.rawValue) == CGBitmapInfo.byteOrder32Little.rawValue
        return analyzeBGRA(ptr: ptr, width: w, height: h, bytesPerRow: bpr, isBGRA: isBGRA)
    }

    /// Computes 96 sparse patches (12x8 grid of 128x96 pixels, matching native/features.h)
    /// and overall mean luminance strictly in memory. Never persists pixels.
    private static func analyzeBGRA(ptr: UnsafePointer<UInt8>, width: Int, height: Int, bytesPerRow: Int, isBGRA: Bool = true) -> PatchStats? {
        guard width >= 128, height >= 96 else { return nil }
        let t0 = CFAbsoluteTimeGetCurrent()

        let cols = 12
        let rowsGrid = 8
        let patchW = 128
        let patchH = 96
        let inv255 = 1.0 / 255.0
        var patchMeans = [Double](repeating: 0.0, count: cols * rowsGrid)
        var totalSum = 0.0

        let availW = width - patchW
        let availH = height - patchH
        let rOff = isBGRA ? 2 : 0
        let gOff = 1
        let bOff = isBGRA ? 0 : 2

        for py in 0..<rowsGrid {
            let oy = ((2 * py + 1) * availH) / (2 * rowsGrid)
            for px in 0..<cols {
                let ox = ((2 * px + 1) * availW) / (2 * cols)
                var sum = 0.0
                for dy in 0..<patchH {
                    let rowPtr = ptr.advanced(by: (oy + dy) * bytesPerRow + ox * 4)
                    var rowSum = 0.0
                    for dx in 0..<patchW {
                        let base = dx * 4
                        let r = Double(rowPtr[base + rOff])
                        let g = Double(rowPtr[base + gOff])
                        let b = Double(rowPtr[base + bOff])
                        rowSum += 0.2126 * r + 0.7152 * g + 0.0722 * b
                    }
                    sum += rowSum
                }
                let mean = (sum * inv255) / Double(patchW * patchH)
                patchMeans[py * cols + px] = mean
                totalSum += mean
            }
        }

        let sorted = patchMeans.sorted()
        let computeMs = (CFAbsoluteTimeGetCurrent() - t0) * 1000.0
        return PatchStats(
            meanLuma: totalSum / Double(patchMeans.count),
            p10: sorted[9],
            p50: sorted[48],
            p90: sorted[86],
            minVal: sorted.first ?? 0.0,
            maxVal: sorted.last ?? 0.0,
            patchesCount: patchMeans.count,
            computeMs: computeMs
        )
    }

    func status() -> CaptureStatus {
        lock.lock()
        defer { lock.unlock() }
        let r4: (Double?) -> Double? = { v in v.map { ($0 * 10000).rounded() / 10000 } }
        let r2: (Double?) -> Double? = { v in v.map { ($0 * 100).rounded() / 100 } }
        return CaptureStatus(
            active: active,
            mode: mode,
            status: statusText,
            preflight_access: CGPreflightScreenCaptureAccess(),
            error: lastError,
            exclude_bundle_ids: excludeBundleIds,
            exclude_self: excludeSelf,
            excluded_apps_matched: excludedMatched,
            frame_count: frameCount,
            frame_width: frameWidth,
            frame_height: frameHeight,
            mean_luma: r4(lastStats?.meanLuma),
            patch_p10: r4(lastStats?.p10),
            patch_p50: r4(lastStats?.p50),
            patch_p90: r4(lastStats?.p90),
            patch_min: r4(lastStats?.minVal),
            patch_max: r4(lastStats?.maxVal),
            patches_count: lastStats?.patchesCount ?? 0,
            capture_ms: r2(lastCaptureMs),
            compute_ms: r2(lastStats?.computeMs),
            total_ms: r2(lastTotalMs)
        )
    }
}
