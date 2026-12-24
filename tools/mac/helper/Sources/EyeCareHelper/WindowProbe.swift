import AppKit
import CoreGraphics
import Foundation
import IOKit

struct SessionEvent: Codable {
    let ts_wall: String
    let ts_mono_ms: Int64
    let source: String
    let event: String
    let documented: Bool
}

struct ActivateEvent: Codable {
    let ts_mono_ms: Int64
    let pid: Int32
    let bundle_id: String
    let app_name: String
}

struct RectBox: Codable {
    let x: Double
    let y: Double
    let w: Double
    let h: Double
}

struct WindowSnapshot: Codable {
    let front_pid: Int32
    let front_bundle_id: String
    let front_app_name: String
    let activate_count: Int
    let recent_activations: [ActivateEvent]
    let window_id: UInt32?
    let window_bounds: RectBox?
    let window_layer: Int?
    let screen_index: Int
    let screen_count: Int
    let screen_primary: Bool
    let screen_frame_cg: RectBox?
    let visible_frame_cg: RectBox?
    let safe_area_top: Double
    let menubar_window_present: Bool
    let desktop_icon_layer_present: Bool
    let fullscreen_backdrop_present: Bool
    let window_mode: String
    let window_list_count: Int
    let session_on_console: Bool?
    let session_screen_locked_undoc: Bool?
    let workspace_screen_asleep: Bool
    let workspace_system_sleeping: Bool
    let workspace_session_active: Bool
    let dist_screen_locked_undoc: Bool
    let dist_screensaver_active_undoc: Bool
    let clamshell_closed: Bool?
    let recent_session_events: [SessionEvent]
}

final class WindowProbe {
    private let lock = NSLock()
    private var activateCount = 0
    private var recentActivations: [ActivateEvent] = []
    private var recentSessionEvents: [SessionEvent] = []

    private var workspaceScreenAsleep = false
    private var workspaceSystemSleeping = false
    private var workspaceSessionActive = true
    private var distScreenLocked = false
    private var distScreensaverActive = false

    private let isoFmt: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()

    init() {
        let ws = NSWorkspace.shared.notificationCenter
        ws.addObserver(forName: NSWorkspace.didActivateApplicationNotification, object: nil, queue: .main) { [weak self] note in
            guard let self else { return }
            let app = note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication
            let ev = ActivateEvent(
                ts_mono_ms: Self.monoMs(),
                pid: app?.processIdentifier ?? -1,
                bundle_id: app?.bundleIdentifier ?? "",
                app_name: app?.localizedName ?? ""
            )
            self.lock.lock()
            self.activateCount += 1
            self.recentActivations.append(ev)
            if self.recentActivations.count > 30 {
                self.recentActivations.removeFirst(self.recentActivations.count - 30)
            }
            self.lock.unlock()
        }

        let wsEvents: [(NSNotification.Name, String, (WindowProbe) -> Void)] = [
            (NSWorkspace.screensDidSleepNotification, "screensDidSleep", { $0.workspaceScreenAsleep = true }),
            (NSWorkspace.screensDidWakeNotification, "screensDidWake", { $0.workspaceScreenAsleep = false }),
            (NSWorkspace.willSleepNotification, "willSleep", { $0.workspaceSystemSleeping = true }),
            (NSWorkspace.didWakeNotification, "didWake", { $0.workspaceSystemSleeping = false }),
            (NSWorkspace.sessionDidResignActiveNotification, "sessionDidResignActive", { $0.workspaceSessionActive = false }),
            (NSWorkspace.sessionDidBecomeActiveNotification, "sessionDidBecomeActive", { $0.workspaceSessionActive = true }),
        ]
        for (name, label, mutate) in wsEvents {
            ws.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
                guard let self else { return }
                self.lock.lock()
                mutate(self)
                self.recordSessionEvent(source: "NSWorkspace", event: label, documented: true)
                self.lock.unlock()
            }
        }

        let dnc = DistributedNotificationCenter.default()
        let distEvents: [(String, (WindowProbe) -> Void)] = [
            ("com.apple.screenIsLocked", { $0.distScreenLocked = true }),
            ("com.apple.screenIsUnlocked", { $0.distScreenLocked = false }),
            ("com.apple.screensaver.didstart", { $0.distScreensaverActive = true }),
            ("com.apple.screensaver.didstop", { $0.distScreensaverActive = false }),
        ]
        for (name, mutate) in distEvents {
            dnc.addObserver(forName: NSNotification.Name(name), object: nil, queue: .main) { [weak self] _ in
                guard let self else { return }
                self.lock.lock()
                mutate(self)
                self.recordSessionEvent(source: "DistributedNotificationCenter", event: name, documented: false)
                self.lock.unlock()
            }
        }
    }

    private func recordSessionEvent(source: String, event: String, documented: Bool) {
        let ev = SessionEvent(
            ts_wall: isoFmt.string(from: Date()),
            ts_mono_ms: Self.monoMs(),
            source: source,
            event: event,
            documented: documented
        )
        recentSessionEvents.append(ev)
        if recentSessionEvents.count > 25 {
            recentSessionEvents.removeFirst(recentSessionEvents.count - 25)
        }
    }

    static func monoMs() -> Int64 {
        Int64(ProcessInfo.processInfo.systemUptime * 1000.0)
    }

    private static func readClamshellClosed() -> Bool? {
        let service = IOServiceGetMatchingService(kIOMainPortDefault, IOServiceMatching("IOPMrootDomain"))
        guard service != 0 else { return nil }
        defer { IOObjectRelease(service) }
        guard let prop = IORegistryEntryCreateCFProperty(service, "AppleClamshellState" as CFString, kCFAllocatorDefault, 0)?.takeRetainedValue() else {
            return nil
        }
        return prop as? Bool
    }

    func resetActivations() {
        lock.lock()
        activateCount = 0
        recentActivations.removeAll()
        lock.unlock()
    }

    func isLockedNow() -> Bool {
        if let dict = CGSessionCopyCurrentDictionary() as? [String: Any] {
            if let locked = dict["CGSSessionScreenIsLocked"] as? Bool, locked {
                return true
            }
            if let onConsole = dict[kCGSessionOnConsoleKey as String] as? Bool, !onConsole {
                return true
            }
        }
        lock.lock()
        defer { lock.unlock() }
        return distScreenLocked || workspaceScreenAsleep || !workspaceSessionActive
    }

    /// Convert an AppKit bottom-left rect to CG top-left coordinates using the primary screen height.
    private static func appKitToCG(_ rect: NSRect, primaryHeight: CGFloat) -> RectBox {
        RectBox(
            x: Double(rect.origin.x),
            y: Double(primaryHeight - (rect.origin.y + rect.size.height)),
            w: Double(rect.size.width),
            h: Double(rect.size.height)
        )
    }

    func foregroundDisplayID() -> CGDirectDisplayID {
        let snap = snapshot()
        let screens = NSScreen.screens
        if snap.screen_index >= 0 && snap.screen_index < screens.count {
            if let id = screens[snap.screen_index].deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? CGDirectDisplayID {
                return id
            }
        }
        return CGMainDisplayID()
    }

    func snapshot() -> WindowSnapshot {
        let front = NSWorkspace.shared.frontmostApplication
        let frontPid = front?.processIdentifier ?? -1
        let frontBundle = front?.bundleIdentifier ?? ""
        let frontName = front?.localizedName ?? ""

        // Privacy rule: NEVER read kCGWindowName (window titles).
        // Query on-screen windows including desktop/backdrop layers so we can distinguish
        // native fullscreen Spaces from desktop-maximized windows on notched MacBooks.
        let rawList = (CGWindowListCopyWindowInfo([.optionOnScreenOnly], kCGNullWindowID) as? [[String: Any]]) ?? []

        var frontWinID: UInt32?
        var frontBounds: RectBox?
        var frontLayer: Int?
        var frontArea: Double = -1.0
        var layer0Windows: [(pid: Int32, id: UInt32, box: RectBox)] = []
        var menubarPresent = false
        var desktopIconPresent = false
        var fullscreenBackdropPresent = false

        for info in rawList {
            let layer = info[kCGWindowLayer as String] as? Int ?? -1
            let alpha = info[kCGWindowAlpha as String] as? Double ?? 1.0
            let ownerPid = info[kCGWindowOwnerPID as String] as? Int32 ?? -1
            let ownerName = info[kCGWindowOwnerName as String] as? String ?? ""
            let winID = info[kCGWindowNumber as String] as? UInt32 ?? 0
            guard let boundsDict = info[kCGWindowBounds as String] as? NSDictionary else { continue }
            var rect = CGRect.zero
            guard CGRectMakeWithDictionaryRepresentation(boundsDict, &rect) else { continue }
            let box = RectBox(x: Double(rect.origin.x), y: Double(rect.origin.y), w: Double(rect.size.width), h: Double(rect.size.height))

            // macOS menu bar sits at layer 24 (MainMenuWindowLevel) spanning the top of the screen
            if layer == 24 && rect.width >= 200 && rect.height >= 16 && rect.height <= 64 && alpha > 0.01 {
                menubarPresent = true
            }
            // Regular Desktop Spaces expose Finder's desktop icon window (~kCGDesktopIconWindowLevel);
            // native Fullscreen & Split View Spaces omit it and show Dock's fullscreen backdrop (-2147483622).
            if ownerName == "Finder" && layer < -1_000_000 && rect.width >= 400 && rect.height >= 400 {
                desktopIconPresent = true
            }
            if ownerName == "Dock" && layer == -2147483622 && rect.width >= 400 && rect.height >= 400 {
                fullscreenBackdropPresent = true
            }

            if layer == 0 && alpha > 0.01 && rect.width >= 40 && rect.height >= 40 && ownerName != "WindowManager" {
                layer0Windows.append((ownerPid, winID, box))
                if ownerPid == frontPid {
                    // Pick the LARGEST layer-0 window of frontPid, skipping auxiliary fullscreen toolbar strips
                    // (e.g. AppKit NSToolbarFullScreenWindow ~68pt or Chromium/Edge fullscreen top bar ~109pt).
                    let area = box.w * box.h
                    if area > frontArea {
                        frontArea = area
                        frontWinID = winID
                        frontBounds = box
                        frontLayer = layer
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
        if chosenIdx < screens.count {
            let scr = screens[chosenIdx]
            screenFrameCG = Self.appKitToCG(scr.frame, primaryHeight: primaryHeight)
            visibleFrameCG = Self.appKitToCG(scr.visibleFrame, primaryHeight: primaryHeight)
            safeTop = Double(scr.safeAreaInsets.top)
            isPrimary = (chosenIdx == 0)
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

        var onConsole: Bool?
        var screenLockedUndoc: Bool?
        if let dict = CGSessionCopyCurrentDictionary() as? [String: Any] {
            onConsole = dict[kCGSessionOnConsoleKey as String] as? Bool
            screenLockedUndoc = dict["CGSSessionScreenIsLocked"] as? Bool
        }

        lock.lock()
        let actCount = activateCount
        let recentAct = recentActivations
        let wsAsleep = workspaceScreenAsleep
        let wsSleep = workspaceSystemSleeping
        let wsActive = workspaceSessionActive
        let dLocked = distScreenLocked
        let dSaver = distScreensaverActive
        let sessEvents = recentSessionEvents
        lock.unlock()

        return WindowSnapshot(
            front_pid: frontPid,
            front_bundle_id: frontBundle,
            front_app_name: frontName,
            activate_count: actCount,
            recent_activations: recentAct,
            window_id: frontWinID,
            window_bounds: frontBounds,
            window_layer: frontLayer,
            screen_index: chosenIdx,
            screen_count: screens.count,
            screen_primary: isPrimary,
            screen_frame_cg: screenFrameCG,
            visible_frame_cg: visibleFrameCG,
            safe_area_top: safeTop,
            menubar_window_present: menubarPresent,
            desktop_icon_layer_present: desktopIconPresent,
            fullscreen_backdrop_present: fullscreenBackdropPresent,
            window_mode: mode,
            window_list_count: rawList.count,
            session_on_console: onConsole,
            session_screen_locked_undoc: screenLockedUndoc,
            workspace_screen_asleep: wsAsleep,
            workspace_system_sleeping: wsSleep,
            workspace_session_active: wsActive,
            dist_screen_locked_undoc: dLocked,
            dist_screensaver_active_undoc: dSaver,
            clamshell_closed: Self.readClamshellClosed(),
            recent_session_events: sessEvents
        )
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
        // On notched MacBooks, macOS native fullscreen windows sit below the 32-33pt notch strip
        // (y = safeTop or visible.y, bottom == screen bottom) even while layer-24 menu bar remains present.
        let topBarH = max(safeTop, visible.map { $0.y - s.y } ?? 0.0)
        let fullHBelowNotch = topBarH > 0 && abs(f.y - (s.y + topBarH)) <= tol && abs((f.y + f.h) - (s.y + s.h)) <= tol

        if fullW && fullHExact {
            return "fullscreen"
        }
        if fullW && fullHBelowNotch && (inFullscreenSpace || !menubarPresent) {
            return "fullscreen"
        }

        // Split View fullscreen: two side-by-side windows at fullscreen height inside a fullscreen Space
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
