import AppKit
import CoreGraphics
import Foundation
import GameController

struct InputSummary: Codable {
    let releases: Int
    let clicks: Int
    let moving: Int
    let valid: Int
    let session: Int
    let scroll: Int
    let scroll_events: Int
    let pad_active: Int
    let other_active: Int
    let session_slots: Int
    let turns: Int
    let rights: Int
    let drag: Int
    let move_keys: Int
    let skills: Int
    let cursor: Int
    let preflight_listen_access: Bool
    let total_releases: UInt64
    let total_clicks: UInt64
    let total_rights: UInt64
    let total_scroll_events: UInt64
    let hid_key_up_raw: UInt32
    let combined_key_up_raw: UInt32
    let hid_left_down_raw: UInt32
    let combined_left_down_raw: UInt32
    let mouse_location_changes: Int
    let last_scroll_burst_ms: Int64
    let last_scroll_burst_events: Int
    let scroll_burst_active: Bool
    let controllers_count: Int
    let pad_changes: Int
}

final class InputProbe {
    private let lock = NSLock()
    private let queue = DispatchQueue(label: "com.adaptiveeyecare.lab.input", qos: .userInteractive)
    private var timer: DispatchSourceTimer?

    private let stateID: CGEventSourceStateID = .combinedSessionState

    private var prevKeyUp: UInt32 = 0
    private var prevLeftDown: UInt32 = 0
    private var prevRightDown: UInt32 = 0
    private var prevOtherDown: UInt32 = 0
    private var prevMouseMoved: UInt32 = 0
    private var prevLeftDragged: UInt32 = 0
    private var prevRightDragged: UInt32 = 0
    private var prevOtherDragged: UInt32 = 0
    private var prevScrollWheel: UInt32 = 0

    // Per-second bucket (20 slices of 50ms)
    private var sliceIndex = 0
    private var secReleases = 0
    private var secClicks = 0
    private var secRights = 0
    private var secMovingSlices = 0
    private var secDragSlices = 0
    private var secScrollSlices = 0
    private var secScrollEvents = 0
    private var secTurns = 0
    private var secMouseLocChanges = 0

    // Direction-reversal tracker (same 32-unit threshold as native/input.cpp)
    private var prevMouseLoc: NSPoint?
    private var accX: Double = 0
    private var accY: Double = 0
    private var dirX: Int = 0
    private var dirY: Int = 0

    // Cumulative totals for E3 accuracy testing
    private var totalReleases: UInt64 = 0
    private var totalClicks: UInt64 = 0
    private var totalRights: UInt64 = 0
    private var totalScrollEvents: UInt64 = 0

    // Trackpad inertia burst tracking (E4)
    private var burstStartMs: Int64 = 0
    private var burstLastEventMs: Int64 = 0
    private var burstEvents: Int = 0
    private var burstActive = false
    private var lastBurstMs: Int64 = 0
    private var lastBurstEvents: Int = 0

    // GameController (E6)
    private var prevPadMask: UInt32 = 0
    private var secPadChanges = 0
    private var secPadActive = false

    private var latestSummary: InputSummary?

    init() {
        // Enable background GameController monitoring (E6)
        GCController.shouldMonitorBackgroundEvents = true

        prevKeyUp = counter(.keyUp)
        prevLeftDown = counter(.leftMouseDown)
        prevRightDown = counter(.rightMouseDown)
        prevOtherDown = counter(.otherMouseDown)
        prevMouseMoved = counter(.mouseMoved)
        prevLeftDragged = counter(.leftMouseDragged)
        prevRightDragged = counter(.rightMouseDragged)
        prevOtherDragged = counter(.otherMouseDragged)
        prevScrollWheel = counter(.scrollWheel)
        prevMouseLoc = NSEvent.mouseLocation
    }

    private func counter(_ type: CGEventType, state: CGEventSourceStateID? = nil) -> UInt32 {
        CGEventSource.counterForEventType(state ?? stateID, eventType: type)
    }

    private static func delta(_ now: UInt32, _ prev: inout UInt32) -> Int {
        let d = now &- prev
        prev = now
        return Int(min(d, 10_000))
    }

    private static func axisTurn(_ delta: Double, acc: inout Double, dir: inout Int, turns: inout Int) {
        acc += delta
        if abs(acc) >= 32.0 {
            let sign = acc > 0 ? 1 : -1
            if dir != 0 && sign != dir {
                turns = min(30, turns + 1)
            }
            dir = sign
            acc = 0
        }
    }

    func start() {
        let t = DispatchSource.makeTimerSource(queue: queue)
        t.schedule(deadline: .now() + .milliseconds(50), repeating: .milliseconds(50), leeway: .milliseconds(5))
        t.setEventHandler { [weak self] in
            self?.tick50ms()
        }
        timer = t
        t.resume()
    }

    func stop() {
        timer?.cancel()
        timer = nil
    }

    func resetTotals() {
        lock.lock()
        totalReleases = 0
        totalClicks = 0
        totalRights = 0
        totalScrollEvents = 0
        lastBurstMs = 0
        lastBurstEvents = 0
        burstActive = false
        burstEvents = 0
        lock.unlock()
    }

    private func tick50ms() {
        let nowMs = WindowProbe.monoMs()
        let dKeyUp = Self.delta(counter(.keyUp), &prevKeyUp)
        let dLeft = Self.delta(counter(.leftMouseDown), &prevLeftDown)
        let dRight = Self.delta(counter(.rightMouseDown), &prevRightDown)
        let dOther = Self.delta(counter(.otherMouseDown), &prevOtherDown)
        let dMove = Self.delta(counter(.mouseMoved), &prevMouseMoved)
        let dLDrag = Self.delta(counter(.leftMouseDragged), &prevLeftDragged)
        let dRDrag = Self.delta(counter(.rightMouseDragged), &prevRightDragged)
        let dODrag = Self.delta(counter(.otherMouseDragged), &prevOtherDragged)
        let dScroll = Self.delta(counter(.scrollWheel), &prevScrollWheel)

        let loc = NSEvent.mouseLocation
        var movedLoc = false
        var localTurns = 0
        if let prev = prevMouseLoc {
            let dx = Double(loc.x - prev.x)
            let dy = Double(loc.y - prev.y)
            if abs(dx) >= 0.5 || abs(dy) >= 0.5 {
                movedLoc = true
                if dx != 0 { Self.axisTurn(dx, acc: &accX, dir: &dirX, turns: &localTurns) }
                if dy != 0 { Self.axisTurn(dy, acc: &accY, dir: &dirY, turns: &localTurns) }
            }
        }
        prevMouseLoc = loc

        // Poll GameController state if any controller connected
        let controllers = GCController.controllers()
        var padMask: UInt32 = 0
        var padAnalog = false
        if let pad = controllers.first?.extendedGamepad {
            if pad.buttonA.isPressed { padMask |= 1 << 0 }
            if pad.buttonB.isPressed { padMask |= 1 << 1 }
            if pad.buttonX.isPressed { padMask |= 1 << 2 }
            if pad.buttonY.isPressed { padMask |= 1 << 3 }
            if pad.leftShoulder.isPressed { padMask |= 1 << 4 }
            if pad.rightShoulder.isPressed { padMask |= 1 << 5 }
            if pad.dpad.up.isPressed { padMask |= 1 << 6 }
            if pad.dpad.down.isPressed { padMask |= 1 << 7 }
            if pad.dpad.left.isPressed { padMask |= 1 << 8 }
            if pad.dpad.right.isPressed { padMask |= 1 << 9 }
            let stickMoved = abs(pad.leftThumbstick.xAxis.value) > 0.2 ||
                abs(pad.leftThumbstick.yAxis.value) > 0.2 ||
                abs(pad.rightThumbstick.xAxis.value) > 0.2 ||
                abs(pad.rightThumbstick.yAxis.value) > 0.2 ||
                pad.leftTrigger.value > 0.15 || pad.rightTrigger.value > 0.15
            padAnalog = stickMoved || padMask != 0
        }

        lock.lock()
        secReleases += dKeyUp
        secClicks += (dLeft + dRight + dOther)
        secRights += dRight
        if dMove > 0 || dLDrag > 0 || dRDrag > 0 || dODrag > 0 {
            secMovingSlices += 1
        }
        if dLDrag > 0 {
            secDragSlices += 1
        }
        if dScroll > 0 {
            secScrollSlices += 1
            secScrollEvents += dScroll
            if !burstActive {
                burstActive = true
                burstStartMs = nowMs
                burstEvents = dScroll
            } else {
                burstEvents += dScroll
            }
            burstLastEventMs = nowMs
        } else if burstActive && (nowMs - burstLastEventMs) >= 300 {
            lastBurstMs = max(0, burstLastEventMs - burstStartMs)
            lastBurstEvents = burstEvents
            burstActive = false
            burstEvents = 0
        }

        if movedLoc {
            secMouseLocChanges += 1
            secTurns = min(30, secTurns + localTurns)
        }

        totalReleases += UInt64(dKeyUp)
        totalClicks += UInt64(dLeft + dRight + dOther)
        totalRights += UInt64(dRight)
        totalScrollEvents += UInt64(dScroll)

        if !controllers.isEmpty {
            if padMask != prevPadMask {
                secPadChanges = min(30, secPadChanges + 1)
                prevPadMask = padMask
            }
            if padAnalog { secPadActive = true }
        }
        sliceIndex += 1
        lock.unlock()
    }

    func flushSecond(locked: Bool) -> InputSummary {
        lock.lock()
        defer { lock.unlock() }

        let controllersCount = GCController.controllers().count
        let anyOther = (secReleases > 0 || secClicks > 0 || secMovingSlices > 0 || secScrollSlices > 0) ? 1 : 0
        let valid = locked ? 0 : 1
        let session = locked ? 0 : 1
        let activeBurstMs = burstActive ? max(0, burstLastEventMs - burstStartMs) : lastBurstMs
        let activeBurstEvents = burstActive ? burstEvents : lastBurstEvents

        let summary = InputSummary(
            releases: min(30, secReleases),
            clicks: min(30, secClicks),
            moving: min(20, secMovingSlices),
            valid: valid,
            session: session,
            scroll: min(20, secScrollSlices),
            scroll_events: secScrollEvents,
            pad_active: controllersCount > 0 ? (secPadActive ? 1 : 0) : -1,
            other_active: valid == 1 ? anyOther : -1,
            session_slots: 0,
            turns: valid == 1 ? min(30, secTurns) : -1,
            rights: min(30, secRights),
            drag: min(20, secDragSlices),
            move_keys: -1,
            skills: -1,
            cursor: -1, // CGCursorIsVisible() is deprecated/unavailable since macOS 10.9; report unknown (-1)
            preflight_listen_access: CGPreflightListenEventAccess(),
            total_releases: totalReleases,
            total_clicks: totalClicks,
            total_rights: totalRights,
            total_scroll_events: totalScrollEvents,
            hid_key_up_raw: counter(.keyUp, state: .hidSystemState),
            combined_key_up_raw: counter(.keyUp, state: .combinedSessionState),
            hid_left_down_raw: counter(.leftMouseDown, state: .hidSystemState),
            combined_left_down_raw: counter(.leftMouseDown, state: .combinedSessionState),
            mouse_location_changes: secMouseLocChanges,
            last_scroll_burst_ms: activeBurstMs,
            last_scroll_burst_events: activeBurstEvents,
            scroll_burst_active: burstActive,
            controllers_count: controllersCount,
            pad_changes: controllersCount > 0 ? secPadChanges : -1
        )

        sliceIndex = 0
        secReleases = 0
        secClicks = 0
        secRights = 0
        secMovingSlices = 0
        secDragSlices = 0
        secScrollSlices = 0
        secScrollEvents = 0
        secTurns = 0
        secMouseLocChanges = 0
        secPadChanges = 0
        secPadActive = false
        accX = 0
        accY = 0
        dirX = 0
        dirY = 0

        latestSummary = summary
        return summary
    }
}
