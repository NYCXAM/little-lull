import AppKit
import CoreGraphics
import Foundation

struct DimmerStatus: Codable {
    let gamma_level: Double
    let gamma_cg_error: Int32
    let gamma_readback_r_max: Double
    let overlay_alpha: Double
    let overlay_level: String
    let overlay_window_ids: [UInt32]
}

final class DimmerProbe {
    private var gammaLevel: Double = 1.0
    private var gammaError: Int32 = 0
    private var gammaReadbackRMax: Double = 1.0

    private var overlayAlpha: Double = 0.0
    private var overlayLevelName: String = "screenSaver"
    private var panels: [NSPanel] = []
    var onOverlaysChanged: (() -> Void)?

    init() {
        NotificationCenter.default.addObserver(
            forName: NSApplication.didChangeScreenParametersNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            guard let self, self.overlayAlpha > 0.001 else { return }
            self.rebuildOverlays()
        }
    }

    func setGamma(level: Double) {
        let clamped = max(0.50, min(1.0, level))
        gammaLevel = clamped
        if clamped >= 0.999 {
            CGDisplayRestoreColorSyncSettings()
            gammaError = 0
            gammaReadbackRMax = readGammaMax(CGMainDisplayID())
            return
        }

        var displays = [CGDirectDisplayID](repeating: 0, count: 16)
        var count: UInt32 = 0
        let listErr = CGGetActiveDisplayList(UInt32(displays.count), &displays, &count)
        guard listErr == .success, count > 0 else {
            gammaError = listErr.rawValue
            return
        }

        let maxVal = CGGammaValue(clamped)
        var lastErr: CGError = .success
        for i in 0..<Int(count) {
            let err = CGSetDisplayTransferByFormula(
                displays[i],
                0.0, maxVal, 1.0,
                0.0, maxVal, 1.0,
                0.0, maxVal, 1.0
            )
            if err != .success { lastErr = err }
        }
        gammaError = lastErr.rawValue
        gammaReadbackRMax = readGammaMax(CGMainDisplayID())
    }

    private func readGammaMax(_ display: CGDirectDisplayID) -> Double {
        var rMin: CGGammaValue = 0, rMax: CGGammaValue = 0, rGam: CGGammaValue = 0
        var gMin: CGGammaValue = 0, gMax: CGGammaValue = 0, gGam: CGGammaValue = 0
        var bMin: CGGammaValue = 0, bMax: CGGammaValue = 0, bGam: CGGammaValue = 0
        let err = CGGetDisplayTransferByFormula(display, &rMin, &rMax, &rGam, &gMin, &gMax, &gGam, &bMin, &bMax, &bGam)
        return err == .success ? Double(rMax) : -1.0
    }

    private static func windowLevel(for name: String) -> NSWindow.Level {
        switch name {
        case "floating": return .floating
        case "statusBar": return .statusBar
        case "screenSaver": return .screenSaver
        default: return .screenSaver
        }
    }

    func setOverlay(alpha: Double, levelName: String = "screenSaver") {
        let clamped = max(0.0, min(0.75, alpha))
        overlayAlpha = clamped
        overlayLevelName = levelName
        DispatchQueue.main.async { [weak self] in
            self?.rebuildOverlays()
        }
    }

    private func rebuildOverlays() {
        for p in panels {
            p.orderOut(nil)
            p.close()
        }
        panels.removeAll()
        guard overlayAlpha > 0.001 else {
            onOverlaysChanged?()
            return
        }

        let lvl = Self.windowLevel(for: overlayLevelName)
        for screen in NSScreen.screens {
            let panel = NSPanel(
                contentRect: screen.frame,
                styleMask: [.borderless, .nonactivatingPanel],
                backing: .buffered,
                defer: false
            )
            panel.isOpaque = false
            panel.backgroundColor = NSColor(white: 0.0, alpha: CGFloat(overlayAlpha))
            panel.ignoresMouseEvents = true
            panel.hasShadow = false
            panel.hidesOnDeactivate = false
            panel.canHide = false
            panel.level = lvl
            panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
            panel.setFrame(screen.frame, display: true)
            panel.orderFrontRegardless()
            panels.append(panel)
        }
        onOverlaysChanged?()
    }

    func restoreAll() {
        if gammaLevel < 0.999 {
            CGDisplayRestoreColorSyncSettings()
            gammaLevel = 1.0
            gammaError = 0
            gammaReadbackRMax = readGammaMax(CGMainDisplayID())
        }
        if overlayAlpha > 0.001 || !panels.isEmpty {
            overlayAlpha = 0.0
            if Thread.isMainThread {
                rebuildOverlays()
            } else {
                DispatchQueue.main.sync { self.rebuildOverlays() }
            }
        }
    }

    func overlayWindowIDs() -> [UInt32] {
        if Thread.isMainThread {
            return panels.map { UInt32($0.windowNumber) }
        }
        var ids: [UInt32] = []
        DispatchQueue.main.sync {
            ids = self.panels.map { UInt32($0.windowNumber) }
        }
        return ids
    }

    func status() -> DimmerStatus {
        DimmerStatus(
            gamma_level: gammaLevel,
            gamma_cg_error: gammaError,
            gamma_readback_r_max: (gammaReadbackRMax * 1000).rounded() / 1000,
            overlay_alpha: overlayAlpha,
            overlay_level: overlayLevelName,
            overlay_window_ids: overlayWindowIDs()
        )
    }
}
