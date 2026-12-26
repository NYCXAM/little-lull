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
    let pad_active: Int
    let other_active: Int
    let session_slots: Int
    let turns: Int
    let rights: Int
    let drag: Int
    let move_keys: Int
    let skills: Int
    let cursor: Int
    let pad_changes: Int
    let pad_slot: Int
}

/// Polls public CGEventSource counters every 50 ms and summarizes once per second.
/// Never installs a CGEventTap, never requests Input Monitoring, and never reads key identities.
final class InputProbe {
    private let lock = NSLock()
    private let queue = DispatchQueue(label: "com.adaptiveeyecare.helper.input", qos: .userInteractive)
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

    // Per-second bucket (up to 20 slices of 50 ms)
    private var secReleases = 0
    private var secClicks = 0
    private var secRights = 0
    private var secMovingSlices = 0
    private var secDragSlices = 0
    private var secScrollSlices = 0
    private var secTurns = 0

    // Direction-reversal tracker (same 32-unit threshold as native/input.cpp)
    private var prevMouseLoc: NSPoint?
    private var accX: Double = 0
    private var accY: Double = 0
    private var dirX: Int = 0
    private var dirY: Int = 0

    // GameController state (mirrors XInput singleController semantics in native/input.cpp)
    private var prevPadMask: UInt32?
    private var secPadChanges = 0
    private var secPadActive = false

    init() {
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

    private func counter(_ type: CGEventType) -> UInt32 {
        CGEventSource.counterForEventType(stateID, eventType: type)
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

    private func tick50ms() {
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
        var localTurns = 0
        if let prev = prevMouseLoc {
            let dx = Double(loc.x - prev.x)
            let dy = Double(loc.y - prev.y)
            if abs(dx) >= 0.5 || abs(dy) >= 0.5 {
                if dx != 0 { Self.axisTurn(dx, acc: &accX, dir: &dirX, turns: &localTurns) }
                if dy != 0 { Self.axisTurn(dy, acc: &accY, dir: &dirY, turns: &localTurns) }
            }
        }
        prevMouseLoc = loc

        let controllers = GCController.controllers()
        var singlePadMask: UInt32?
        var padAnalog = false
        if controllers.count == 1, let pad = controllers.first?.extendedGamepad {
            var mask: UInt32 = 0
            if pad.buttonA.isPressed { mask |= 1 << 0 }
            if pad.buttonB.isPressed { mask |= 1 << 1 }
            if pad.buttonX.isPressed { mask |= 1 << 2 }
            if pad.buttonY.isPressed { mask |= 1 << 3 }
            if pad.leftShoulder.isPressed { mask |= 1 << 4 }
            if pad.rightShoulder.isPressed { mask |= 1 << 5 }
            if pad.dpad.up.isPressed { mask |= 1 << 6 }
            if pad.dpad.down.isPressed { mask |= 1 << 7 }
            if pad.dpad.left.isPressed { mask |= 1 << 8 }
            if pad.dpad.right.isPressed { mask |= 1 << 9 }
            let stickMoved = abs(pad.leftThumbstick.xAxis.value) > 0.2 ||
                abs(pad.leftThumbstick.yAxis.value) > 0.2 ||
                abs(pad.rightThumbstick.xAxis.value) > 0.2 ||
                abs(pad.rightThumbstick.yAxis.value) > 0.2 ||
                pad.leftTrigger.value > 0.15 || pad.rightTrigger.value > 0.15
            singlePadMask = mask
            padAnalog = stickMoved || mask != 0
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
        }
        if localTurns > 0 {
            secTurns = min(30, secTurns + localTurns)
        }
        if let mask = singlePadMask {
            if let prev = prevPadMask, prev != mask {
                secPadChanges = min(30, secPadChanges + 1)
            }
            prevPadMask = mask
            if padAnalog { secPadActive = true }
        } else {
            prevPadMask = nil
        }
        lock.unlock()
    }

    func flushSecond(sessionBefore: Int, sessionAfter: Int) -> InputSummary {
        lock.lock()
        defer {
            secReleases = 0
            secClicks = 0
            secRights = 0
            secMovingSlices = 0
            secDragSlices = 0
            secScrollSlices = 0
            secTurns = 0
            secPadChanges = 0
            secPadActive = false
            prevPadMask = nil
            accX = 0
            accY = 0
            dirX = 0
            dirY = 0
            lock.unlock()
        }

        let controllersCount = GCController.controllers().count
        let padSlot: Int = controllersCount == 0 ? -1 : (controllersCount == 1 ? 0 : -2)
        let usable = (sessionBefore == 1 && sessionAfter == 1)

        if !usable {
            return InputSummary(
                releases: 0,
                clicks: 0,
                moving: 0,
                valid: 0,
                session: sessionBefore == sessionAfter ? sessionAfter : -1,
                scroll: -1,
                pad_active: -1,
                other_active: -1,
                session_slots: -1,
                turns: -1,
                rights: -1,
                drag: -1,
                move_keys: -1,
                skills: -1,
                cursor: -1,
                pad_changes: -1,
                pad_slot: -1
            )
        }

        let hasDesktopInput = secReleases > 0 || secClicks > 0 || secMovingSlices > 0 || secScrollSlices > 0 || secDragSlices > 0
        let hasSinglePad = (padSlot == 0)

        return InputSummary(
            releases: min(30, secReleases),
            clicks: min(30, secClicks),
            moving: min(20, secMovingSlices),
            valid: 1,
            session: 1,
            scroll: min(20, secScrollSlices),
            pad_active: hasSinglePad ? (secPadActive ? 1 : 0) : -1,
            other_active: hasDesktopInput ? 1 : 0,
            session_slots: 0,
            turns: min(30, secTurns),
            rights: min(30, secRights),
            drag: min(20, secDragSlices),
            move_keys: -1,
            skills: -1,
            cursor: -1,
            pad_changes: hasSinglePad ? min(30, secPadChanges) : -1,
            pad_slot: padSlot
        )
    }
}
