import AppKit
import CoreGraphics
import Foundation

struct RectBox: Codable {
    let x: Double
    let y: Double
    let w: Double
    let h: Double
}

struct OpenAppInfo: Codable {
    let bundle_id: String
    let name: String
}

struct WindowSnapshot: Codable {
    let front_bundle_id: String
    let front_app_name: String
    let front_pid: Int32
    let front_is_game: Bool
    let window_id: UInt32?
    let window_bounds: RectBox?
    let window_mode: String
    let window_part: Double
    let screen_primary: Bool
    let screen_scale: Double
    let screen_pitch: Int
    let screen_count: Int
    let pointer_primary: Bool?
    let screen_beside: String
    let locked: Bool
    let locked_documented: Bool
    let locked_supplemental: Bool
    let sleeping: Bool
    let screen_asleep: Bool
    let session_active: Bool
    let on_console: Bool?
    let open_apps: [OpenAppInfo]
    let game_bundles: [String]
}

/// Observes foreground app, window geometry/fullscreen mode, lock/sleep state, and apps with visible windows.
/// Privacy & robustness guarantees:
/// - Never reads kCGWindowName (window titles).
/// - Identifies every process solely by PID -> NSRunningApplication.bundleIdentifier, never localized name strings.
/// - Detects lock state from documented APIs first (loginwindow, NSWorkspace sleep/session, kCGSessionOnConsoleKey),
///   keeping undocumented signals strictly as an optional supplement.
final class WindowProbe {
    private static let finderBundleID = "com.apple.finder"
    private static let dockBundleID = "com.apple.dock"
    private static let windowManagerBundleID = "com.apple.WindowManager"
    private static let loginWindowBundleID = "com.apple.loginwindow"

    private let lock = NSLock()
    private var workspaceScreenAsleep = false
    private var workspaceSystemSleeping = false
    private var workspaceSessionActive = true
    private var distScreenLockedUndoc = false
    private var gameCategoryCache: [URL: Bool] = [:]

    private func isGameApp(_ app: NSRunningApplication?) -> Bool {
        guard let url = app?.bundleURL else { return false }
        if let cached = gameCategoryCache[url] {
            return cached
        }
        let cat = Bundle(url: url)?.infoDictionary?["LSApplicationCategoryType"] as? String
        let isGame = (cat == "public.app-category.games")
        gameCategoryCache[url] = isGame
        return isGame
    }

    init() {
        let ws = NSWorkspace.shared.notificationCenter
        let wsEvents: [(NSNotification.Name, (WindowProbe) -> Void)] = [
            (NSWorkspace.screensDidSleepNotification, { $0.workspaceScreenAsleep = true }),
            (NSWorkspace.screensDidWakeNotification, { $0.workspaceScreenAsleep = false }),
            (NSWorkspace.willSleepNotification, { $0.workspaceSystemSleeping = true }),
            (NSWorkspace.didWakeNotification, { $0.workspaceSystemSleeping = false }),
            (NSWorkspace.sessionDidResignActiveNotification, { $0.workspaceSessionActive = false }),
            (NSWorkspace.sessionDidBecomeActiveNotification, { $0.workspaceSessionActive = true }),
        ]
        for (name, mutate) in wsEvents {
            ws.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
                guard let self else { return }
                self.lock.lock()
                mutate(self)
                self.lock.unlock()
            }
        }

        // Undocumented notifications are tracked strictly as supplementary hints.
        let dnc = DistributedNotificationCenter.default()
        let distEvents: [(String, (WindowProbe) -> Void)] = [
            ("com.apple.screenIsLocked", { $0.distScreenLockedUndoc = true }),
            ("com.apple.screenIsUnlocked", { $0.distScreenLockedUndoc = false }),
        ]
        for (name, mutate) in distEvents {
            dnc.addObserver(forName: NSNotification.Name(name), object: nil, queue: .main) { [weak self] _ in
                guard let self else { return }
                self.lock.lock()
                mutate(self)
                self.lock.unlock()
            }
        }
    }

    static func monoMs() -> Int64 {
        Int64(ProcessInfo.processInfo.systemUptime * 1000.0)
    }

    private static func appKitToCG(_ rect: NSRect, primaryHeight: CGFloat) -> RectBox {
        RectBox(
            x: Double(rect.origin.x),
            y: Double(primaryHeight - (rect.origin.y + rect.size.height)),
            w: Double(rect.size.width),
            h: Double(rect.size.height)
        )
    }

    private func lockFlags(frontBundle: String) -> (documented: Bool, supplemental: Bool, sleeping: Bool, screenAsleep: Bool, sessionActive: Bool, onConsole: Bool?) {
        var onConsole: Bool?
        var sessionLockedUndoc = false
        if let dict = CGSessionCopyCurrentDictionary() as? [String: Any] {
            onConsole = dict[kCGSessionOnConsoleKey as String] as? Bool
            if let v = dict["CGSSessionScreenIsLocked"] as? Bool, v {
                sessionLockedUndoc = true
            }
        }

        lock.lock()
        let screenAsleep = workspaceScreenAsleep
        let sleeping = workspaceSystemSleeping
        let sessionActive = workspaceSessionActive
        let distLocked = distScreenLockedUndoc
        lock.unlock()

        let frontIsLoginWindow = frontBundle.caseInsensitiveCompare(Self.loginWindowBundleID) == .orderedSame
        let documented = frontIsLoginWindow || screenAsleep || sleeping || !sessionActive || (onConsole == false)
        let supplemental = sessionLockedUndoc || distLocked
        return (documented, supplemental, sleeping, screenAsleep, sessionActive, onConsole)
    }

    func currentSessionInt() -> Int {
        let frontBundle = NSWorkspace.shared.frontmostApplication?.bundleIdentifier ?? ""
        let flags = lockFlags(frontBundle: frontBundle)
        return (flags.documented || flags.supplemental) ? 0 : 1
    }

    func frontBundleID() -> String {
        NSWorkspace.shared.frontmostApplication?.bundleIdentifier ?? ""
    }

    func snapshot() -> WindowSnapshot {
        let front = NSWorkspace.shared.frontmostApplication
        let frontPid = front?.processIdentifier ?? -1
        let frontBundle = front?.bundleIdentifier ?? ""
        let frontName = front?.localizedName ?? ""

        // Cache PID -> NSRunningApplication for this tick so every window is identified by bundle ID, never localized name.
        var appByPid: [Int32: NSRunningApplication] = [:]
        var gameBundleSet = Set<String>()
        for app in NSWorkspace.shared.runningApplications {
            appByPid[app.processIdentifier] = app
            if isGameApp(app), let bid = app.bundleIdentifier, !bid.isEmpty {
                gameBundleSet.insert(bid)
            }
        }
        let frontIsGame = isGameApp(front)
        func runningApp(for pid: Int32) -> NSRunningApplication? {
            if let cached = appByPid[pid] {
                return cached
            }
            guard pid > 0 else { return nil }
            if let lookedUp = NSRunningApplication(processIdentifier: pid) {
                appByPid[pid] = lookedUp
                return lookedUp
            }
            return nil
        }

        let rawList = (CGWindowListCopyWindowInfo([.optionOnScreenOnly], kCGNullWindowID) as? [[String: Any]]) ?? []

        var frontWinID: UInt32?
        var frontBounds: RectBox?
        var frontArea: Double = -1.0
        var layer0Windows: [(pid: Int32, id: UInt32, box: RectBox)] = []
        var menubarPresent = false
        var desktopIconPresent = false
        var fullscreenBackdropPresent = false
        var openAppMap: [String: String] = [:]

        for info in rawList {
            let layer = info[kCGWindowLayer as String] as? Int ?? -1
            let alpha = info[kCGWindowAlpha as String] as? Double ?? 1.0
            let ownerPid = info[kCGWindowOwnerPID as String] as? Int32 ?? -1
            let winID = info[kCGWindowNumber as String] as? UInt32 ?? 0
            guard let boundsDict = info[kCGWindowBounds as String] as? NSDictionary else { continue }
            var rect = CGRect.zero
            guard CGRectMakeWithDictionaryRepresentation(boundsDict, &rect) else { continue }
            let box = RectBox(x: Double(rect.origin.x), y: Double(rect.origin.y), w: Double(rect.size.width), h: Double(rect.size.height))

            let ownerApp = runningApp(for: ownerPid)
            let ownerBundle = ownerApp?.bundleIdentifier ?? ""

            // macOS menu bar sits at layer 24 spanning the top of the screen.
            if layer == 24 && rect.width >= 200 && rect.height >= 16 && rect.height <= 64 && alpha > 0.01 {
                menubarPresent = true
            }
            // Regular Desktop Spaces expose Finder's desktop icon window; native Fullscreen/Split Spaces omit it
            // and expose Dock's fullscreen backdrop window at layer -2147483622.
            if ownerBundle == Self.finderBundleID && layer < -1_000_000 && rect.width >= 400 && rect.height >= 400 {
                desktopIconPresent = true
            }
            if ownerBundle == Self.dockBundleID && layer == -2147483622 && rect.width >= 400 && rect.height >= 400 {
                fullscreenBackdropPresent = true
            }

            if layer == 0 && alpha > 0.01 && rect.width >= 40 && rect.height >= 40 && ownerBundle != Self.windowManagerBundleID {
                layer0Windows.append((ownerPid, winID, box))
                if ownerPid == frontPid {
                    // Pick the largest layer-0 window of frontPid to skip fullscreen toolbar strips.
                    let area = box.w * box.h
                    if area > frontArea {
                        frontArea = area
                        frontWinID = winID
                        frontBounds = box
                    }
                }
                if let app = ownerApp,
                   app.activationPolicy == .regular,
                   !ownerBundle.isEmpty,
                   ownerBundle != Self.loginWindowBundleID
                {
                    let displayName = app.localizedName ?? ownerBundle
                    if openAppMap[ownerBundle] == nil {
                        openAppMap[ownerBundle] = displayName
                    }
                }
            }
        }

        let screens = NSScreen.screens
        let primaryHeight = screens.first?.frame.height ?? 0
        var chosenIdx = 0
        if let fb = frontBounds {
            let cx = fb.x + fb.w / 2.0
            let cy = fb.y + fb.h / 2.0
            for (idx, scr) in screens.enumerated() {
                let sCG = Self.appKitToCG(scr.frame, primaryHeight: primaryHeight)
                if cx >= sCG.x && cx <= sCG.x + sCG.w && cy >= sCG.y && cy <= sCG.y + sCG.h {
                    chosenIdx = idx
                    break
                }
            }
        }

        var screenFrameCG: RectBox?
        var visibleFrameCG: RectBox?
        var safeTop: Double = 0
        var isPrimary = true
        var scale: Double = 1.0
        var pitch: Int = 0
        if chosenIdx < screens.count {
            let scr = screens[chosenIdx]
            screenFrameCG = Self.appKitToCG(scr.frame, primaryHeight: primaryHeight)
            visibleFrameCG = Self.appKitToCG(scr.visibleFrame, primaryHeight: primaryHeight)
            safeTop = Double(scr.safeAreaInsets.top)
            isPrimary = (chosenIdx == 0)
            scale = Double(scr.backingScaleFactor)
            if let dispID = scr.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? CGDirectDisplayID {
                let mm = CGDisplayScreenSize(dispID)
                if mm.height > 10.0 {
                    // Captured frames use 1x logical point coordinates, so pitch is logical points per inch.
                    let ptPerIn = Int((Double(scr.frame.size.height) / (Double(mm.height) / 25.4)).rounded())
                    if ptPerIn >= 40 && ptPerIn <= 600 {
                        pitch = ptPerIn
                    }
                }
            }
        }

        let mode = Self.classifyWindowMode(
            front: frontBounds,
            screen: screenFrameCG,
            visible: visibleFrameCG,
            safeTop: safeTop,
            menubarPresent: menubarPresent,
            desktopIconPresent: desktopIconPresent,
            fullscreenBackdropPresent: fullscreenBackdropPresent,
            layer0Windows: layer0Windows,
            frontWinID: frontWinID
        )
        let windowPart = Self.coveragePart(front: frontBounds, screen: screenFrameCG)
        let pointerPrimary = Self.pointerOnPrimaryScreen(screens: screens)
        let screenBeside = Self.besideDirection(screens: screens)

        let flags = lockFlags(frontBundle: frontBundle)
        let openApps = openAppMap
            .map { OpenAppInfo(bundle_id: $0.key, name: $0.value) }
            .sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }

        return WindowSnapshot(
            front_bundle_id: frontBundle,
            front_app_name: frontName,
            front_pid: frontPid,
            front_is_game: frontIsGame,
            window_id: frontWinID,
            window_bounds: frontBounds,
            window_mode: mode,
            window_part: windowPart,
            screen_primary: isPrimary,
            screen_scale: scale,
            screen_pitch: pitch,
            screen_count: screens.count,
            pointer_primary: pointerPrimary,
            screen_beside: screenBeside,
            locked: flags.documented || flags.supplemental,
            locked_documented: flags.documented,
            locked_supplemental: flags.supplemental,
            sleeping: flags.sleeping,
            screen_asleep: flags.screenAsleep,
            session_active: flags.sessionActive,
            on_console: flags.onConsole,
            open_apps: openApps,
            game_bundles: gameBundleSet.sorted()
        )
    }

    private static func coveragePart(front: RectBox?, screen: RectBox?) -> Double {
        guard let f = front, let s = screen else { return 1.0 }
        let whole = s.w * s.h
        guard whole > 0 else { return 1.0 }
        let interW = max(0.0, min(f.x + f.w, s.x + s.w) - max(f.x, s.x))
        let interH = max(0.0, min(f.y + f.h, s.y + s.h) - max(f.y, s.y))
        return min(1.0, (interW * interH) / whole)
    }

    private static func pointerOnPrimaryScreen(screens: [NSScreen]) -> Bool? {
        guard !screens.isEmpty else { return nil }
        let pt = NSEvent.mouseLocation
        for (idx, scr) in screens.enumerated() {
            if scr.frame.contains(pt) {
                return idx == 0
            }
        }
        // Fallback: nearest screen, matching Windows MonitorFromPoint(..., MONITOR_DEFAULTTONEAREST).
        var bestIdx = 0
        var bestDist = Double.greatestFiniteMagnitude
        for (idx, scr) in screens.enumerated() {
            let f = scr.frame
            let dx = pt.x < f.minX ? Double(f.minX - pt.x) : (pt.x > f.maxX ? Double(pt.x - f.maxX) : 0.0)
            let dy = pt.y < f.minY ? Double(f.minY - pt.y) : (pt.y > f.maxY ? Double(pt.y - f.maxY) : 0.0)
            let d = dx * dx + dy * dy
            if d < bestDist {
                bestDist = d
                bestIdx = idx
            }
        }
        return bestIdx == 0
    }

    private static func besideDirection(screens: [NSScreen]) -> String {
        guard screens.count == 2 else { return "" }
        let main = screens[0].frame
        let other = screens[1].frame
        if other.maxX <= main.minX { return "left" }
        if other.minX >= main.maxX { return "right" }
        return ""
    }

    private static func classifyWindowMode(
        front: RectBox?,
        screen: RectBox?,
        visible: RectBox?,
        safeTop: Double,
        menubarPresent: Bool,
        desktopIconPresent: Bool,
        fullscreenBackdropPresent: Bool,
        layer0Windows: [(pid: Int32, id: UInt32, box: RectBox)],
        frontWinID: UInt32?
    ) -> String {
        guard let f = front, let s = screen else { return "none" }
        let tol = 4.0
        let inFullscreenSpace = !desktopIconPresent && fullscreenBackdropPresent
        let fullW = abs(f.w - s.w) <= tol && abs(f.x - s.x) <= tol
        let fullHExact = abs(f.h - s.h) <= tol && abs(f.y - s.y) <= tol
        let topBarH = max(safeTop, visible.map { $0.y - s.y } ?? 0.0)
        let fullHBelowNotch = topBarH > 0 && abs(f.y - (s.y + topBarH)) <= tol && abs((f.y + f.h) - (s.y + s.h)) <= tol

        if fullW && fullHExact {
            return "fullscreen"
        }
        if fullW && fullHBelowNotch && (inFullscreenSpace || !menubarPresent) {
            return "fullscreen"
        }

        let isFullHeightTile = (fullHExact || fullHBelowNotch) && f.w < s.w - 20.0 && f.w > s.w * 0.2
        if isFullHeightTile && (inFullscreenSpace || !menubarPresent) {
            for other in layer0Windows where other.id != frontWinID {
                let o = other.box
                let oFullH = (abs(o.h - s.h) <= tol && abs(o.y - s.y) <= tol) ||
                    (topBarH > 0 && abs(o.y - (s.y + topBarH)) <= tol && abs((o.y + o.h) - (s.y + s.h)) <= tol)
                let combinedW = f.w + o.w
                if oFullH && combinedW >= s.w - 24.0 && combinedW <= s.w + 4.0 {
                    return "split_fullscreen"
                }
            }
        }

        if let v = visible {
            let fillsVisible = abs(f.w - v.w) <= 8.0 && abs(f.h - v.h) <= 8.0 &&
                abs(f.x - v.x) <= 8.0 && abs(f.y - v.y) <= 8.0
            if fillsVisible {
                return "maximized"
            }
        }
        return "normal"
    }
}
