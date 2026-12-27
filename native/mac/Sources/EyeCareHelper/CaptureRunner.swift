import AppKit
import CapturePolicy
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
    // Main-thread PID cache populated once at startup + via launch/terminate notifications
    // so inspectDesktop() never polls NSWorkspace.shared.runningApplications every tick.
    private var pidInfoCache: [Int32: (bid: String, excluded: Bool)] = [:]
    private var ownHelperPidCache: [Int32: Bool] = [:]
    private let ownPid: Int32 = getpid()
    private let ownExecutablePath: String = CaptureRunner.processPath(pid: getpid())
    private let ownBundleID: String = Bundle.main.bundleIdentifier?.lowercased() ?? ""

    // Documented + supplemental lock/sleep state
    private var screenAsleep = false
    private var systemSleeping = false
    private var sessionActive = true
    private var distScreenLocked = false
    private var displayNeedsReset = false

    // Active window tracking (updated on activation notifications + 250ms poll)
    private struct FrontSize: Equatable {
        let w: Int
        let h: Int
        init?(_ rect: CGRect?) {
            guard let rect else { return nil }
            self.w = Int(rect.width.rounded())
            self.h = Int(rect.height.rounded())
        }
        var isSmall: Bool { w < 320 || h < 240 }
    }

    private var trackedFrontWinID: UInt32 = 0
    private var windowSwitchMach: UInt64 = mach_absolute_time()
    private var switchAnimStartMach: UInt64 = mach_absolute_time()
    private var frameCutoffMach: UInt64 = mach_absolute_time()
    private var lastPollFrontSize: FrontSize?
    private var lastTickFrontSize: FrontSize?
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
    private var filterSync = FilterSyncTracker()
    private var currentFilter: SCContentFilter?
    private var currentConfig: SCStreamConfiguration?
    private var filterUpdating = false
    private var filterUpdateHoldsOutput = false
    private var permissionLost = false

    private var tickTimer: Timer?
    private var switchPollTimer: Timer?
    private var activityToken: NSObjectProtocol?

    private static let loginWindowBundle = "com.apple.loginwindow"
    private static let windowManagerBundle = "com.apple.WindowManager"
    private static let screenSaverLayer = Int(CGWindowLevelForKey(.screenSaverWindow))
    private static let settleGuardMs: Double = 2500.0

    private static func processPath(pid: Int32) -> String {
        guard pid > 0 else { return "" }
        var buf = [CChar](repeating: 0, count: Int(MAXPATHLEN) * 4)
        let len = proc_pidpath(pid, &buf, UInt32(buf.count))
        guard len > 0 else { return "" }
        return String(cString: buf)
    }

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
        let exclusion: DesktopExclusionSummary
        let displayID: CGDirectDisplayID
        let displayRectCG: CGRect

        var frontWinID: UInt32 { exclusion.frontWinID }
        var frontBoundsCG: CGRect? { exclusion.frontBounds }
        var excludedVisibleOnDisplay: Bool { exclusion.excludedVisibleOnDisplay }
    }

    private func isOwnHelperPid(_ pid: Int32) -> Bool {
        guard pid > 0, pid != ownPid, !ownExecutablePath.isEmpty else { return false }
        if let cached = ownHelperPidCache[pid] {
            return cached
        }
        let match = (Self.processPath(pid: pid) == ownExecutablePath)
        if ownHelperPidCache.count > 256 {
            ownHelperPidCache.removeAll(keepingCapacity: true)
        }
        ownHelperPidCache[pid] = match
        return match
    }

    private func cacheApp(_ app: NSRunningApplication) -> (bid: String, excluded: Bool) {
        let pid = app.processIdentifier
        let bid = app.bundleIdentifier?.lowercased() ?? ""
        let excl = isExcludedApp(app, bundleID: bid)
        if pid > 0 {
            pidInfoCache[pid] = (bid, excl)
        }
        return (bid, excl)
    }

    private func seedPidCache() {
        pidInfoCache.removeAll(keepingCapacity: true)
        for app in NSWorkspace.shared.runningApplications {
            _ = cacheApp(app)
        }
    }

    private func cachedAppInfo(pid: Int32) -> (bid: String, excluded: Bool) {
        if let hit = pidInfoCache[pid] {
            return hit
        }
        guard pid > 0, let app = NSRunningApplication(processIdentifier: pid) else {
            // Do not poison cache if LaunchServices has not registered a newly launched PID yet.
            return ("", false)
        }
        if pidInfoCache.count > 512 {
            pidInfoCache.removeAll(keepingCapacity: true)
        }
        let info = cacheApp(app)
        if info.bid.isEmpty && !app.isFinishedLaunching {
            pidInfoCache.removeValue(forKey: pid)
        }
        return info
    }

    /// Lightweight front-window ID + bounds lookup plus fast check for unhandled excluded/dimmer windows.
    private func pollFrontAndExclusions(frontPidOverride: Int32? = nil) -> (id: UInt32, bounds: CGRect?, needsFilterCheck: Bool) {
        let frontPid = frontPidOverride ?? (NSWorkspace.shared.frontmostApplication?.processIdentifier ?? -1)
        let rawList = (CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]]) ?? []
        var bestID: UInt32 = 0
        var bestBounds: CGRect?
        var bestArea: CGFloat = -1
        let checkExclusions = !excludedBundles.isEmpty || excludeCategoryGames
        let wmLower = Self.windowManagerBundle.lowercased()
        let (hasStream, updating, syncState): (Bool, Bool, FilterSyncTracker) = lock.withLock {
            (self.stream != nil && !self.streamStarting, self.filterUpdating, self.filterSync)
        }
        var needsFilterCheck = false
        for info in rawList {
            let ownerPid = info[kCGWindowOwnerPID as String] as? Int32 ?? -1
            let layer = info[kCGWindowLayer as String] as? Int ?? -1
            let alpha = info[kCGWindowAlpha as String] as? Double ?? 1.0
            let winID = info[kCGWindowNumber as String] as? UInt32 ?? 0

            if hasStream && !updating && !needsFilterCheck && winID > 0 && ownerPid > 0 {
                if layer == Self.screenSaverLayer && alpha > 0.0001 && isOwnHelperPid(ownerPid) {
                    if !syncState.isDimmerWindowCovered(windowID: winID, ownerPid: ownerPid) {
                        needsFilterCheck = true
                    }
                } else if checkExclusions && layer >= 0 && alpha > 0.01 {
                    let (bid, isExcl) = cachedAppInfo(pid: ownerPid)
                    if isExcl && bid != wmLower {
                        if !syncState.isExcludedWindowCovered(windowID: winID, ownerPid: ownerPid) {
                            needsFilterCheck = true
                        }
                    }
                }
            }

            if frontPid <= 0 || ownerPid != frontPid || layer != 0 || alpha <= 0.01 { continue }
            guard let boundsDict = info[kCGWindowBounds as String] as? NSDictionary else { continue }
            var rect = CGRect.zero
            guard CGRectMakeWithDictionaryRepresentation(boundsDict, &rect) else { continue }
            if rect.width >= 40 && rect.height >= 40 {
                let area = rect.width * rect.height
                if area > bestArea {
                    bestArea = area
                    bestID = winID
                    bestBounds = rect
                }
            }
        }
        return (bestID, bestBounds, needsFilterCheck)
    }

    /// Inspect foreground window, its display, and excluded/dimmer/own windows via CaptureExclusionPolicy.
    private func inspectDesktop() -> DesktopSnapshot {
        let frontApp = NSWorkspace.shared.frontmostApplication
        let frontPid = frontApp?.processIdentifier ?? -1
        if let frontApp, pidInfoCache[frontPid] == nil {
            _ = cacheApp(frontApp)
        }

        let rawList = (CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]]) ?? []
        var entries: [DesktopWindowEntry] = []
        entries.reserveCapacity(rawList.count)
        var frontBounds: CGRect?
        var frontArea: CGFloat = -1
        let checkExclusions = !excludedBundles.isEmpty || excludeCategoryGames
        let wmLower = Self.windowManagerBundle.lowercased()

        for info in rawList {
            let layer = info[kCGWindowLayer as String] as? Int ?? -1
            let alpha = info[kCGWindowAlpha as String] as? Double ?? 1.0
            let ownerPid = info[kCGWindowOwnerPID as String] as? Int32 ?? -1
            let winID = info[kCGWindowNumber as String] as? UInt32 ?? 0
            guard let boundsDict = info[kCGWindowBounds as String] as? NSDictionary else { continue }
            var rect = CGRect.zero
            guard CGRectMakeWithDictionaryRepresentation(boundsDict, &rect) else { continue }

            let isDimmer = (layer == Self.screenSaverLayer) && isOwnHelperPid(ownerPid)
            let (ownerBundle, isExcl): (String, Bool)
            if isDimmer {
                ownerBundle = ownBundleID
                isExcl = false
            } else if layer >= 0 && alpha > 0.01 {
                (ownerBundle, isExcl) = cachedAppInfo(pid: ownerPid)
            } else {
                ownerBundle = ""
                isExcl = false
            }
            let isOwn = !ownBundleID.isEmpty && !isDimmer && ownerBundle == ownBundleID

            entries.append(DesktopWindowEntry(
                windowID: winID,
                ownerPid: ownerPid,
                ownerBundle: ownerBundle,
                layer: layer,
                alpha: alpha,
                bounds: rect,
                isExcludedApp: isExcl,
                isOwnDimmerPid: isDimmer,
                isOwnApp: isOwn
            ))

            if layer == 0 && alpha > 0.01 && ownerPid == frontPid && ownerBundle != wmLower && rect.width >= 40 && rect.height >= 40 {
                let area = rect.width * rect.height
                if area > frontArea {
                    frontArea = area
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

        let summary = CaptureExclusionPolicy.classifyDesktopWindows(
            entries: entries,
            frontPid: frontPid,
            displayRect: displayRectCG,
            checkExclusions: checkExclusions,
            windowManagerBundle: Self.windowManagerBundle,
            screenSaverLayer: Self.screenSaverLayer
        )

        return DesktopSnapshot(
            exclusion: summary,
            displayID: displayID,
            displayRectCG: displayRectCG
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

    private func noteFrontWindow(_ wid: UInt32, bounds: CGRect?) {
        let nowMach = mach_absolute_time()
        let size = FrontSize(bounds)
        let cutoffDelta = Self.msToMachTicks(120.0)
        let settleDelta = Self.msToMachTicks(Self.settleGuardMs)
        lock.withLock {
            if wid != trackedFrontWinID {
                trackedFrontWinID = wid
                windowSwitchMach = nowMach
                switchAnimStartMach = nowMach
                waitingSinceMach = nowMach
                frameCutoffMach = nowMach &+ cutoffDelta
                lastPollFrontSize = size
                lastTickFrontSize = size
                analyzedCurrentWindow = false
                latestPixelBuffer = nil
                latestFrameIsFresh = false
            } else {
                let inSettle = nowMach >= switchAnimStartMach && (nowMach &- switchAnimStartMach) < settleDelta
                if inSettle, let size, let prev = lastPollFrontSize, size != prev {
                    lastPollFrontSize = size
                    let nextCutoff = nowMach &+ cutoffDelta
                    if nextCutoff > frameCutoffMach {
                        frameCutoffMach = nextCutoff
                    }
                    latestPixelBuffer = nil
                    latestFrameIsFresh = false
                } else if lastPollFrontSize == nil, let size {
                    lastPollFrontSize = size
                }
            }
        }
    }

    /// Within 2.5s after switching windows, hold off analysis if the foreground window is still
    /// smaller than 320x240 or its size changed since the previous check (e.g., Stage Manager zoom-in).
    /// Permanently small windows fall back to full-screen analysis once 2.5s has elapsed.
    private func isWindowSettling(snap: DesktopSnapshot, nowMach: UInt64, updateTickSize: Bool) -> Bool {
        let settleDelta = Self.msToMachTicks(Self.settleGuardMs)
        let cutoffDelta = Self.msToMachTicks(120.0)
        let curSize = FrontSize(snap.frontBoundsCG)
        let clippedSmall: Bool = {
            guard let fb = snap.frontBoundsCG else { return true }
            let clip = fb.intersection(snap.displayRectCG)
            return clip.isNull || clip.width < 320 || clip.height < 240
        }()
        return lock.withLock {
            let prevSize = self.lastTickFrontSize
            if updateTickSize {
                self.lastTickFrontSize = curSize
            }
            let inSettle = nowMach >= self.switchAnimStartMach && (nowMach &- self.switchAnimStartMach) < settleDelta
            guard inSettle else { return false }
            let sizeChanged = (curSize != prevSize)
            if clippedSmall || (curSize?.isSmall ?? true) || sizeChanged {
                let nextCutoff = nowMach &+ cutoffDelta
                if nextCutoff > self.frameCutoffMach {
                    self.frameCutoffMach = nextCutoff
                }
                self.latestPixelBuffer = nil
                self.latestFrameIsFresh = false
                return true
            }
            return false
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
        seedPidCache()

        let initialSnap = inspectDesktop()
        noteFrontWindow(initialSnap.frontWinID, bounds: initialSnap.frontBoundsCG)
        if !isLockedOrSleeping() && !initialSnap.excludedVisibleOnDisplay {
            Task { await self.ensureStream(for: initialSnap.displayID, requested: initialSnap.exclusion) }
        }

        // Lightweight 250ms front-window + unhandled-exclusion poll.
        let poll = Timer(timeInterval: 0.25, repeats: true) { [weak self] _ in
            guard let self else { return }
            let info = self.pollFrontAndExclusions()
            self.noteFrontWindow(info.id, bounds: info.bounds)
            if info.needsFilterCheck {
                let snap = self.inspectDesktop()
                _ = self.refreshFilterIfNeeded(snap: snap)
            }
        }
        poll.tolerance = 0.05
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
        ws.addObserver(forName: NSWorkspace.didLaunchApplicationNotification, object: nil, queue: .main) { [weak self] note in
            guard let self, let app = note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication else { return }
            let info = self.cacheApp(app)
            if info.excluded {
                let snap = self.inspectDesktop()
                _ = self.refreshFilterIfNeeded(snap: snap)
            }
        }
        ws.addObserver(forName: NSWorkspace.didTerminateApplicationNotification, object: nil, queue: .main) { [weak self] note in
            guard let self, let app = note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication else { return }
            let pid = app.processIdentifier
            self.pidInfoCache.removeValue(forKey: pid)
            self.ownHelperPidCache.removeValue(forKey: pid)
        }
        ws.addObserver(forName: NSWorkspace.didActivateApplicationNotification, object: nil, queue: .main) { [weak self] note in
            guard let self else { return }
            let app = note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication
            if let app {
                _ = self.cacheApp(app)
            }
            let info = self.pollFrontAndExclusions(frontPidOverride: app?.processIdentifier)
            self.noteFrontWindow(info.id, bounds: info.bounds)
            if info.needsFilterCheck {
                let snap = self.inspectDesktop()
                _ = self.refreshFilterIfNeeded(snap: snap)
            }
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
            filterSync.reset()
            filterUpdateHoldsOutput = false
            latestPixelBuffer = nil
            latestFrameIsFresh = false
            return s
        }
        if let s = existing {
            try? await s.stopCapture()
        }
    }

    private struct BuiltFilter {
        let filter: SCContentFilter
        let config: SCStreamConfiguration
        let width: Int
        let height: Int
        let plan: FilterBuildPlan
    }

    /// Build an `SCContentFilter(display:excludingApplications:exceptingWindows:)` via
    /// `CaptureExclusionPolicy.planFilter`:
    /// - Excludes excluded apps, games, and our own `--dim` helper by application so newly opened
    ///   windows at any layer (including layer 25 / 101 menus and popups) are excluded from frame 0.
    /// - Places our own app's non-dimmer windows into `exceptingWindows` whenever `--dim` is active
    ///   so macOS bundle-ID matching does not hide our main window.
    private func buildFilterAndConfig(for targetDisplayID: CGDirectDisplayID, requested: DesktopExclusionSummary) async throws -> BuiltFilter {
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)
        guard let display = content.displays.first(where: { $0.displayID == targetDisplayID }) ?? content.displays.first else {
            throw NSError(domain: "EyeCareCapture", code: 1, userInfo: [NSLocalizedDescriptionKey: "display_changed"])
        }

        // Collect unique SCRunningApplications from both content.applications and window owners.
        var appByPid: [Int32: SCRunningApplication] = [:]
        var uniqueSCApps: [SCRunningApplication] = []
        for app in content.applications {
            if appByPid[app.processID] == nil {
                appByPid[app.processID] = app
                uniqueSCApps.append(app)
            }
        }
        for w in content.windows {
            if let app = w.owningApplication, appByPid[app.processID] == nil {
                appByPid[app.processID] = app
                uniqueSCApps.append(app)
            }
        }

        var scAppEntries: [SCAppEntry] = []
        scAppEntries.reserveCapacity(uniqueSCApps.count)
        for app in uniqueSCApps {
            let bid = app.bundleIdentifier.lowercased()
            let nsApp = app.processID > 0 ? NSRunningApplication(processIdentifier: app.processID) : nil
            let isExcl = isExcludedApp(nsApp, bundleID: bid)
            scAppEntries.append(SCAppEntry(pid: app.processID, bundleID: bid, isExcludedApp: isExcl))
        }

        var scWinEntries: [SCWindowEntry] = []
        scWinEntries.reserveCapacity(content.windows.count)
        for w in content.windows {
            let ownerPid = w.owningApplication?.processID ?? -1
            let bid = w.owningApplication?.bundleIdentifier.lowercased() ?? ""
            scWinEntries.append(SCWindowEntry(
                windowID: w.windowID,
                ownerPid: ownerPid,
                ownerBundleID: bid,
                layer: Int(w.windowLayer)
            ))
        }

        let ownIsExcluded = !ownBundleID.isEmpty && excludedBundles.contains(ownBundleID)
        let plan = CaptureExclusionPolicy.planFilter(
            scApps: scAppEntries,
            scWindows: scWinEntries,
            dimmerPids: requested.dimmerPids,
            dimmerWindowIDs: requested.dimmerWindowIDs,
            ownAppBundleID: ownBundleID,
            ownAppIsExcluded: ownIsExcluded
        )

        let exclAppSet = plan.excludedAppPids.union(plan.excludedDimmerPids)
        let excludedApps = uniqueSCApps.filter { exclAppSet.contains($0.processID) }
        let exceptedWindows = content.windows.filter { plan.exceptedOwnWindowIDs.contains($0.windowID) }
        let filter = SCContentFilter(display: display, excludingApplications: excludedApps, exceptingWindows: exceptedWindows)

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
        return BuiltFilter(
            filter: filter,
            config: cfg,
            width: logicalW,
            height: logicalH,
            plan: plan
        )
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

    private func ensureStream(for displayID: CGDirectDisplayID, requested: DesktopExclusionSummary) async {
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
            let built = try await buildFilterAndConfig(for: displayID, requested: requested)
            let s = SCStream(filter: built.filter, configuration: built.config, delegate: self)
            try s.addStreamOutput(self, type: .screen, sampleHandlerQueue: sampleQueue)
            try await s.startCapture()
            lock.withLock {
                self.stream = s
                self.streamDisplayID = displayID
                self.streamWidth = built.width
                self.streamHeight = built.height
                self.filterSync.applyBuild(requested: requested, plan: built.plan)
                self.currentFilter = built.filter
                self.currentConfig = built.config
                self.latestPixelBuffer = nil
                self.latestFrameIsFresh = false
            }
        } catch {
            if isPermissionError(error) {
                lock.withLock { self.permissionLost = true }
            }
        }
    }

    private func mustHoldForFilter(snap: DesktopSnapshot) -> Bool {
        filterSync.evaluate(against: snap.exclusion).mustHoldOutput
            || (filterUpdating && filterUpdateHoldsOutput)
    }

    private func refreshFilterIfNeeded(snap: DesktopSnapshot) -> Bool {
        let shouldUpdate: Bool = lock.withLock {
            guard stream != nil, !filterUpdating, !streamStarting else { return false }
            let decision = filterSync.evaluate(against: snap.exclusion)
            guard decision.needsUpdate else { return false }
            filterUpdating = true
            filterUpdateHoldsOutput = decision.mustHoldOutput
            if decision.mustHoldOutput {
                latestPixelBuffer = nil
                latestFrameIsFresh = false
            }
            return true
        }
        guard shouldUpdate else { return false }
        let displayID = snap.displayID
        let requested = snap.exclusion
        Task {
            defer {
                self.lock.withLock {
                    self.filterUpdating = false
                    self.filterUpdateHoldsOutput = false
                }
            }
            do {
                let built = try await self.buildFilterAndConfig(for: displayID, requested: requested)
                let curStream: SCStream? = self.lock.withLock { self.stream }
                guard let s = curStream else { return }
                try await s.updateContentFilter(built.filter)
                let doneMach = mach_absolute_time()
                let nextCutoff = doneMach &+ Self.msToMachTicks(120.0)
                self.lock.withLock {
                    self.currentFilter = built.filter
                    self.currentConfig = built.config
                    self.streamWidth = built.width
                    self.streamHeight = built.height
                    self.filterSync.applyBuild(requested: requested, plan: built.plan)
                    self.latestPixelBuffer = nil
                    self.latestFrameIsFresh = false
                    if doneMach > self.windowSwitchMach {
                        self.windowSwitchMach = doneMach
                    }
                    if nextCutoff > self.frameCutoffMach {
                        self.frameCutoffMach = nextCutoff
                    }
                }
            } catch {
                if self.isPermissionError(error) {
                    self.lock.withLock { self.permissionLost = true }
                }
            }
        }
        return true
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
            guard self.stream === stream, !self.filterUpdating else { return }
            let cutoff = max(self.windowSwitchMach &+ cutoffDelta, self.frameCutoffMach)
            // Pitfall 1: drop any frame whose displayTime precedes windowSwitch + 120 ms (or post-resize cutoff).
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
            guard !fallbackInFlight, !filterUpdating, let f = currentFilter, let c = currentConfig else { return nil }
            fallbackInFlight = true
            return (f, c)
        }
        guard let (filter, cfg) = params else { return }
        Task {
            defer { self.lock.withLock { self.fallbackInFlight = false } }
            do {
                let startMach = mach_absolute_time()
                let image = try await SCScreenshotManager.captureImage(contentFilter: filter, configuration: cfg)
                // Run verification & analysis on main thread to stay serialized with runTick().
                await MainActor.run {
                    self.handleFallbackImage(image, startMach: startMach, expectedWinID: expectedWinID, expectedDisplayID: displayID)
                }
            } catch {
                if self.isPermissionError(error) {
                    self.lock.withLock { self.permissionLost = true }
                }
            }
        }
    }

    private func handleFallbackImage(_ image: CGImage, startMach: UInt64, expectedWinID: UInt32, expectedDisplayID: CGDirectDisplayID) {
        checkStopFile()
        if isLockedOrSleeping() { return }
        let snap = inspectDesktop()
        noteFrontWindow(snap.frontWinID, bounds: snap.frontBoundsCG)
        let alreadyDone = lock.withLock { self.analyzedCurrentWindow && self.lastAnalyzedWinID == expectedWinID }
        if alreadyDone { return }
        if snap.excludedVisibleOnDisplay || snap.frontWinID != expectedWinID || snap.displayID != expectedDisplayID {
            return
        }
        if lock.withLock({ self.mustHoldForFilter(snap: snap) }) {
            _ = refreshFilterIfNeeded(snap: snap)
            return
        }
        let nowMach = mach_absolute_time()
        if isWindowSettling(snap: snap, nowMach: nowMach, updateTickSize: false) {
            return
        }
        let (cutoff, updating) = lock.withLock {
            (max(self.windowSwitchMach &+ Self.msToMachTicks(120.0), self.frameCutoffMach), self.filterUpdating)
        }
        if updating || startMach < cutoff {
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
        let clean = lock.withLock { filterSync.leavesOutAll(of: postSnap.exclusion) }
        do {
            let result: (line: String, computeMs: Double)
            if let buf = converted {
                result = try buf.withUnsafeBufferPointer { bp in
                    try analyzer.analyze(base: bp.baseAddress!, width: w, height: h, bytesPerRow: useBpr, region: region, surroundings: clean)
                }
            } else {
                result = try analyzer.analyze(base: basePtr, width: w, height: h, bytesPerRow: useBpr, region: region, surroundings: clean)
            }
            let afterSnap = inspectDesktop()
            if afterSnap.excludedVisibleOnDisplay || afterSnap.frontWinID != expectedWinID
                || lock.withLock({ self.mustHoldForFilter(snap: afterSnap) }) {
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
        noteFrontWindow(snap.frontWinID, bounds: snap.frontBoundsCG)

        // Pre-frame exclusion guard.
        if snap.excludedVisibleOnDisplay {
            let nowMach = mach_absolute_time()
            let nextCutoff = nowMach &+ Self.msToMachTicks(120.0)
            analyzer.reset()
            lock.withLock {
                self.windowSwitchMach = nowMach
                self.waitingSinceMach = nowMach
                if nextCutoff > self.frameCutoffMach {
                    self.frameCutoffMach = nextCutoff
                }
                self.latestPixelBuffer = nil
                self.latestFrameIsFresh = false
                self.analyzedCurrentWindow = false
            }
            _ = refreshFilterIfNeeded(snap: snap)
            writeStdout("shared_display")
            return
        }

        // Ensure SCStream is running on the target display and up to date with any newly visible excluded apps or dimmer overlays.
        let needStream: Bool = lock.withLock {
            self.stream == nil || self.displayNeedsReset || self.streamDisplayID != snap.displayID
        }
        if needStream {
            analyzer.reset()
            Task { await self.ensureStream(for: snap.displayID, requested: snap.exclusion) }
            writeStdout("switching")
            return
        }
        _ = refreshFilterIfNeeded(snap: snap)
        let waitingForFilter: Bool = lock.withLock {
            self.mustHoldForFilter(snap: snap)
        }
        if waitingForFilter {
            if lock.withLock({ self.analyzedCurrentWindow && self.lastAnalyzedWinID == snap.frontWinID }) {
                let (expectedW, expectedH): (Int, Int) = lock.withLock { (self.streamWidth, self.streamHeight) }
                let (_, isROI) = visibleRegion(snap: snap, frameW: max(128, expectedW), frameH: max(128, expectedH))
                writeStdout("@\(snap.frontWinID) \(isROI ? "sdr_roi" : "sdr_full") no_update")
            } else {
                writeStdout("switching")
            }
            return
        }

        let nowMach = mach_absolute_time()
        if isWindowSettling(snap: snap, nowMach: nowMach, updateTickSize: true) {
            analyzer.reset()
            writeStdout("switching")
            return
        }

        let cutoffDelta = Self.msToMachTicks(120.0)
        let maxAgeDelta = Self.msToMachTicks(1500.0)
        let fallbackWaitDelta = Self.msToMachTicks(1800.0)

        let frameState: (CVPixelBuffer?, Bool, Bool, UInt64) = lock.withLock {
            let cutoff = max(self.windowSwitchMach &+ cutoffDelta, self.frameCutoffMach)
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

            // Pre-frame exclusion & window identity already verified in `snap` moments ago;
            // re-verify again immediately after analysis below.
            let clean = lock.withLock { filterSync.leavesOutAll(of: snap.exclusion) }
            do {
                let (line, computeMs) = try analyzer.analyze(
                    base: base.assumingMemoryBound(to: UInt8.self),
                    width: w,
                    height: h,
                    bytesPerRow: bpr,
                    region: region,
                    surroundings: clean
                )
                // Post-frame exclusion & window identity guard (never emit numbers if an excluded window appeared!).
                let afterSnap = inspectDesktop()
                if afterSnap.excludedVisibleOnDisplay {
                    let afterMach = mach_absolute_time()
                    let nextCutoff = afterMach &+ Self.msToMachTicks(120.0)
                    analyzer.reset()
                    lock.withLock {
                        self.windowSwitchMach = afterMach
                        self.waitingSinceMach = afterMach
                        if nextCutoff > self.frameCutoffMach {
                            self.frameCutoffMach = nextCutoff
                        }
                        self.latestPixelBuffer = nil
                        self.latestFrameIsFresh = false
                        self.analyzedCurrentWindow = false
                    }
                    _ = refreshFilterIfNeeded(snap: afterSnap)
                    writeStdout("shared_display")
                    return
                }
                if lock.withLock({ self.mustHoldForFilter(snap: afterSnap) }) {
                    _ = refreshFilterIfNeeded(snap: afterSnap)
                    if lock.withLock({ self.analyzedCurrentWindow && self.lastAnalyzedWinID == snap.frontWinID }) {
                        writeStdout("@\(snap.frontWinID) \(isROI ? "sdr_roi" : "sdr_full") no_update")
                    } else {
                        writeStdout("switching")
                    }
                    return
                }
                if afterSnap.frontWinID != snap.frontWinID || afterSnap.displayID != snap.displayID {
                    noteFrontWindow(afterSnap.frontWinID, bounds: afterSnap.frontBoundsCG)
                    writeStdout("switching")
                    return
                }
                if FrontSize(afterSnap.frontBoundsCG) != FrontSize(snap.frontBoundsCG) {
                    let afterMach = mach_absolute_time()
                    let stillSettling = lock.withLock {
                        afterMach >= self.switchAnimStartMach && (afterMach &- self.switchAnimStartMach) < Self.msToMachTicks(Self.settleGuardMs)
                    }
                    if stillSettling {
                        analyzer.reset()
                        writeStdout("switching")
                        return
                    }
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
            let cutoff = lock.withLock { max(self.windowSwitchMach &+ cutoffDelta, self.frameCutoffMach) }
            if nowMach >= cutoff {
                triggerFallbackGrab(expectedWinID: snap.frontWinID, displayID: snap.displayID)
            }
        }
        writeStdout("timeout")
    }
}
