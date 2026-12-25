import AppKit
import CoreGraphics
import CoreMedia
import CoreVideo
import Darwin
import Foundation
import ScreenCaptureKit

/// Separate `--capture` screen-analysis process for macOS.
/// - Captures the display holding the foreground window at 1x logical point resolution (32BGRA, sRGB, SDR, no cursor).
/// - Never requests Screen Recording permission (only preflight); exits with `blocked: screen_permission` if denied/revoked.
/// - Checks excluded apps (normal/floating windows only, ignoring menu bar icons) before AND after each frame AND via SCContentFilter.
/// - Drops frames with `displayTime < windowSwitchMach + 120ms`, rejects frames older than 1.5s, emits `no_update` when static after
///   initial analysis, and actively grabs one frame via SCScreenshotManager if no valid frame arrives within 2s after a switch.
/// - Stops capture on lock/sleep/user-switch, checks `<EYE_DATA_DIR>/STOP`, stops on 3 consecutive compute > 50 ms (`sustained_overhead`),
///   and exits immediately on stdin EOF.
final class CaptureRunner: NSObject, SCStreamOutput, SCStreamDelegate {
    private let lock = NSLock()
    private let sampleQueue = DispatchQueue(label: "com.adaptiveeyecare.capture.sample", qos: .userInitiated)
    private let analyzer = FeatureAnalyzer()

    private let excludedBundles: Set<String>
    private let excludeCategoryGames: Bool
    private let gameOverrides: Set<String>
    private let stopFilePath: String?
    private var gameCategoryCache: [URL: Bool] = [:]

    // Documented + supplemental lock/sleep state
    private var screenAsleep = false
    private var systemSleeping = false
    private var sessionActive = true
    private var distScreenLocked = false
    private var displayNeedsReset = false

    // Active window tracking (updated on activation notifications + 100ms poll)
    private var trackedFrontWinID: UInt32 = 0
    private var windowSwitchMach: UInt64 = mach_absolute_time()
    private var lastAnalyzedWinID: UInt32 = 0
    private var lastAnalyzedRegion = FeatureRegion()
    private var analyzedCurrentWindow = false
    private var waitingSinceMach: UInt64 = mach_absolute_time()
    private var fallbackInFlight = false
    private var slowCount = 0

    // Latest eligible frame from SCStream (single slot, no queue, released as soon as consumed/replaced)
    private var latestPixelBuffer: CVPixelBuffer?
    private var latestDisplayMach: UInt64 = 0
    private var latestFrameWinID: UInt32 = 0
    private var latestFrameDisplayID: CGDirectDisplayID = 0
    private var latestFrameIsFresh = false

    // Active SCStream + filter state
    private var stream: SCStream?
    private var streamStarting = false
    private var streamDisplayID: CGDirectDisplayID = 0
    private var streamWidth: Int = 0
    private var streamHeight: Int = 0
    private var filterExcludedPids: Set<Int32> = []
    private var currentFilter: SCContentFilter?
    private var currentConfig: SCStreamConfiguration?
    private var filterUpdating = false
    private var permissionLost = false

    private var tickTimer: Timer?
    private var switchPollTimer: Timer?
    private var activityToken: NSObjectProtocol?

    private static let loginWindowBundle = "com.apple.loginwindow"
    private static let windowManagerBundle = "com.apple.WindowManager"

    private static let machTimebase: mach_timebase_info_data_t = {
        var info = mach_timebase_info_data_t()
        mach_timebase_info(&info)
        return info
    }()

    private static func msToMachTicks(_ ms: Double) -> UInt64 {
        guard machTimebase.numer > 0 else { return 0 }
        let ns = UInt64(max(0.0, ms * 1_000_000.0))
        let numer = UInt64(machTimebase.numer)
        let denom = UInt64(machTimebase.denom)
        return (ns / numer) * denom + ((ns % numer) * denom) / numer
    }

    override init() {
        let rawEx = ProcessInfo.processInfo.environment["EYE_EXCLUSIONS"] ?? ""
        var set = Set<String>()
        for part in rawEx.split(separator: "|") {
            let s = part.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            if !s.isEmpty { set.insert(s) }
        }
        self.excludedBundles = set
        self.excludeCategoryGames = (ProcessInfo.processInfo.environment["EYE_EXCLUDE_GAMES"] == "1")
        let rawOv = ProcessInfo.processInfo.environment["EYE_GAME_OVERRIDES"] ?? ""
        var ovSet = Set<String>()
        for part in rawOv.split(separator: "|") {
            let s = part.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            if !s.isEmpty { ovSet.insert(s) }
        }
        self.gameOverrides = ovSet
        if let dir = ProcessInfo.processInfo.environment["EYE_DATA_DIR"], !dir.isEmpty {
            self.stopFilePath = (dir as NSString).appendingPathComponent("STOP")
        } else {
            self.stopFilePath = nil
        }
        super.init()
    }

    private func isCategoryGame(_ app: NSRunningApplication?) -> Bool {
        guard excludeCategoryGames, let url = app?.bundleURL else { return false }
        let bid = app?.bundleIdentifier?.lowercased() ?? ""
        if !bid.isEmpty && gameOverrides.contains(bid) { return false }
        if let cached = gameCategoryCache[url] { return cached }
        let cat = Bundle(url: url)?.infoDictionary?["LSApplicationCategoryType"] as? String
        let isGame = (cat == "public.app-category.games")
        gameCategoryCache[url] = isGame
        return isGame
    }

    private func isExcludedApp(_ app: NSRunningApplication?, bundleID: String) -> Bool {
        let bid = bundleID.lowercased()
        if !bid.isEmpty && excludedBundles.contains(bid) { return true }
        return isCategoryGame(app)
    }

    private func writeStdout(_ line: String) {
        var s = line
        s.append("\n")
        let ok = s.withCString { ptr -> Bool in
            let len = strlen(ptr)
            return fwrite(ptr, 1, len, stdout) == len && fflush(stdout) == 0
        }
        if !ok {
            _exit(0)
        }
    }

    private func failAndExit(_ code: String) -> Never {
        let existing: SCStream? = lock.withLock {
            let s = stream
            stream = nil
            latestPixelBuffer = nil
            return s
        }
        if let s = existing {
            let sem = DispatchSemaphore(value: 0)
            Task {
                try? await s.stopCapture()
                sem.signal()
            }
            _ = sem.wait(timeout: .now() + .milliseconds(400))
        }
        fputs("blocked: \(code)\n", stderr)
        fflush(stderr)
        _exit(2)
    }

    private func checkStopFile() {
        if let path = stopFilePath, FileManager.default.fileExists(atPath: path) {
            failAndExit("capture_disabled")
        }
    }

    private func isLockedOrSleeping() -> Bool {
        let frontBundle = NSWorkspace.shared.frontmostApplication?.bundleIdentifier ?? ""
        if frontBundle.caseInsensitiveCompare(Self.loginWindowBundle) == .orderedSame {
            return true
        }
        var onConsole: Bool?
        var sessionLocked = false
        if let dict = CGSessionCopyCurrentDictionary() as? [String: Any] {
            onConsole = dict[kCGSessionOnConsoleKey as String] as? Bool
            if let v = dict["CGSSessionScreenIsLocked"] as? Bool, v {
                sessionLocked = true
            }
        }
        let flags: (Bool, Bool, Bool, Bool) = lock.withLock {
            (screenAsleep, systemSleeping, sessionActive, distScreenLocked)
        }
        return flags.0 || flags.1 || !flags.2 || (onConsole == false) || sessionLocked || flags.3
    }

    private struct DesktopSnapshot {
        let frontWinID: UInt32
        let frontBoundsCG: CGRect?
        let displayID: CGDirectDisplayID
        let displayRectCG: CGRect
        let excludedVisibleOnDisplay: Bool
        let runningExcludedPids: Set<Int32>
    }

    /// Inspect foreground window, its display, and whether any excluded app has a visible
    /// normal/floating window on that display (ignoring menu bar layer 24 and status items layer 25).
    private func inspectDesktop() -> DesktopSnapshot {
        let frontApp = NSWorkspace.shared.frontmostApplication
        let frontPid = frontApp?.processIdentifier ?? -1

        var appByPid: [Int32: NSRunningApplication] = [:]
        var runningExcludedPids = Set<Int32>()
        for app in NSWorkspace.shared.runningApplications {
            appByPid[app.processIdentifier] = app
            let bid = app.bundleIdentifier?.lowercased() ?? ""
            if isExcludedApp(app, bundleID: bid) {
                runningExcludedPids.insert(app.processIdentifier)
            }
        }
        func appInfoFor(pid: Int32) -> (NSRunningApplication?, String) {
            if let app = appByPid[pid] {
                return (app, app.bundleIdentifier?.lowercased() ?? "")
            }
            guard pid > 0, let app = NSRunningApplication(processIdentifier: pid) else { return (nil, "") }
            appByPid[pid] = app
            let bid = app.bundleIdentifier?.lowercased() ?? ""
            if isExcludedApp(app, bundleID: bid) {
                runningExcludedPids.insert(pid)
            }
            return (app, bid)
        }

        let rawList = (CGWindowListCopyWindowInfo([.optionOnScreenOnly], kCGNullWindowID) as? [[String: Any]]) ?? []
        var frontWinID: UInt32 = 0
        var frontBounds: CGRect?
        var frontArea: CGFloat = -1
        var visibleWindows: [(pid: Int32, rect: CGRect)] = []
        visibleWindows.reserveCapacity(rawList.count)

        for info in rawList {
            let layer = info[kCGWindowLayer as String] as? Int ?? -1
            let alpha = info[kCGWindowAlpha as String] as? Double ?? 1.0
            let ownerPid = info[kCGWindowOwnerPID as String] as? Int32 ?? -1
            let winID = info[kCGWindowNumber as String] as? UInt32 ?? 0
            guard let boundsDict = info[kCGWindowBounds as String] as? NSDictionary else { continue }
            var rect = CGRect.zero
            guard CGRectMakeWithDictionaryRepresentation(boundsDict, &rect) else { continue }

            // Only count normal and floating windows (layers 0..19); ignore desktop (<0), menu bar (24), and status icons (25).
            if layer < 0 || layer >= 20 || alpha <= 0.01 || rect.width < 20 || rect.height < 20 {
                continue
            }
            let (_, ownerBundle) = appInfoFor(pid: ownerPid)
            if ownerBundle == Self.windowManagerBundle.lowercased() {
                continue
            }
            visibleWindows.append((ownerPid, rect))

            // Match WindowProbe.swift: largest layer-0 window of frontPid (>= 40x40).
            if layer == 0 && ownerPid == frontPid && rect.width >= 40 && rect.height >= 40 {
                let area = rect.width * rect.height
                if area > frontArea {
                    frontArea = area
                    frontWinID = winID
                    frontBounds = rect
                }
            }
        }

        let screens = NSScreen.screens
        let primaryH = screens.first?.frame.height ?? 0
        func screenCG(_ scr: NSScreen) -> CGRect {
            CGRect(
                x: scr.frame.origin.x,
                y: primaryH - (scr.frame.origin.y + scr.frame.size.height),
                width: scr.frame.size.width,
                height: scr.frame.size.height
            )
        }
        func screenDisplayID(_ scr: NSScreen) -> CGDirectDisplayID {
            (scr.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? CGDirectDisplayID) ?? CGMainDisplayID()
        }

        var chosenScreen = screens.first
        if let fb = frontBounds {
            let center = CGPoint(x: fb.midX, y: fb.midY)
            for scr in screens {
                if screenCG(scr).contains(center) {
                    chosenScreen = scr
                    break
                }
            }
        }

        let displayID = chosenScreen.map(screenDisplayID) ?? CGMainDisplayID()
        let displayRectCG = chosenScreen.map(screenCG) ?? CGRect(
            x: 0,
            y: 0,
            width: CGFloat(CGDisplayPixelsWide(displayID)),
            height: CGFloat(CGDisplayPixelsHigh(displayID))
        )

        var excludedVisible = false
        if !excludedBundles.isEmpty || excludeCategoryGames {
            for (pid, rect) in visibleWindows {
                let (app, bid) = appInfoFor(pid: pid)
                if isExcludedApp(app, bundleID: bid) && rect.intersects(displayRectCG) {
                    excludedVisible = true
                    break
                }
            }
        }

        return DesktopSnapshot(
            frontWinID: frontWinID,
            frontBoundsCG: frontBounds,
            displayID: displayID,
            displayRectCG: displayRectCG,
            excludedVisibleOnDisplay: excludedVisible,
            runningExcludedPids: runningExcludedPids
        )
    }

    /// Compute visible ROI in 1x logical display coordinates; fall back to full screen if < 320x240.
    private func visibleRegion(snap: DesktopSnapshot, frameW: Int, frameH: Int) -> (FeatureRegion, Bool) {
        var r = FeatureRegion()
        if let fb = snap.frontBoundsCG {
            let clip = fb.intersection(snap.displayRectCG)
            if !clip.isNull && clip.width >= 320 && clip.height >= 240 {
                let rx = max(0, Int((clip.minX - snap.displayRectCG.minX).rounded()))
                let ry = max(0, Int((clip.minY - snap.displayRectCG.minY).rounded()))
                let rw = min(frameW - rx, Int(clip.width.rounded()))
                let rh = min(frameH - ry, Int(clip.height.rounded()))
                if rw >= 320 && rh >= 240 {
                    r.x = UInt32(rx)
                    r.y = UInt32(ry)
                    r.w = UInt32(rw)
                    r.h = UInt32(rh)
                    return (r, true)
                }
            }
        }
        return (r, false)
    }

    private func noteFrontWindow(_ wid: UInt32) {
        let nowMach = mach_absolute_time()
        lock.withLock {
            if wid != trackedFrontWinID {
                trackedFrontWinID = wid
                windowSwitchMach = nowMach
                waitingSinceMach = nowMach
                analyzedCurrentWindow = false
                latestPixelBuffer = nil
                latestFrameIsFresh = false
            }
        }
    }

    func start() {
        signal(SIGPIPE, SIG_IGN)
        signal(SIGTERM, SIG_DFL)
        signal(SIGINT, SIG_DFL)

        checkStopFile()
        if !CGPreflightScreenCaptureAccess() {
            failAndExit("screen_permission")
        }

        activityToken = ProcessInfo.processInfo.beginActivity(
            options: [.userInitiatedAllowingIdleSystemSleep],
            reason: "1 Hz screen feature analysis"
        )

        // Exit immediately when parent closes stdin pipe.
        DispatchQueue.global(qos: .utility).async { [weak self] in
            var buf = [UInt8](repeating: 0, count: 64)
            while true {
                let n = Darwin.read(STDIN_FILENO, &buf, buf.count)
                if n <= 0 {
                    if n < 0 && errno == EINTR { continue }
                    let s: SCStream? = self?.lock.withLock {
                        let cur = self?.stream
                        self?.stream = nil
                        return cur
                    }
                    if let s {
                        let sem = DispatchSemaphore(value: 0)
                        Task {
                            try? await s.stopCapture()
                            sem.signal()
                        }
                        _ = sem.wait(timeout: .now() + .milliseconds(300))
                    }
                    _exit(0)
                }
            }
        }

        registerObservers()

        let initialSnap = inspectDesktop()
        noteFrontWindow(initialSnap.frontWinID)
        if !isLockedOrSleeping() && !initialSnap.excludedVisibleOnDisplay {
            Task { await self.ensureStream(for: initialSnap.displayID, excludedPids: initialSnap.runningExcludedPids) }
        }

        // Fast 100ms front-window poll so windowSwitchMach stays accurate even for intra-app window switches.
        let poll = Timer(timeInterval: 0.1, repeats: true) { [weak self] _ in
            guard let self else { return }
            let snap = self.inspectDesktop()
            self.noteFrontWindow(snap.frontWinID)
        }
        poll.tolerance = 0.02
        RunLoop.main.add(poll, forMode: .common)
        switchPollTimer = poll

        // 1 Hz output beat matching capture.exe.
        let tick = Timer(timeInterval: 1.0, repeats: true) { [weak self] _ in
            self?.runTick()
        }
        tick.tolerance = 0.02
        RunLoop.main.add(tick, forMode: .common)
        tickTimer = tick
    }

    private func registerObservers() {
        let ws = NSWorkspace.shared.notificationCenter
        ws.addObserver(forName: NSWorkspace.didActivateApplicationNotification, object: nil, queue: .main) { [weak self] _ in
            guard let self else { return }
            let snap = self.inspectDesktop()
            self.noteFrontWindow(snap.frontWinID)
        }
        ws.addObserver(forName: NSWorkspace.screensDidSleepNotification, object: nil, queue: .main) { [weak self] _ in
            guard let self else { return }
            self.lock.withLock { self.screenAsleep = true }
            Task { await self.stopStream() }
        }
        ws.addObserver(forName: NSWorkspace.screensDidWakeNotification, object: nil, queue: .main) { [weak self] _ in
            guard let self else { return }
            self.lock.withLock {
                self.screenAsleep = false
                self.displayNeedsReset = true
            }
        }
        ws.addObserver(forName: NSWorkspace.willSleepNotification, object: nil, queue: .main) { [weak self] _ in
            guard let self else { return }
            self.lock.withLock { self.systemSleeping = true }
            Task { await self.stopStream() }
        }
        ws.addObserver(forName: NSWorkspace.didWakeNotification, object: nil, queue: .main) { [weak self] _ in
            guard let self else { return }
            self.lock.withLock {
                self.systemSleeping = false
                self.displayNeedsReset = true
            }
        }
        ws.addObserver(forName: NSWorkspace.sessionDidResignActiveNotification, object: nil, queue: .main) { [weak self] _ in
            guard let self else { return }
            self.lock.withLock { self.sessionActive = false }
            Task { await self.stopStream() }
        }
        ws.addObserver(forName: NSWorkspace.sessionDidBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
            guard let self else { return }
            self.lock.withLock {
                self.sessionActive = true
                self.displayNeedsReset = true
            }
        }
        NotificationCenter.default.addObserver(
            forName: NSApplication.didChangeScreenParametersNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            guard let self else { return }
            self.lock.withLock { self.displayNeedsReset = true }
        }

        let dnc = DistributedNotificationCenter.default()
        dnc.addObserver(forName: NSNotification.Name("com.apple.screenIsLocked"), object: nil, queue: .main) { [weak self] _ in
            guard let self else { return }
            self.lock.withLock { self.distScreenLocked = true }
            Task { await self.stopStream() }
        }
        dnc.addObserver(forName: NSNotification.Name("com.apple.screenIsUnlocked"), object: nil, queue: .main) { [weak self] _ in
            guard let self else { return }
            self.lock.withLock {
                self.distScreenLocked = false
                self.displayNeedsReset = true
            }
        }
    }

    private func stopStream() async {
        let existing: SCStream? = lock.withLock {
            let s = stream
            stream = nil
            currentFilter = nil
            currentConfig = nil
            latestPixelBuffer = nil
            latestFrameIsFresh = false
            return s
        }
        if let s = existing {
            try? await s.stopCapture()
        }
    }

    private func buildFilterAndConfig(for targetDisplayID: CGDirectDisplayID) async throws -> (SCContentFilter, SCStreamConfiguration, Int, Int, Set<Int32>) {
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)
        guard let display = content.displays.first(where: { $0.displayID == targetDisplayID }) ?? content.displays.first else {
            throw NSError(domain: "EyeCareCapture", code: 1, userInfo: [NSLocalizedDescriptionKey: "display_changed"])
        }

        var excludedApps: [SCRunningApplication] = []
        var excludedPids = Set<Int32>()
        for app in content.applications {
            let bid = app.bundleIdentifier.lowercased()
            let nsApp = NSRunningApplication(processIdentifier: app.processID)
            if (!bid.isEmpty && excludedBundles.contains(bid)) || isCategoryGame(nsApp) {
                excludedApps.append(app)
                excludedPids.insert(app.processID)
            }
        }

        let filter = SCContentFilter(display: display, excludingApplications: excludedApps, exceptingWindows: [])

        // 1x logical point dimensions (system-downscaled) so features.h's 128x96 patches match 1x training data.
        let logicalW = max(128, Int(display.width))
        let logicalH = max(128, Int(display.height))

        let cfg = SCStreamConfiguration()
        cfg.width = logicalW
        cfg.height = logicalH
        cfg.pixelFormat = kCVPixelFormatType_32BGRA
        cfg.colorSpaceName = CGColorSpace.sRGB
        cfg.showsCursor = false
        cfg.scalesToFit = true
        cfg.minimumFrameInterval = CMTime(value: 1, timescale: 1)
        cfg.queueDepth = 2
        if #available(macOS 15.0, *) {
            cfg.captureDynamicRange = .SDR
        }
        return (filter, cfg, logicalW, logicalH, excludedPids)
    }

    private func isPermissionError(_ error: Error) -> Bool {
        let nsErr = error as NSError
        if nsErr.domain == SCStreamErrorDomain && nsErr.code == SCStreamError.userDeclined.rawValue {
            return true
        }
        if !CGPreflightScreenCaptureAccess() {
            return true
        }
        return false
    }

    private func ensureStream(for displayID: CGDirectDisplayID, excludedPids: Set<Int32>) async {
        let shouldStart: Bool = lock.withLock {
            if streamStarting { return false }
            if stream != nil && !displayNeedsReset && streamDisplayID == displayID {
                return false
            }
            streamStarting = true
            displayNeedsReset = false
            return true
        }
        guard shouldStart else { return }
        defer { lock.withLock { self.streamStarting = false } }

        await stopStream()
        if !CGPreflightScreenCaptureAccess() {
            lock.withLock { self.permissionLost = true }
            return
        }
        do {
            let (filter, cfg, w, h, matchedPids) = try await buildFilterAndConfig(for: displayID)
            let s = SCStream(filter: filter, configuration: cfg, delegate: self)
            try s.addStreamOutput(self, type: .screen, sampleHandlerQueue: sampleQueue)
            try await s.startCapture()
            lock.withLock {
                self.stream = s
                self.streamDisplayID = displayID
                self.streamWidth = w
                self.streamHeight = h
                self.filterExcludedPids = matchedPids.union(excludedPids)
                self.currentFilter = filter
                self.currentConfig = cfg
                self.latestPixelBuffer = nil
                self.latestFrameIsFresh = false
            }
        } catch {
            if isPermissionError(error) {
                lock.withLock { self.permissionLost = true }
            }
        }
    }

    private func refreshFilterIfNeeded(displayID: CGDirectDisplayID, runningExcludedPids: Set<Int32>) {
        let shouldUpdate: Bool = lock.withLock {
            guard stream != nil, !filterUpdating, !streamStarting else { return false }
            // Rebuild filter whenever a newly launched excluded app isn't in the current SCContentFilter yet.
            if runningExcludedPids.isSubset(of: filterExcludedPids) {
                return false
            }
            filterUpdating = true
            return true
        }
        guard shouldUpdate else { return }
        Task {
            defer { self.lock.withLock { self.filterUpdating = false } }
            do {
                let (filter, cfg, w, h, matchedPids) = try await self.buildFilterAndConfig(for: displayID)
                let curStream: SCStream? = self.lock.withLock { self.stream }
                guard let s = curStream else { return }
                try await s.updateContentFilter(filter)
                self.lock.withLock {
                    self.currentFilter = filter
                    self.currentConfig = cfg
                    self.streamWidth = w
                    self.streamHeight = h
                    self.filterExcludedPids = matchedPids.union(runningExcludedPids)
                }
            } catch {
                if self.isPermissionError(error) {
                    self.lock.withLock { self.permissionLost = true }
                }
            }
        }
    }

    func stream(_ stream: SCStream, didStopWithError error: any Error) {
        let denied = isPermissionError(error)
        lock.withLock {
            if self.stream === stream {
                self.stream = nil
                self.latestPixelBuffer = nil
                self.latestFrameIsFresh = false
                if denied {
                    self.permissionLost = true
                } else {
                    self.displayNeedsReset = true
                }
            }
        }
    }

    func stream(_ stream: SCStream, didOutputSampleBuffer sampleBuffer: CMSampleBuffer, of type: SCStreamOutputType) {
        guard type == .screen, sampleBuffer.isValid else { return }
        guard let attachments = CMSampleBufferGetSampleAttachmentsArray(sampleBuffer, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]],
              let statusRaw = attachments.first?[.status] as? Int,
              let status = SCFrameStatus(rawValue: statusRaw),
              status == .complete else {
            return
        }
        guard let pixelBuffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        guard let dispNum = attachments.first?[.displayTime] as? NSNumber else { return }
        let dispMach = dispNum.uint64Value

        let cutoffDelta = Self.msToMachTicks(120.0)
        lock.withLock {
            guard self.stream === stream else { return }
            let cutoff = self.windowSwitchMach &+ cutoffDelta
            // Pitfall 1: drop any frame whose displayTime precedes windowSwitch + 120 ms.
            if dispMach < cutoff {
                return
            }
            self.latestPixelBuffer = pixelBuffer
            self.latestDisplayMach = dispMach
            self.latestFrameWinID = self.trackedFrontWinID
            self.latestFrameDisplayID = self.streamDisplayID
            self.latestFrameIsFresh = true
        }
    }

    private func triggerFallbackGrab(expectedWinID: UInt32, displayID: CGDirectDisplayID) {
        let params: (SCContentFilter, SCStreamConfiguration)? = lock.withLock {
            guard !fallbackInFlight, let f = currentFilter, let c = currentConfig else { return nil }
            fallbackInFlight = true
            return (f, c)
        }
        guard let (filter, cfg) = params else { return }
        Task {
            defer { self.lock.withLock { self.fallbackInFlight = false } }
            do {
                let image = try await SCScreenshotManager.captureImage(contentFilter: filter, configuration: cfg)
                let grabMach = mach_absolute_time()
                // Run verification & analysis on main thread to stay serialized with runTick().
                await MainActor.run {
                    self.handleFallbackImage(image, grabMach: grabMach, expectedWinID: expectedWinID, expectedDisplayID: displayID)
                }
            } catch {
                if self.isPermissionError(error) {
                    self.lock.withLock { self.permissionLost = true }
                }
            }
        }
    }

    private func handleFallbackImage(_ image: CGImage, grabMach: UInt64, expectedWinID: UInt32, expectedDisplayID: CGDirectDisplayID) {
        checkStopFile()
        if isLockedOrSleeping() { return }
        let snap = inspectDesktop()
        noteFrontWindow(snap.frontWinID)
        let alreadyDone = lock.withLock { self.analyzedCurrentWindow && self.lastAnalyzedWinID == expectedWinID }
        if alreadyDone { return }
        if snap.excludedVisibleOnDisplay || snap.frontWinID != expectedWinID || snap.displayID != expectedDisplayID {
            return
        }
        let cutoff = lock.withLock { self.windowSwitchMach &+ Self.msToMachTicks(120.0) }
        if grabMach < cutoff {
            return
        }
        let w = image.width
        let h = image.height
        guard w >= 128, h >= 128 else { return }
        guard let provider = image.dataProvider, let data = provider.data, let ptr = CFDataGetBytePtr(data) else {
            return
        }
        guard image.bitsPerPixel == 32 else { return }
        let isBGRA = (image.bitmapInfo.rawValue & CGBitmapInfo.byteOrderMask.rawValue) == CGBitmapInfo.byteOrder32Little.rawValue
        let bpr = image.bytesPerRow

        // Ensure BGRA byte order; SCScreenshotManager with kCVPixelFormatType_32BGRA yields 32-bit little-endian BGRA.
        var converted: [UInt8]?
        let basePtr: UnsafePointer<UInt8>
        let useBpr: Int
        if isBGRA {
            basePtr = ptr
            useBpr = bpr
        } else {
            var buf = [UInt8](repeating: 0, count: w * h * 4)
            for y in 0..<h {
                for x in 0..<w {
                    let sOff = y * bpr + x * 4
                    let dOff = (y * w + x) * 4
                    buf[dOff] = ptr[sOff + 2]
                    buf[dOff + 1] = ptr[sOff + 1]
                    buf[dOff + 2] = ptr[sOff]
                    buf[dOff + 3] = ptr[sOff + 3]
                }
            }
            converted = buf
            basePtr = converted!.withUnsafeBufferPointer { $0.baseAddress! }
            useBpr = w * 4
        }

        let (region, isROI) = visibleRegion(snap: snap, frameW: w, frameH: h)
        if snap.frontWinID != lastAnalyzedWinID || !region.same(as: lastAnalyzedRegion) {
            analyzer.reset()
        }

        // Re-check exclusions right before analysis and right after analysis.
        let postSnap = inspectDesktop()
        if postSnap.excludedVisibleOnDisplay || postSnap.frontWinID != expectedWinID {
            return
        }
        do {
            let result: (line: String, computeMs: Double)
            if let buf = converted {
                result = try buf.withUnsafeBufferPointer { bp in
                    try analyzer.analyze(base: bp.baseAddress!, width: w, height: h, bytesPerRow: useBpr, region: region)
                }
            } else {
                result = try analyzer.analyze(base: basePtr, width: w, height: h, bytesPerRow: useBpr, region: region)
            }
            let afterSnap = inspectDesktop()
            if afterSnap.excludedVisibleOnDisplay || afterSnap.frontWinID != expectedWinID {
                return
            }
            trackOverhead(result.computeMs)
            lastAnalyzedWinID = snap.frontWinID
            lastAnalyzedRegion = region
            lock.withLock { self.analyzedCurrentWindow = (result.line != "black") }
            writeStdout("@\(snap.frontWinID) \(isROI ? "sdr_roi" : "sdr_full") \(result.line)")
        } catch {
            // Transient fallback failure: next tick will handle.
        }
    }

    private func trackOverhead(_ computeMs: Double) {
        slowCount = computeMs > 50.0 ? (slowCount + 1) : 0
        if slowCount >= 3 {
            failAndExit("sustained_overhead")
        }
    }

    private func runTick() {
        checkStopFile()
        let permLost = lock.withLock { self.permissionLost }
        if permLost || !CGPreflightScreenCaptureAccess() {
            failAndExit("screen_permission")
        }

        if isLockedOrSleeping() {
            analyzer.reset()
            Task { await self.stopStream() }
            writeStdout("system_busy")
            return
        }

        let snap = inspectDesktop()
        noteFrontWindow(snap.frontWinID)

        // Pre-frame exclusion guard.
        if snap.excludedVisibleOnDisplay {
            analyzer.reset()
            lock.withLock {
                self.latestPixelBuffer = nil
                self.latestFrameIsFresh = false
                self.analyzedCurrentWindow = false
            }
            refreshFilterIfNeeded(displayID: snap.displayID, runningExcludedPids: snap.runningExcludedPids)
            writeStdout("shared_display")
            return
        }

        // Ensure SCStream is running on the target display and up to date with any newly launched excluded apps.
        let needStream: Bool = lock.withLock {
            self.stream == nil || self.displayNeedsReset || self.streamDisplayID != snap.displayID
        }
        if needStream {
            analyzer.reset()
            Task { await self.ensureStream(for: snap.displayID, excludedPids: snap.runningExcludedPids) }
            writeStdout("switching")
            return
        }
        refreshFilterIfNeeded(displayID: snap.displayID, runningExcludedPids: snap.runningExcludedPids)

        let nowMach = mach_absolute_time()
        let cutoffDelta = Self.msToMachTicks(120.0)
        let maxAgeDelta = Self.msToMachTicks(1500.0)
        let fallbackWaitDelta = Self.msToMachTicks(1800.0)

        let frameState: (CVPixelBuffer?, Bool, Bool, UInt64) = lock.withLock {
            let cutoff = self.windowSwitchMach &+ cutoffDelta
            if self.latestFrameIsFresh,
               let pb = self.latestPixelBuffer,
               self.latestFrameWinID == snap.frontWinID,
               self.latestFrameDisplayID == snap.displayID,
               self.latestDisplayMach >= cutoff,
               (nowMach <= self.latestDisplayMach || (nowMach &- self.latestDisplayMach) <= maxAgeDelta)
            {
                self.latestPixelBuffer = nil
                self.latestFrameIsFresh = false
                return (pb, true, self.analyzedCurrentWindow, self.waitingSinceMach)
            }
            return (nil, false, self.analyzedCurrentWindow, self.waitingSinceMach)
        }

        let (pixelBuffer, hasFrame, alreadyAnalyzed, waitSince) = frameState
        let (expectedW, expectedH): (Int, Int) = lock.withLock { (self.streamWidth, self.streamHeight) }

        if let pb = pixelBuffer, hasFrame {
            CVPixelBufferLockBaseAddress(pb, .readOnly)
            defer { CVPixelBufferUnlockBaseAddress(pb, .readOnly) }

            let w = CVPixelBufferGetWidth(pb)
            let h = CVPixelBufferGetHeight(pb)
            let bpr = CVPixelBufferGetBytesPerRow(pb)
            guard let base = CVPixelBufferGetBaseAddress(pb) else {
                writeStdout("timeout")
                return
            }
            if w != expectedW || h != expectedH {
                lock.withLock { self.displayNeedsReset = true }
                analyzer.reset()
                writeStdout("display_changed")
                return
            }

            let (region, isROI) = visibleRegion(snap: snap, frameW: w, frameH: h)
            if snap.frontWinID != lastAnalyzedWinID || !region.same(as: lastAnalyzedRegion) {
                analyzer.reset()
            }

            // Re-check exclusions & window identity right before analysis.
            let midSnap = inspectDesktop()
            if midSnap.excludedVisibleOnDisplay {
                analyzer.reset()
                writeStdout("shared_display")
                return
            }
            if midSnap.frontWinID != snap.frontWinID || midSnap.displayID != snap.displayID {
                noteFrontWindow(midSnap.frontWinID)
                writeStdout("switching")
                return
            }

            do {
                let (line, computeMs) = try analyzer.analyze(
                    base: base.assumingMemoryBound(to: UInt8.self),
                    width: w,
                    height: h,
                    bytesPerRow: bpr,
                    region: region
                )
                // Post-frame exclusion & window identity guard (never emit numbers if an excluded window appeared!).
                let afterSnap = inspectDesktop()
                if afterSnap.excludedVisibleOnDisplay {
                    analyzer.reset()
                    writeStdout("shared_display")
                    return
                }
                if afterSnap.frontWinID != snap.frontWinID || afterSnap.displayID != snap.displayID {
                    noteFrontWindow(afterSnap.frontWinID)
                    writeStdout("switching")
                    return
                }
                trackOverhead(computeMs)
                lastAnalyzedWinID = snap.frontWinID
                lastAnalyzedRegion = region
                lock.withLock { self.analyzedCurrentWindow = (line != "black") }
                writeStdout("@\(snap.frontWinID) \(isROI ? "sdr_roi" : "sdr_full") \(line)")
            } catch let e as FeatureError {
                if e == .displayChanged {
                    lock.withLock { self.displayNeedsReset = true }
                }
                analyzer.reset()
                writeStdout(e.code)
            } catch {
                analyzer.reset()
                writeStdout("timeout")
            }
            return
        }

        // No new SCStream frame this second.
        if alreadyAnalyzed && snap.frontWinID == lastAnalyzedWinID {
            let (region, isROI) = visibleRegion(snap: snap, frameW: max(128, expectedW), frameH: max(128, expectedH))
            if region.same(as: lastAnalyzedRegion) {
                writeStdout("@\(snap.frontWinID) \(isROI ? "sdr_roi" : "sdr_full") no_update")
                return
            } else {
                // Window moved/resized: re-analyze!
                analyzer.reset()
                lock.withLock {
                    self.analyzedCurrentWindow = false
                    self.waitingSinceMach = nowMach
                }
            }
        }

        // Pitfall 2: if no valid SCStream frame arrived within ~2s on a static page after a switch,
        // actively grab one frame via SCScreenshotManager.
        if nowMach >= waitSince && (nowMach &- waitSince) >= fallbackWaitDelta {
            let cutoff = lock.withLock { self.windowSwitchMach &+ cutoffDelta }
            if nowMach >= cutoff {
                triggerFallbackGrab(expectedWinID: snap.frontWinID, displayID: snap.displayID)
            }
        }
        writeStdout("timeout")
    }
}
