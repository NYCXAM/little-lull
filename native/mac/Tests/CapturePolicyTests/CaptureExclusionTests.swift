import CoreGraphics
import XCTest
@testable import CapturePolicy

final class CaptureExclusionTests: XCTestCase {
    private let screenRect = CGRect(x: 0, y: 0, width: 1470, height: 956)

    func testHighLayerExcludedWindowsNeverTriggerSharedDisplayButEnterFilterSet() {
        let entries: [DesktopWindowEntry] = [
            // Normal foreground window of an allowed app
            DesktopWindowEntry(
                windowID: 100, ownerPid: 10, ownerBundle: "com.apple.safari",
                layer: 0, alpha: 1.0, bounds: CGRect(x: 100, y: 80, width: 1000, height: 700),
                isExcludedApp: false, isOwnDimmerPid: false, isOwnApp: false
            ),
            // Menu bar status icon (layer 25, narrow 18x24) of an excluded app
            DesktopWindowEntry(
                windowID: 201, ownerPid: 20, ownerBundle: "com.example.secret",
                layer: 25, alpha: 1.0, bounds: CGRect(x: 1100, y: 0, width: 18, height: 24),
                isExcludedApp: true, isOwnDimmerPid: false, isOwnApp: false
            ),
            // Pop-up menu / overlay (layer 101, 1090x900) of an excluded app
            DesktopWindowEntry(
                windowID: 202, ownerPid: 20, ownerBundle: "com.example.secret",
                layer: 101, alpha: 1.0, bounds: CGRect(x: 150, y: 40, width: 1090, height: 900),
                isExcludedApp: true, isOwnDimmerPid: false, isOwnApp: false
            ),
        ]

        let summary = CaptureExclusionPolicy.classifyDesktopWindows(
            entries: entries,
            frontPid: 10,
            displayRect: screenRect,
            checkExclusions: true
        )

        XCTAssertEqual(summary.frontWinID, 100)
        XCTAssertFalse(summary.excludedVisibleOnDisplay, "Layer >= 20 windows must not trigger shared_display")
        XCTAssertTrue(summary.visibleNormalExcludedPids.isEmpty)
        XCTAssertEqual(summary.excludedWindowsByID, [201: 20, 202: 20])
    }

    func testNormalAndFloatingExcludedWindowsTriggerSharedDisplayAndFilterSet() {
        let entries: [DesktopWindowEntry] = [
            DesktopWindowEntry(
                windowID: 100, ownerPid: 10, ownerBundle: "com.apple.safari",
                layer: 0, alpha: 1.0, bounds: CGRect(x: 100, y: 80, width: 1000, height: 700),
                isExcludedApp: false, isOwnDimmerPid: false, isOwnApp: false
            ),
            // Floating layer-3 window of excluded app
            DesktopWindowEntry(
                windowID: 203, ownerPid: 20, ownerBundle: "com.example.secret",
                layer: 3, alpha: 1.0, bounds: CGRect(x: 200, y: 100, width: 600, height: 500),
                isExcludedApp: true, isOwnDimmerPid: false, isOwnApp: false
            ),
        ]

        let summary = CaptureExclusionPolicy.classifyDesktopWindows(
            entries: entries,
            frontPid: 10,
            displayRect: screenRect,
            checkExclusions: true
        )

        XCTAssertTrue(summary.excludedVisibleOnDisplay)
        XCTAssertEqual(summary.visibleNormalExcludedPids, [20])
        XCTAssertEqual(summary.excludedWindowsByID, [203: 20])
    }

    func testOffDisplayAndWindowManagerWindowsAreIgnored() {
        let entries: [DesktopWindowEntry] = [
            // Excluded window entirely on another display (x = 2000)
            DesktopWindowEntry(
                windowID: 210, ownerPid: 20, ownerBundle: "com.example.secret",
                layer: 0, alpha: 1.0, bounds: CGRect(x: 2000, y: 100, width: 800, height: 600),
                isExcludedApp: true, isOwnDimmerPid: false, isOwnApp: false
            ),
            // WindowManager overlay must always be ignored
            DesktopWindowEntry(
                windowID: 211, ownerPid: 99, ownerBundle: "com.apple.WindowManager",
                layer: 3, alpha: 1.0, bounds: CGRect(x: 0, y: 0, width: 300, height: 300),
                isExcludedApp: true, isOwnDimmerPid: false, isOwnApp: false
            ),
        ]

        let summary = CaptureExclusionPolicy.classifyDesktopWindows(
            entries: entries,
            frontPid: 10,
            displayRect: screenRect,
            checkExclusions: true
        )

        XCTAssertFalse(summary.excludedVisibleOnDisplay)
        XCTAssertTrue(summary.excludedWindowsByID.isEmpty)
    }

    func testDimmerOverlayAndOwnMainWindowAreClassifiedSeparately() {
        let entries: [DesktopWindowEntry] = [
            // Own main window (layer 0)
            DesktopWindowEntry(
                windowID: 300, ownerPid: 30, ownerBundle: "com.adaptiveeyecare.assistant",
                layer: 0, alpha: 1.0, bounds: CGRect(x: 200, y: 120, width: 900, height: 640),
                isExcludedApp: false, isOwnDimmerPid: false, isOwnApp: true
            ),
            // Invisible eye camera panel (layer 25, alpha 0) must be ignored
            DesktopWindowEntry(
                windowID: 301, ownerPid: 30, ownerBundle: "com.adaptiveeyecare.assistant",
                layer: 25, alpha: 0.0, bounds: CGRect(x: 0, y: 0, width: 64, height: 48),
                isExcludedApp: false, isOwnDimmerPid: false, isOwnApp: true
            ),
            // Own --dim overlay (layer 1000)
            DesktopWindowEntry(
                windowID: 302, ownerPid: 31, ownerBundle: "com.adaptiveeyecare.assistant",
                layer: 1000, alpha: 0.30, bounds: screenRect,
                isExcludedApp: false, isOwnDimmerPid: true, isOwnApp: false
            ),
            // Excluded app screensaver-layer window (layer 1000, NOT our dimmer) still enters filter set
            DesktopWindowEntry(
                windowID: 400, ownerPid: 40, ownerBundle: "com.example.secret",
                layer: 1000, alpha: 1.0, bounds: CGRect(x: 100, y: 100, width: 800, height: 600),
                isExcludedApp: true, isOwnDimmerPid: false, isOwnApp: false
            ),
        ]

        let summary = CaptureExclusionPolicy.classifyDesktopWindows(
            entries: entries,
            frontPid: 30,
            displayRect: screenRect,
            checkExclusions: true
        )

        XCTAssertFalse(summary.excludedVisibleOnDisplay)
        XCTAssertEqual(summary.dimmerWindowsByID, [302: 31])
        XCTAssertEqual(summary.ownNonDimmerWindowIDs, [300])
        XCTAssertEqual(summary.excludedWindowsByID, [400: 40])
    }

    func testPlanFilterExceptsOwnMainWindowWhenDimmerActiveAndNeverExceptsDimmer() {
        let scApps: [SCAppEntry] = [
            SCAppEntry(pid: 30, bundleID: "com.adaptiveeyecare.assistant", isExcludedApp: false),
            SCAppEntry(pid: 31, bundleID: "com.adaptiveeyecare.assistant", isExcludedApp: false), // --dim
            SCAppEntry(pid: 40, bundleID: "com.example.secret", isExcludedApp: true),
        ]
        let scWindows: [SCWindowEntry] = [
            SCWindowEntry(windowID: 300, ownerPid: 30, ownerBundleID: "com.adaptiveeyecare.assistant", layer: 0),
            SCWindowEntry(windowID: 305, ownerPid: 30, ownerBundleID: "com.adaptiveeyecare.assistant", layer: 3),
            SCWindowEntry(windowID: 302, ownerPid: 31, ownerBundleID: "com.adaptiveeyecare.assistant", layer: 1000),
            SCWindowEntry(windowID: 401, ownerPid: 40, ownerBundleID: "com.example.secret", layer: 25),
        ]

        let plan = CaptureExclusionPolicy.planFilter(
            scApps: scApps,
            scWindows: scWindows,
            dimmerPids: [31],
            dimmerWindowIDs: [302],
            ownAppBundleID: "com.adaptiveeyecare.assistant",
            ownAppIsExcluded: false
        )

        XCTAssertEqual(plan.excludedAppPids, [40])
        XCTAssertEqual(plan.excludedDimmerPids, [31])
        XCTAssertEqual(plan.exceptedOwnWindowIDs, [300, 305])
        XCTAssertFalse(plan.exceptedOwnWindowIDs.contains(302), "Dimmer window must never be excepted")

        // If our own bundle ID were explicitly excluded, do not except own windows.
        let excludedOwnPlan = CaptureExclusionPolicy.planFilter(
            scApps: scApps,
            scWindows: scWindows,
            dimmerPids: [31],
            dimmerWindowIDs: [302],
            ownAppBundleID: "com.adaptiveeyecare.assistant",
            ownAppIsExcluded: true
        )
        XCTAssertTrue(excludedOwnPlan.exceptedOwnWindowIDs.isEmpty)
    }

    func testPlanFilterHasNoExceptionsWhenDimmerInactive() {
        let scApps: [SCAppEntry] = [
            SCAppEntry(pid: 30, bundleID: "com.adaptiveeyecare.assistant", isExcludedApp: false),
            SCAppEntry(pid: 40, bundleID: "com.example.secret", isExcludedApp: true),
        ]
        let scWindows: [SCWindowEntry] = [
            SCWindowEntry(windowID: 300, ownerPid: 30, ownerBundleID: "com.adaptiveeyecare.assistant", layer: 0),
            SCWindowEntry(windowID: 401, ownerPid: 40, ownerBundleID: "com.example.secret", layer: 25),
        ]

        let plan = CaptureExclusionPolicy.planFilter(
            scApps: scApps,
            scWindows: scWindows,
            dimmerPids: [],
            dimmerWindowIDs: [],
            ownAppBundleID: "com.adaptiveeyecare.assistant",
            ownAppIsExcluded: false
        )

        XCTAssertEqual(plan.excludedAppPids, [40])
        XCTAssertTrue(plan.excludedDimmerPids.isEmpty)
        XCTAssertTrue(plan.exceptedOwnWindowIDs.isEmpty)
    }

    func testTrackerCoversFuturePopupsWithoutRebuildsAndHandlesUnlistedMenuIcon() {
        var tracker = FilterSyncTracker()

        // 1. Late-launched menu-bar-only excluded app appears with menu bar icon 201 (PID 20).
        let snapIconOnly = DesktopExclusionSummary(excludedWindowsByID: [201: 20])
        let d1 = tracker.evaluate(against: snapIconOnly)
        XCTAssertTrue(d1.needsUpdate)
        XCTAssertTrue(d1.missingExcluded)
        XCTAssertTrue(d1.mustHoldOutput)

        // 2a. Suppose SCK did NOT return PID 20 when it only had menu bar icon 201:
        tracker.applyBuild(requested: snapIconOnly, plan: FilterBuildPlan())
        XCTAssertEqual(tracker.unlistedExcludedWindowIDs, [201])
        XCTAssertTrue(tracker.isExcludedWindowCovered(windowID: 201, ownerPid: 20))

        // 2b. Subsequent ticks with ONLY menu bar icon 201 must NOT rebuild or hold output.
        let d2 = tracker.evaluate(against: snapIconOnly)
        XCTAssertFalse(d2.needsUpdate)
        XCTAssertFalse(d2.mustHoldOutput)

        // 3. Now PID 20 opens a layer-101 popup (new window ID 202): must immediately trigger update & hold output.
        let snapWithPopup = DesktopExclusionSummary(excludedWindowsByID: [201: 20, 202: 20])
        XCTAssertFalse(tracker.isExcludedWindowCovered(windowID: 202, ownerPid: 20))
        let d3 = tracker.evaluate(against: snapWithPopup)
        XCTAssertTrue(d3.needsUpdate)
        XCTAssertTrue(d3.missingExcluded)
        XCTAssertTrue(d3.mustHoldOutput)

        // 4. Filter rebuild succeeds and SCK now includes PID 20 in excludingApplications.
        tracker.applyBuild(
            requested: snapWithPopup,
            plan: FilterBuildPlan(excludedAppPids: [20])
        )
        XCTAssertTrue(tracker.unlistedExcludedWindowIDs.isEmpty)
        XCTAssertEqual(tracker.filterExcludedAppPids, [20])

        // 5. Future popups (window IDs 203, 204) from PID 20 require ZERO rebuilds.
        let snapLaterPopup = DesktopExclusionSummary(excludedWindowsByID: [201: 20, 203: 20])
        XCTAssertTrue(tracker.isExcludedWindowCovered(windowID: 203, ownerPid: 20))
        let d4 = tracker.evaluate(against: snapLaterPopup)
        XCTAssertFalse(d4.needsUpdate)
        XCTAssertFalse(d4.mustHoldOutput)
    }

    func testTrackerRebuildsOnceWhenOwnMainWindowOpensDuringDimmingAndPrunesUnlisted() {
        var tracker = FilterSyncTracker()

        // Dimmer starts while main window is hidden (tray mode)
        let snapDimOnly = DesktopExclusionSummary(dimmerWindowsByID: [302: 31], ownNonDimmerWindowIDs: [])
        XCTAssertTrue(tracker.evaluate(against: snapDimOnly).missingDimmer)
        tracker.applyBuild(
            requested: snapDimOnly,
            plan: FilterBuildPlan(excludedDimmerPids: [31], exceptedOwnWindowIDs: [])
        )
        XCTAssertFalse(tracker.evaluate(against: snapDimOnly).needsUpdate)

        // User opens main window 300 while dimmer is still active -> rebuilds once to except 300.
        let snapMainOpened = DesktopExclusionSummary(dimmerWindowsByID: [302: 31], ownNonDimmerWindowIDs: [300])
        let dOpen = tracker.evaluate(against: snapMainOpened)
        XCTAssertTrue(dOpen.needsUpdate)
        XCTAssertTrue(dOpen.missingOwnException)
        XCTAssertTrue(dOpen.mustHoldOutput)

        // Even if SCK temporarily omits window 300, it is recorded once to avoid a rebuild loop.
        tracker.applyBuild(
            requested: snapMainOpened,
            plan: FilterBuildPlan(excludedDimmerPids: [31], exceptedOwnWindowIDs: [])
        )
        XCTAssertEqual(tracker.unlistedOwnWindowIDs, [300])
        XCTAssertFalse(tracker.evaluate(against: snapMainOpened).needsUpdate)

        // A second own window 305 still triggers a rebuild.
        let snapSecondOwn = DesktopExclusionSummary(dimmerWindowsByID: [302: 31], ownNonDimmerWindowIDs: [300, 305])
        XCTAssertTrue(tracker.evaluate(against: snapSecondOwn).missingOwnException)
        tracker.applyBuild(
            requested: snapSecondOwn,
            plan: FilterBuildPlan(excludedDimmerPids: [31], exceptedOwnWindowIDs: [300, 305])
        )
        XCTAssertTrue(tracker.unlistedOwnWindowIDs.isEmpty)
        XCTAssertFalse(tracker.evaluate(against: snapSecondOwn).needsUpdate)

        // Dimmer turns off -> staleDimmer triggers one cleanup rebuild without holding output.
        let snapDimOff = DesktopExclusionSummary(dimmerWindowsByID: [:], ownNonDimmerWindowIDs: [300, 305])
        let dOff = tracker.evaluate(against: snapDimOff)
        XCTAssertTrue(dOff.needsUpdate)
        XCTAssertTrue(dOff.staleDimmer)
        XCTAssertFalse(dOff.mustHoldOutput)
    }

    func testSurroundingsAreMeasuredOnlyWhenEverythingExcludedIsLeftOut() {
        var tracker = FilterSyncTracker()
        XCTAssertTrue(tracker.leavesOutAll(of: DesktopExclusionSummary(frontWinID: 1)))
        let icon = DesktopExclusionSummary(frontWinID: 1, excludedWindowsByID: [201: 20], dimmerWindowsByID: [900: 90])
        XCTAssertFalse(tracker.leavesOutAll(of: icon))
        // ScreenCaptureKit did not list the app: its window is remembered, but it may be in the picture.
        tracker.applyBuild(requested: icon, plan: FilterBuildPlan(excludedDimmerPids: [90]))
        XCTAssertFalse(tracker.evaluate(against: icon).mustHoldOutput)
        XCTAssertFalse(tracker.leavesOutAll(of: icon))
        tracker.applyBuild(requested: icon, plan: FilterBuildPlan(excludedAppPids: [20], excludedDimmerPids: [90]))
        XCTAssertTrue(tracker.leavesOutAll(of: icon))
    }
}
