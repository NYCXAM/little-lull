import AppKit
import Darwin
import Foundation

struct TickPayload: Codable {
    let ts_wall: String
    let ts_mono_ms: Int64
    let dt_ms: Int64
    let pid: Int32
    let ppid: Int32
    let rss_mb: Double
    let app_nap_prevented: Bool
    let window: WindowSnapshot
    let input: InputSummary
    let capture: CaptureStatus
    let dimmer: DimmerStatus
}

struct HelperCommand: Decodable {
    let cmd: String
    let mode: String?
    let level: Double?
    let alpha: Double?
    let level_name: String?
    let bundle_ids: [String]?
    let exclude_self: Bool?
    let prevent: Bool?
}

final class HelperApp {
    let windowProbe = WindowProbe()
    let inputProbe = InputProbe()
    let dimmerProbe = DimmerProbe()
    lazy var captureProbe: CaptureProbe = {
        let cp = CaptureProbe(windowProbe: windowProbe, dimmerProbe: dimmerProbe)
        dimmerProbe.onOverlaysChanged = { [weak cp] in cp?.overlaysChanged() }
        return cp
    }()

    private var activityToken: NSObjectProtocol?
    private var appNapPrevented = false
    private var lastTickMonoMs: Int64 = WindowProbe.monoMs()
    private var timer: Timer?

    private let isoFmt: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()
    private let encoder = JSONEncoder()

    func setAppNapPrevented(_ prevent: Bool) {
        if prevent && activityToken == nil {
            activityToken = ProcessInfo.processInfo.beginActivity(
                options: [.userInitiatedAllowingIdleSystemSleep, .latencyCritical],
                reason: "EyeCareLab 1Hz background monitoring"
            )
            appNapPrevented = true
        } else if !prevent, let tok = activityToken {
            ProcessInfo.processInfo.endActivity(tok)
            activityToken = nil
            appNapPrevented = false
        }
    }

    private static func currentRSSMB() -> Double {
        var info = mach_task_basic_info()
        var count = mach_msg_type_number_t(MemoryLayout<mach_task_basic_info>.size) / 4
        let kr: kern_return_t = withUnsafeMutablePointer(to: &info) {
            $0.withMemoryRebound(to: integer_t.self, capacity: Int(count)) {
                task_info(mach_task_self_, task_flavor_t(MACH_TASK_BASIC_INFO), $0, &count)
            }
        }
        guard kr == KERN_SUCCESS else { return -1.0 }
        return ((Double(info.resident_size) / (1024.0 * 1024.0)) * 100).rounded() / 100
    }

    func emitTick() {
        let nowMs = WindowProbe.monoMs()
        let dt = nowMs - lastTickMonoMs
        lastTickMonoMs = nowMs

        let win = windowProbe.snapshot()
        let locked = windowProbe.isLockedNow()
        let inp = inputProbe.flushSecond(locked: locked)
        let cap = captureProbe.status()
        let dim = dimmerProbe.status()

        let payload = TickPayload(
            ts_wall: isoFmt.string(from: Date()),
            ts_mono_ms: nowMs,
            dt_ms: dt,
            pid: getpid(),
            ppid: getppid(),
            rss_mb: Self.currentRSSMB(),
            app_nap_prevented: appNapPrevented,
            window: win,
            input: inp,
            capture: cap,
            dimmer: dim
        )
        if let data = try? encoder.encode(payload), let line = String(data: data, encoding: .utf8) {
            print(line)
            fflush(stdout)
        }
    }

    func handleCommand(_ c: HelperCommand) {
        switch c.cmd {
        case "capture_start":
            captureProbe.start(mode: c.mode ?? "screenshot", excludeBundleIds: c.bundle_ids, excludeSelf: c.exclude_self)
        case "capture_stop":
            captureProbe.stop()
        case "capture_set_exclude":
            captureProbe.setExclusions(bundleIds: c.bundle_ids ?? [], excludeSelf: c.exclude_self ?? false)
        case "dim_gamma":
            dimmerProbe.setGamma(level: c.level ?? 1.0)
        case "dim_overlay":
            dimmerProbe.setOverlay(alpha: c.alpha ?? 0.0, levelName: c.level_name ?? "screenSaver")
        case "dim_restore":
            dimmerProbe.restoreAll()
        case "app_nap":
            setAppNapPrevented(c.prevent ?? true)
        case "reset_input_totals":
            inputProbe.resetTotals()
        case "reset_activations":
            windowProbe.resetActivations()
        case "quit":
            shutdownAndExit(code: 0)
        default:
            break
        }
    }

    func shutdownAndExit(code: Int32) {
        captureProbe.stop()
        inputProbe.stop()
        dimmerProbe.restoreAll()
        setAppNapPrevented(false)
        exit(code)
    }

    func run() {
        let app = NSApplication.shared
        app.setActivationPolicy(.prohibited)

        if CommandLine.arguments.contains("--no-app-nap") {
            setAppNapPrevented(true)
        }

        // Clean shutdown on SIGTERM / SIGINT (kill -9 intentionally bypasses this for D crash test)
        signal(SIGTERM, SIG_IGN)
        signal(SIGINT, SIG_IGN)
        let termSrc = DispatchSource.makeSignalSource(signal: SIGTERM, queue: .main)
        termSrc.setEventHandler { [weak self] in self?.shutdownAndExit(code: 0) }
        termSrc.resume()
        let intSrc = DispatchSource.makeSignalSource(signal: SIGINT, queue: .main)
        intSrc.setEventHandler { [weak self] in self?.shutdownAndExit(code: 0) }
        intSrc.resume()

        inputProbe.start()

        // Read newline-delimited JSON commands from stdin; EOF exits cleanly
        DispatchQueue.global(qos: .utility).async { [weak self] in
            let decoder = JSONDecoder()
            while let line = readLine(strippingNewline: true) {
                if line.isEmpty { continue }
                if let data = line.data(using: .utf8), let cmd = try? decoder.decode(HelperCommand.self, from: data) {
                    DispatchQueue.main.async {
                        self?.handleCommand(cmd)
                    }
                }
            }
            DispatchQueue.main.async {
                self?.shutdownAndExit(code: 0)
            }
        }

        // RunLoop timer so App Nap behavior is honestly observable in F5
        timer = Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { [weak self] _ in
            self?.emitTick()
        }
        RunLoop.main.add(timer!, forMode: .common)
        emitTick()
        app.run()
    }
}

let helper = HelperApp()
helper.run()
