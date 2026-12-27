import CoreGraphics
import Foundation

/// Pure, AppKit/ScreenCaptureKit-free exclusion and filter-sync decision logic
/// for macOS screen capture (`CaptureRunner`).
///
/// Strategy (Approach A — `SCContentFilter(display:excludingApplications:exceptingWindows:)`):
/// - Excluded apps, games, and our own `--dim` helper go into `excludingApplications`
///   so any newly opened window (including layer 25 / 101 menus & popups) is excluded
///   from frame 0.
/// - Because macOS matches `SCRunningApplication` by bundle ID, our own non-dimmer windows
///   (main window, widget, cue card) go into `exceptingWindows` whenever `--dim` is active
///   so they remain visible in captured frames.
/// - Layer >= 20 windows (menu bar icons, menus, overlays) NEVER trigger `shared_display`,
///   but still enter `excludedWindowsByID` so a newly launched excluded app triggers a filter
///   update (and holds output until the filter update finishes).
/// - Any window ID omitted by `SCShareableContent` is remembered once in `unlisted*WindowIDs`
///   so capture neither rebuilds the filter every second nor stalls indefinitely.

public struct DesktopWindowEntry: Equatable {
    public let windowID: UInt32
    public let ownerPid: Int32
    public let ownerBundle: String
    public let layer: Int
    public let alpha: Double
    public let bounds: CGRect
    public let isExcludedApp: Bool
    public let isOwnDimmerPid: Bool
    public let isOwnApp: Bool

    public init(
        windowID: UInt32,
        ownerPid: Int32,
        ownerBundle: String,
        layer: Int,
        alpha: Double,
        bounds: CGRect,
        isExcludedApp: Bool,
        isOwnDimmerPid: Bool,
        isOwnApp: Bool
    ) {
        self.windowID = windowID
        self.ownerPid = ownerPid
        self.ownerBundle = ownerBundle.lowercased()
        self.layer = layer
        self.alpha = alpha
        self.bounds = bounds
        self.isExcludedApp = isExcludedApp
        self.isOwnDimmerPid = isOwnDimmerPid
        self.isOwnApp = isOwnApp
    }
}

public struct DesktopExclusionSummary: Equatable {
    public let frontWinID: UInt32
    public let frontBounds: CGRect?
    /// True ONLY when an excluded app has a visible normal/floating window (layers 0..<20)
    /// intersecting the target display. Overlay/menu/status windows (layer >= 20) NEVER set this.
    public let excludedVisibleOnDisplay: Bool
    /// PIDs of excluded apps with a normal/floating window (layers 0..<20) on the target display.
    public let visibleNormalExcludedPids: Set<Int32>
    /// Map of ALL visible excluded-app windows (all layers >= 0, including menu bar icons and
    /// layer 25 / 101 menus/popups) intersecting the target display: windowID -> ownerPid.
    public let excludedWindowsByID: [UInt32: Int32]
    /// Map of our own `--dim` overlay windows intersecting the target display: windowID -> ownerPid.
    public let dimmerWindowsByID: [UInt32: Int32]
    /// Visible non-dimmer windows of our own app intersecting the target display (for `exceptingWindows`).
    public let ownNonDimmerWindowIDs: Set<UInt32>

    public var dimmerPids: Set<Int32> { Set(dimmerWindowsByID.values) }
    public var dimmerWindowIDs: Set<UInt32> { Set(dimmerWindowsByID.keys) }
    public var allExcludedPids: Set<Int32> { Set(excludedWindowsByID.values) }
    public var allExcludedWindowIDs: Set<UInt32> { Set(excludedWindowsByID.keys) }

    public init(
        frontWinID: UInt32 = 0,
        frontBounds: CGRect? = nil,
        excludedVisibleOnDisplay: Bool = false,
        visibleNormalExcludedPids: Set<Int32> = [],
        excludedWindowsByID: [UInt32: Int32] = [:],
        dimmerWindowsByID: [UInt32: Int32] = [:],
        ownNonDimmerWindowIDs: Set<UInt32> = []
    ) {
        self.frontWinID = frontWinID
        self.frontBounds = frontBounds
        self.excludedVisibleOnDisplay = excludedVisibleOnDisplay
        self.visibleNormalExcludedPids = visibleNormalExcludedPids
        self.excludedWindowsByID = excludedWindowsByID
        self.dimmerWindowsByID = dimmerWindowsByID
        self.ownNonDimmerWindowIDs = ownNonDimmerWindowIDs
    }
}

public struct SCAppEntry: Equatable {
    public let pid: Int32
    public let bundleID: String
    public let isExcludedApp: Bool

    public init(pid: Int32, bundleID: String, isExcludedApp: Bool) {
        self.pid = pid
        self.bundleID = bundleID.lowercased()
        self.isExcludedApp = isExcludedApp
    }
}

public struct SCWindowEntry: Equatable {
    public let windowID: UInt32
    public let ownerPid: Int32
    public let ownerBundleID: String
    public let layer: Int

    public init(
        windowID: UInt32,
        ownerPid: Int32,
        ownerBundleID: String,
        layer: Int
    ) {
        self.windowID = windowID
        self.ownerPid = ownerPid
        self.ownerBundleID = ownerBundleID.lowercased()
        self.layer = layer
    }
}

public struct FilterBuildPlan: Equatable {
    /// PIDs of excluded apps/games placed in `excludingApplications`.
    public let excludedAppPids: Set<Int32>
    /// PIDs of `--dim` helpers placed in `excludingApplications`.
    public let excludedDimmerPids: Set<Int32>
    /// Window IDs of our own app placed in `exceptingWindows` while `--dim` is active.
    public let exceptedOwnWindowIDs: Set<UInt32>

    public init(
        excludedAppPids: Set<Int32> = [],
        excludedDimmerPids: Set<Int32> = [],
        exceptedOwnWindowIDs: Set<UInt32> = []
    ) {
        self.excludedAppPids = excludedAppPids
        self.excludedDimmerPids = excludedDimmerPids
        self.exceptedOwnWindowIDs = exceptedOwnWindowIDs
    }
}

public struct FilterSyncDecision: Equatable {
    public let missingExcluded: Bool
    public let missingDimmer: Bool
    public let staleDimmer: Bool
    public let missingOwnException: Bool

    public var needsUpdate: Bool {
        missingExcluded || missingDimmer || staleDimmer || missingOwnException
    }

    /// True when emitting a captured frame right now could leak an excluded window,
    /// dimmer overlay, or hide our own main window before the filter update finishes.
    public var mustHoldOutput: Bool {
        missingExcluded || missingDimmer || missingOwnException
    }

    public init(
        missingExcluded: Bool,
        missingDimmer: Bool,
        staleDimmer: Bool,
        missingOwnException: Bool
    ) {
        self.missingExcluded = missingExcluded
        self.missingDimmer = missingDimmer
        self.staleDimmer = staleDimmer
        self.missingOwnException = missingOwnException
    }
}

public enum CaptureExclusionPolicy {
    public static let defaultWindowManagerBundle = "com.apple.windowmanager"
    public static let defaultScreenSaverLayer = 1000

    /// Classify CGWindow entries against a target display.
    public static func classifyDesktopWindows(
        entries: [DesktopWindowEntry],
        frontPid: Int32,
        displayRect: CGRect,
        checkExclusions: Bool,
        windowManagerBundle: String = defaultWindowManagerBundle,
        screenSaverLayer: Int = defaultScreenSaverLayer
    ) -> DesktopExclusionSummary {
        let wmLower = windowManagerBundle.lowercased()
        var frontWinID: UInt32 = 0
        var frontBounds: CGRect?
        var frontArea: CGFloat = -1
        var excludedVisibleOnDisplay = false
        var visibleNormalExcludedPids = Set<Int32>()
        var excludedWindowsByID: [UInt32: Int32] = [:]
        var dimmerWindowsByID: [UInt32: Int32] = [:]
        var ownNonDimmerWindowIDs = Set<UInt32>()

        for entry in entries {
            // 1. Track our own `--dim` screenSaver overlays separately (never trigger shared_display).
            if entry.layer == screenSaverLayer && entry.isOwnDimmerPid {
                if entry.alpha > 0.0001,
                   entry.bounds.width >= 100,
                   entry.bounds.height >= 100,
                   entry.bounds.intersects(displayRect)
                {
                    if entry.windowID > 0 && entry.ownerPid > 0 {
                        dimmerWindowsByID[entry.windowID] = entry.ownerPid
                    }
                }
                continue
            }

            // 2. Ignore desktop elements (< 0), invisible windows, and WindowManager.
            if entry.layer < 0 { continue }
            if entry.alpha <= 0.01 { continue }
            if entry.ownerBundle == wmLower { continue }

            let intersectsDisplay = entry.bounds.intersects(displayRect)

            // 3. Excluded apps:
            //    - Layers 0..<20 (>= 20x20): trigger shared_display AND enter filter exclusion set.
            //    - Layers >= 20 (>= 1x1, e.g. menu bar icons, layer 25/101 popups & menus):
            //      NEVER trigger shared_display, DO enter filter exclusion set.
            if checkExclusions && entry.isExcludedApp && intersectsDisplay && entry.windowID > 0 && entry.ownerPid > 0 {
                if entry.layer < 20 {
                    if entry.bounds.width >= 20 && entry.bounds.height >= 20 {
                        excludedVisibleOnDisplay = true
                        visibleNormalExcludedPids.insert(entry.ownerPid)
                        excludedWindowsByID[entry.windowID] = entry.ownerPid
                    }
                } else {
                    if entry.bounds.width >= 1 && entry.bounds.height >= 1 {
                        excludedWindowsByID[entry.windowID] = entry.ownerPid
                    }
                }
            }

            // 4. Own app non-dimmer windows (for `exceptingWindows` when `--dim` is active).
            if entry.isOwnApp && !entry.isOwnDimmerPid && !entry.isExcludedApp && intersectsDisplay {
                if entry.windowID > 0 && entry.bounds.width >= 20 && entry.bounds.height >= 20 {
                    ownNonDimmerWindowIDs.insert(entry.windowID)
                }
            }

            // 5. Foreground window (largest layer-0 window >= 40x40 of frontPid, matching WindowProbe).
            if entry.layer == 0 && entry.ownerPid == frontPid && entry.bounds.width >= 40 && entry.bounds.height >= 40 {
                let area = entry.bounds.width * entry.bounds.height
                if area > frontArea {
                    frontArea = area
                    frontWinID = entry.windowID
                    frontBounds = entry.bounds
                }
            }
        }

        return DesktopExclusionSummary(
            frontWinID: frontWinID,
            frontBounds: frontBounds,
            excludedVisibleOnDisplay: excludedVisibleOnDisplay,
            visibleNormalExcludedPids: visibleNormalExcludedPids,
            excludedWindowsByID: excludedWindowsByID,
            dimmerWindowsByID: dimmerWindowsByID,
            ownNonDimmerWindowIDs: ownNonDimmerWindowIDs
        )
    }

    /// Select which SCShareableContent apps go into `excludingApplications` and which
    /// own non-dimmer windows go into `exceptingWindows`.
    public static func planFilter(
        scApps: [SCAppEntry],
        scWindows: [SCWindowEntry],
        dimmerPids: Set<Int32>,
        dimmerWindowIDs: Set<UInt32>,
        ownAppBundleID: String,
        ownAppIsExcluded: Bool
    ) -> FilterBuildPlan {
        let ownBidLower = ownAppBundleID.lowercased()
        var excludedAppPids = Set<Int32>()
        var excludedDimmerPids = Set<Int32>()
        var dimmerBundles = Set<String>()

        for app in scApps {
            if dimmerPids.contains(app.pid) {
                excludedDimmerPids.insert(app.pid)
                if !app.bundleID.isEmpty {
                    dimmerBundles.insert(app.bundleID)
                }
            } else if app.isExcludedApp {
                excludedAppPids.insert(app.pid)
            }
        }

        var exceptedOwnWindowIDs = Set<UInt32>()
        if !excludedDimmerPids.isEmpty && !ownAppIsExcluded {
            if !ownBidLower.isEmpty {
                dimmerBundles.insert(ownBidLower)
            }
            for w in scWindows {
                if dimmerWindowIDs.contains(w.windowID) || dimmerPids.contains(w.ownerPid) {
                    continue
                }
                if !w.ownerBundleID.isEmpty && dimmerBundles.contains(w.ownerBundleID) {
                    exceptedOwnWindowIDs.insert(w.windowID)
                }
            }
        }

        return FilterBuildPlan(
            excludedAppPids: excludedAppPids,
            excludedDimmerPids: excludedDimmerPids,
            exceptedOwnWindowIDs: exceptedOwnWindowIDs
        )
    }
}

/// Stateful tracker that determines when `SCContentFilter` must be rebuilt and remembers
/// CGWindow IDs that ScreenCaptureKit did not return so we never enter a 1 Hz rebuild loop
/// (while still rebuilding immediately if a NEW window ID appears).
public struct FilterSyncTracker: Equatable {
    public private(set) var filterExcludedAppPids: Set<Int32> = []
    public private(set) var filterDimmerPids: Set<Int32> = []
    public private(set) var filterExceptedOwnWindowIDs: Set<UInt32> = []

    /// CGWindow IDs observed before a filter build that ScreenCaptureKit did not list.
    /// Handled once so they do not trigger repeated rebuilds or stall readings forever;
    /// pruned once the window disappears so newly opened windows always trigger a fresh check.
    public private(set) var unlistedExcludedWindowIDs: Set<UInt32> = []
    public private(set) var unlistedDimmerWindowIDs: Set<UInt32> = []
    public private(set) var unlistedOwnWindowIDs: Set<UInt32> = []

    public init() {}

    public mutating func reset() {
        filterExcludedAppPids.removeAll()
        filterDimmerPids.removeAll()
        filterExceptedOwnWindowIDs.removeAll()
        unlistedExcludedWindowIDs.removeAll()
        unlistedDimmerWindowIDs.removeAll()
        unlistedOwnWindowIDs.removeAll()
    }

    /// Record the outcome of an `SCShareableContent` build initiated for `requested` desktop state.
    public mutating func applyBuild(requested: DesktopExclusionSummary, plan: FilterBuildPlan) {
        filterExcludedAppPids = plan.excludedAppPids
        filterDimmerPids = plan.excludedDimmerPids
        filterExceptedOwnWindowIDs = plan.exceptedOwnWindowIDs

        var nextUnlistedExcl = Set<UInt32>()
        for (wid, pid) in requested.excludedWindowsByID {
            if !plan.excludedAppPids.contains(pid) {
                nextUnlistedExcl.insert(wid)
            }
        }
        unlistedExcludedWindowIDs = nextUnlistedExcl

        var nextUnlistedDim = Set<UInt32>()
        for (wid, pid) in requested.dimmerWindowsByID {
            if !plan.excludedDimmerPids.contains(pid) {
                nextUnlistedDim.insert(wid)
            }
        }
        unlistedDimmerWindowIDs = nextUnlistedDim

        var nextUnlistedOwn = Set<UInt32>()
        if !plan.excludedDimmerPids.isEmpty {
            for wid in requested.ownNonDimmerWindowIDs {
                if !plan.exceptedOwnWindowIDs.contains(wid) {
                    nextUnlistedOwn.insert(wid)
                }
            }
        }
        unlistedOwnWindowIDs = nextUnlistedOwn
    }

    /// Fast single-window coverage check used by the 250ms poll loop.
    public func isExcludedWindowCovered(windowID: UInt32, ownerPid: Int32) -> Bool {
        filterExcludedAppPids.contains(ownerPid) || unlistedExcludedWindowIDs.contains(windowID)
    }

    /// Fast single-dimmer coverage check used by the 250ms poll loop.
    public func isDimmerWindowCovered(windowID: UInt32, ownerPid: Int32) -> Bool {
        filterDimmerPids.contains(ownerPid) || unlistedDimmerWindowIDs.contains(windowID)
    }

    /// Whether the screen beside the front window may be measured: every window of an excluded app and every dimming
    /// overlay on it is really left out of the picture, not merely remembered as unknown to ScreenCaptureKit.
    public func leavesOutAll(of summary: DesktopExclusionSummary) -> Bool {
        summary.allExcludedPids.isSubset(of: filterExcludedAppPids) && summary.dimmerPids.isSubset(of: filterDimmerPids)
    }

    /// Check whether the current desktop state requires updating the active `SCContentFilter`.
    public func evaluate(against summary: DesktopExclusionSummary) -> FilterSyncDecision {
        var missingExcluded = false
        for (wid, pid) in summary.excludedWindowsByID {
            if !isExcludedWindowCovered(windowID: wid, ownerPid: pid) {
                missingExcluded = true
                break
            }
        }

        var missingDimmer = false
        for (wid, pid) in summary.dimmerWindowsByID {
            if !isDimmerWindowCovered(windowID: wid, ownerPid: pid) {
                missingDimmer = true
                break
            }
        }

        let staleDimmer = summary.dimmerPids.isEmpty && !filterDimmerPids.isEmpty

        var missingOwnException = false
        if !summary.dimmerPids.isEmpty && !filterDimmerPids.isEmpty {
            for wid in summary.ownNonDimmerWindowIDs {
                if !filterExceptedOwnWindowIDs.contains(wid) && !unlistedOwnWindowIDs.contains(wid) {
                    missingOwnException = true
                    break
                }
            }
        }

        return FilterSyncDecision(
            missingExcluded: missingExcluded,
            missingDimmer: missingDimmer,
            staleDimmer: staleDimmer,
            missingOwnException: missingOwnException
        )
    }
}
