import AppKit
import CoreGraphics
import Darwin
import Foundation

/// Separate `--dim` translucent black overlay process for macOS.
/// - Creates one borderless, non-activating, click-through `NSPanel` per `NSScreen` at `.screenSaver` level
///   covering the menu bar, Dock, and native fullscreen spaces.
/// - Reuses panels in place while alpha changes (so window IDs stay stable and ScreenCaptureKit does not
///   repeatedly rebuild its exclusion filter), and removes panels when alpha returns to 0.
/// - Accepts either target values (`0.3000\n`, smoothly glided using `windows/dimmer.py` constants) or
///   direct values (`=0.1234\n`, applied immediately) on stdin.
/// - Restores smoothly to 0 after 15 s without stdin updates, rebuilds overlays on screen/wake changes,
///   and exits immediately on stdin EOF so WindowServer reclaims overlays at once.
final class DimmerRunner: NSObject {
    private static let maxDim: Double = 0.5       // 1 - DARKEST
    private static let stepS: Double = 0.025      // STEP_S
    private static let stepMin: Double = 0.0008   // STEP
    private static let overS: Double = 1.1        // OVER_S
    private static let suddenS: Double = 0.6      // SUDDEN_S
    private static let suddenGap: Double = 0.06   // SUDDEN
    private static let roundS: Double = 0.15      // ROUND_S
    private static let silentS: Double = 15.0     // SILENT_S
    private static let hideThreshold: Double = 0.0004

    private var panels: [NSPanel] = []
    private var appliedLevel: Double = 0.0
    private var targetLevel: Double = 0.0
    private var lastHeard: Double = ProcessInfo.processInfo.systemUptime

    // Glide state (mirrors eyecare/platforms/windows/dimmer.py)
    private var glideAt: Double = 0.0
    private var glideWay: Double = 0.0
    private var glideStart: Double = 0.0
    private var glideSince: Double = 0.0
    private var glideOver: Double = overS
    private var glideGoal: Double? = nil
    private var glideLast: Double = 0.0

    private var glideTimer: Timer?
    private var watchdogTimer: Timer?
    private var activityToken: NSObjectProtocol?

    func start() {
        signal(SIGPIPE, SIG_IGN)
        signal(SIGTERM, SIG_DFL)
        signal(SIGINT, SIG_DFL)

        activityToken = ProcessInfo.processInfo.beginActivity(
            options: [.userInitiatedAllowingIdleSystemSleep],
            reason: "Screen dimming overlay"
        )

        registerObservers()
        startStdinReader()
    }

    private func registerObservers() {
        NotificationCenter.default.addObserver(
            forName: NSApplication.didChangeScreenParametersNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.handleDisplayChange()
        }

        let ws = NSWorkspace.shared.notificationCenter
        let wakeNames: [NSNotification.Name] = [
            NSWorkspace.didWakeNotification,
            NSWorkspace.screensDidWakeNotification,
            NSWorkspace.sessionDidBecomeActiveNotification,
        ]
        for name in wakeNames {
            ws.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
                self?.handleDisplayChange()
            }
        }
        ws.addObserver(forName: NSWorkspace.activeSpaceDidChangeNotification, object: nil, queue: .main) { [weak self] _ in
            self?.reassertOrder()
        }
    }

    private func startStdinReader() {
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            var buf = [UInt8](repeating: 0, count: 512)
            var pending = Data()
            while true {
                let n = Darwin.read(STDIN_FILENO, &buf, buf.count)
                if n <= 0 {
                    if n < 0 && errno == EINTR { continue }
                    // Parent closed stdin or crashed: exit immediately so WindowServer drops panels.
                    _exit(0)
                }
                pending.append(buf, count: n)
                while let nl = pending.firstIndex(of: 0x0A) {
                    let slice = pending.prefix(upTo: nl)
                    pending.removeSubrange(...nl)
                    guard let raw = String(data: slice, encoding: .utf8) else { continue }
                    let line = raw.trimmingCharacters(in: .whitespacesAndNewlines)
                    if line.isEmpty { continue }
                    DispatchQueue.main.async { [weak self] in
                        self?.handleCommand(line)
                    }
                }
            }
        }
    }

    private func clamp(_ value: Double) -> Double {
        if !value.isFinite { return 0.0 }
        return max(0.0, min(Self.maxDim, value))
    }

    private func handleCommand(_ line: String) {
        let now = ProcessInfo.processInfo.systemUptime
        lastHeard = now
        if line == "ping" || line == "keepalive" {
            return
        }
        if line.hasPrefix("=") {
            guard let parsed = Double(line.dropFirst()) else { return }
            let val = clamp(parsed)
            stopGlideTimer()
            targetLevel = val
            glideAt = val
            glideWay = val
            glideStart = val
            glideGoal = val
            glideLast = now
            applyOverlay(val)
            updateWatchdog()
            return
        }
        guard let parsed = Double(line) else { return }
        let val = clamp(parsed)
        targetLevel = val
        if abs(targetLevel - appliedLevel) >= Self.stepMin || (targetLevel == 0.0 && appliedLevel > 0.0) {
            startGlideTimer()
        } else {
            stopGlideTimer()
        }
        updateWatchdog()
    }

    private func startGlideTimer() {
        if glideTimer != nil { return }
        let now = ProcessInfo.processInfo.systemUptime
        glideAt = appliedLevel
        glideWay = appliedLevel
        glideStart = appliedLevel
        glideGoal = nil
        glideLast = now
        let timer = Timer(timeInterval: Self.stepS, repeats: true) { [weak self] _ in
            self?.stepGlide()
        }
        timer.tolerance = 0.004
        RunLoop.main.add(timer, forMode: .common)
        glideTimer = timer
        stepGlide()
    }

    private func stopGlideTimer() {
        glideTimer?.invalidate()
        glideTimer = nil
    }

    private func stepGlide() {
        let now = ProcessInfo.processInfo.systemUptime
        if appliedLevel == targetLevel {
            stopGlideTimer()
            updateWatchdog()
            return
        }
        if glideGoal != targetLevel {
            glideStart = glideWay
            glideSince = now
            glideGoal = targetLevel
            glideOver = abs(targetLevel - glideAt) > Self.suddenGap ? Self.suddenS : Self.overS
        }
        let last = glideLast
        glideLast = now
        let frac = min(1.0, max(0.0, (now - glideSince) / glideOver))
        glideWay = glideStart + (targetLevel - glideStart) * frac
        glideAt += (glideWay - glideAt) * (1.0 - exp((last - now) / Self.roundS))
        let done = (glideWay == targetLevel) && (abs(targetLevel - glideAt) < Self.stepMin)
        if done || abs(glideAt - appliedLevel) >= Self.stepMin {
            applyOverlay(done ? targetLevel : glideAt)
        }
        if done {
            glideAt = targetLevel
            glideWay = targetLevel
            stopGlideTimer()
            updateWatchdog()
        }
    }

    private func updateWatchdog() {
        let active = appliedLevel > Self.hideThreshold || targetLevel > Self.hideThreshold
        if active {
            if watchdogTimer == nil {
                let timer = Timer(timeInterval: 1.0, repeats: true) { [weak self] _ in
                    self?.checkSilence()
                }
                timer.tolerance = 0.2
                RunLoop.main.add(timer, forMode: .common)
                watchdogTimer = timer
            }
        } else {
            watchdogTimer?.invalidate()
            watchdogTimer = nil
        }
    }

    private func checkSilence() {
        let now = ProcessInfo.processInfo.systemUptime
        if now - lastHeard > Self.silentS && (targetLevel > 0.0 || appliedLevel > 0.0) {
            targetLevel = 0.0
            startGlideTimer()
        }
    }

    private func clearPanels() {
        for panel in panels {
            panel.orderOut(nil)
            panel.close()
        }
        panels.removeAll()
    }

    private func makePanel(for screen: NSScreen, alpha: Double) -> NSPanel {
        let panel = NSPanel(
            contentRect: screen.frame,
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        panel.isReleasedWhenClosed = false
        panel.isOpaque = false
        panel.backgroundColor = NSColor(white: 0.0, alpha: CGFloat(alpha))
        panel.ignoresMouseEvents = true
        panel.hasShadow = false
        panel.hidesOnDeactivate = false
        panel.canHide = false
        panel.level = .screenSaver
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
        panel.setFrame(screen.frame, display: true)
        panel.orderFrontRegardless()
        return panel
    }

    private func rebuildPanels(alpha: Double) {
        clearPanels()
        guard alpha > Self.hideThreshold else { return }
        for screen in NSScreen.screens {
            panels.append(makePanel(for: screen, alpha: alpha))
        }
    }

    private func applyOverlay(_ level: Double) {
        let clamped = clamp(level)
        appliedLevel = clamped
        if clamped <= Self.hideThreshold {
            appliedLevel = 0.0
            if !panels.isEmpty {
                clearPanels()
            }
            return
        }
        let screens = NSScreen.screens
        if panels.count != screens.count {
            rebuildPanels(alpha: clamped)
            return
        }
        let color = NSColor(white: 0.0, alpha: CGFloat(clamped))
        for (panel, screen) in zip(panels, screens) {
            if panel.frame != screen.frame {
                panel.setFrame(screen.frame, display: true)
            }
            panel.backgroundColor = color
            panel.orderFrontRegardless()
        }
    }

    private func handleDisplayChange() {
        guard appliedLevel > Self.hideThreshold else { return }
        rebuildPanels(alpha: appliedLevel)
    }

    private func reassertOrder() {
        guard appliedLevel > Self.hideThreshold else { return }
        for panel in panels {
            panel.orderFrontRegardless()
        }
    }
}
