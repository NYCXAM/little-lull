import AppKit
import Darwin
import Foundation

struct TickLine: Codable {
    let ts_mono_ms: Int64
    let front_bundle_before: String
    let input: InputSummary
    let window: WindowSnapshot
    let devices: DeviceUse
}

private func writeJSONLine<T: Encodable>(_ value: T, encoder: JSONEncoder) -> Bool {
    guard let data = try? encoder.encode(value),
          var line = String(data: data, encoding: .utf8)
    else {
        return true
    }
    line.append("\n")
    let ok = line.withCString { ptr -> Bool in
        let len = strlen(ptr)
        return fwrite(ptr, 1, len, stdout) == len && fflush(stdout) == 0
    }
    return ok
}

final class HelperRunner: NSObject {
    private let inputProbe = InputProbe()
    private let windowProbe = WindowProbe()
    private let deviceProbe = DeviceProbe()
    private let encoder = JSONEncoder()
    private var tickTimer: Timer?
    private var activityToken: NSObjectProtocol?
    private var prevSession: Int = 1
    private var prevFrontBundle: String = ""

    func start() {
        signal(SIGPIPE, SIG_IGN)
        signal(SIGTERM, SIG_DFL)
        signal(SIGINT, SIG_DFL)

        // Prevent App Nap throttling without blocking normal system idle sleep.
        activityToken = ProcessInfo.processInfo.beginActivity(
            options: [.userInitiatedAllowingIdleSystemSleep],
            reason: "1 Hz input and foreground window sampling"
        )

        prevSession = windowProbe.currentSessionInt()
        prevFrontBundle = windowProbe.frontBundleID()
        inputProbe.start()
        deviceProbe.start()

        // Exit immediately when parent closes stdin pipe.
        DispatchQueue.global(qos: .utility).async {
            var buf = [UInt8](repeating: 0, count: 64)
            while true {
                let n = Darwin.read(STDIN_FILENO, &buf, buf.count)
                if n <= 0 {
                    if n < 0 && errno == EINTR { continue }
                    _exit(0)
                }
            }
        }

        let timer = Timer(timeInterval: 1.0, repeats: true) { [weak self] _ in
            self?.emitTick()
        }
        timer.tolerance = 0.02
        RunLoop.main.add(timer, forMode: .common)
        tickTimer = timer
    }

    private func emitTick() {
        let win = windowProbe.snapshot()
        let sessionAfter = win.locked ? 0 : 1
        let summary = inputProbe.flushSecond(sessionBefore: prevSession, sessionAfter: sessionAfter)
        let line = TickLine(
            ts_mono_ms: WindowProbe.monoMs(),
            front_bundle_before: prevFrontBundle,
            input: summary,
            window: win,
            devices: deviceProbe.snapshot()
        )
        prevSession = sessionAfter
        prevFrontBundle = win.front_bundle_id
        if !writeJSONLine(line, encoder: encoder) {
            _exit(0)
        }
    }
}

let cliArgs = CommandLine.arguments
if cliArgs.contains("--fixtures") {
    let code = FixturesRunner.run()
    exit(code)
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
if cliArgs.contains("--capture") {
    let captureRunner = CaptureRunner()
    captureRunner.start()
    app.run()
} else if cliArgs.contains("--dim") {
    let dimmerRunner = DimmerRunner()
    dimmerRunner.start()
    app.run()
} else {
    let runner = HelperRunner()
    runner.start()
    app.run()
}
