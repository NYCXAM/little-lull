import Darwin
import Foundation

/// Exact CPU port of `native/features.h`.
/// Analyzes 96 sparse patches (12x8 grid of 128x96 pixels) plus the center 64x64 crosshair crop
/// directly in memory. Retains only previous patch summaries and center 64x64 luminance — never
/// stores images, writes files, or logs pixels.
struct FeatureRegion {
    var x: UInt32 = 0
    var y: UInt32 = 0
    var w: UInt32 = 0
    var h: UInt32 = 0
    var rotation: UInt32 = 1
    var hdr: UInt32 = 0
    var dim: UInt32 = 0
    var pad: UInt32 = 0

    func same(as other: FeatureRegion) -> Bool {
        x == other.x && y == other.y && w == other.w && h == other.h
            && rotation == other.rotation && hdr == other.hdr
    }

    var light: Float {
        dim != 0 ? Float(min(dim, 1000)) / 1000.0 : 1.0
    }
}

enum FeatureError: Error {
    case hdrUnsupported
    case invalidSurface
    case displayChanged
    case fixtureSize
    case fixtureRegion
    case fixtureShort

    var code: String {
        switch self {
        case .hdrUnsupported: return "hdr_unsupported"
        case .invalidSurface: return "invalid_surface"
        case .displayChanged: return "display_changed"
        case .fixtureSize: return "fixture_size"
        case .fixtureRegion: return "fixture_region"
        case .fixtureShort: return "fixture_short"
        }
    }
}

final class FeatureAnalyzer {
    static let patchCols = 12
    static let patchRows = 8
    static let patchCount = 96 // 12 * 8
    static let patchW = 128
    static let patchH = 96
    static let centerSize = 64

    // Precomputed 8-bit channel lookup tables for the SDR unrotated fast path (eliminates per-pixel float divides).
    private static let rLumLUT: UnsafePointer<Float> = {
        let p = UnsafeMutablePointer<Float>.allocate(capacity: 256)
        for i in 0..<256 { p[i] = (Float(i) / 255.0) * 0.2126 }
        return UnsafePointer(p)
    }()
    private static let gLumLUT: UnsafePointer<Float> = {
        let p = UnsafeMutablePointer<Float>.allocate(capacity: 256)
        for i in 0..<256 { p[i] = (Float(i) / 255.0) * 0.7152 }
        return UnsafePointer(p)
    }()
    private static let bLumLUT: UnsafePointer<Float> = {
        let p = UnsafeMutablePointer<Float>.allocate(capacity: 256)
        for i in 0..<256 { p[i] = (Float(i) / 255.0) * 0.0722 }
        return UnsafePointer(p)
    }()
    private static let invByteLUT: UnsafePointer<Float> = {
        let p = UnsafeMutablePointer<Float>.allocate(capacity: 256)
        p[0] = 0.0
        for i in 1..<256 { p[i] = 1.0 / Float(i) }
        return UnsafePointer(p)
    }()

    private struct RowStats {
        var sum: Float
        var brightRow: Float
        var satRow: Float
        var tintRow: Float
        var low: Float
        var high: Float
        var balance: Float
        var wide: Float
        var edges: Int32
        var thin: Int32
        var weak: Int32
    }

    @inline(__always)
    private static func scanRowFast(
        rowPtr: UnsafePointer<UInt8>,
        rLum: UnsafePointer<Float>,
        gLum: UnsafePointer<Float>,
        bLum: UnsafePointer<Float>,
        invByte: UnsafePointer<Float>,
        inv255: Float
    ) -> RowStats {
        var p = rowPtr
        let b0 = Int(p[0])
        let g0 = Int(p[1])
        let r0 = Int(p[2])
        p = p.advanced(by: 4)
        let v0 = rLum[r0] + gLum[g0] + bLum[b0]
        let pk0 = r0 > g0 ? (r0 > b0 ? r0 : b0) : (g0 > b0 ? g0 : b0)
        let mn0 = r0 < g0 ? (r0 < b0 ? r0 : b0) : (g0 < b0 ? g0 : b0)

        var s0: Float = v0
        var s1: Float = 0
        var s2: Float = 0
        var s3: Float = 0
        var brightCount: Int32 = v0 >= 0.8 ? 1 : 0
        var satRow: Float = Float(pk0 &- mn0) * invByte[pk0]
        var tintInt: Int32 = Int32(r0 &- b0)
        var low: Float = v0
        var high: Float = v0
        var prev: Float = v0
        var edges: Int32 = 0
        var thin: Int32 = 0
        var lastEdge: Int32 = -10
        var sign: Int32 = 0
        var weak: Int32 = 0

        var i = 1
        while i < 128 {
            let bU = Int(p[0])
            let gU = Int(p[1])
            let rU = Int(p[2])
            p = p.advanced(by: 4)
            let v = rLum[rU] + gLum[gU] + bLum[bU]
            let pk = rU > gU ? (rU > bU ? rU : bU) : (gU > bU ? gU : bU)
            let mn = rU < gU ? (rU < bU ? rU : bU) : (gU < bU ? gU : bU)
            if i < 64 {
                if i < 32 { s0 += v } else { s1 += v }
            } else {
                if i < 96 { s2 += v } else { s3 += v }
            }
            if v >= 0.8 { brightCount &+= 1 }
            satRow += Float(pk &- mn) * invByte[pk]
            tintInt &+= Int32(rU &- bU)
            if v < low { low = v }
            if v > high { high = v }
            let diff = v - prev
            let adiff = diff < 0 ? -diff : diff
            if adiff > 0.045 {
                if adiff > 0.16 {
                    let dir: Int32 = diff > 0 ? 1 : -1
                    if dir != sign && Int32(i) &- lastEdge <= 4 {
                        thin &+= 1
                    }
                    lastEdge = Int32(i)
                    sign = dir
                    edges &+= 1
                } else {
                    weak &+= 1
                }
            }
            prev = v
            i &+= 1
        }

        return RowStats(
            sum: (s0 + s1) + (s2 + s3),
            brightRow: Float(brightCount),
            satRow: satRow,
            tintRow: Float(tintInt) * inv255,
            low: low,
            high: high,
            balance: (s0 - s1) + (s2 - s3),
            wide: (s0 + s1) - (s2 + s3),
            edges: edges,
            thin: thin,
            weak: weak
        )
    }

    private static let machTimebase: mach_timebase_info_data_t = {
        var info = mach_timebase_info_data_t()
        mach_timebase_info(&info)
        return info
    }()

    static func machTicksToMs(_ ticks: UInt64) -> Double {
        guard machTimebase.denom > 0 else { return 0.0 }
        let numer = UInt64(machTimebase.numer)
        let denom = UInt64(machTimebase.denom)
        let ns = (ticks / denom) * numer + ((ticks % denom) * numer) / denom
        return Double(ns) / 1_000_000.0
    }

    private var previous = FeatureRegion()
    private var prior = [Float](repeating: 0, count: patchCount)
    private var priorX = [Float](repeating: 0, count: patchCount)
    private var priorY = [Float](repeating: 0, count: patchCount)
    private var priorWide = [Float](repeating: 0, count: patchCount)
    private var priorTall = [Float](repeating: 0, count: patchCount)
    private var runs = [UInt8](repeating: 0, count: patchCount)

    private var centre = [Float](repeating: 0, count: centerSize * centerSize)
    private var pinned = [UInt8](repeating: 0, count: centerSize * centerSize)
    private var haveCentre = false

    private var signature: UInt64 = 0
    private var lastWidth: UInt32 = 0
    private var lastHeight: UInt32 = 0
    private(set) var have = false

    func reset() {
        have = false
        haveCentre = false
        for i in 0..<runs.count { runs[i] = 0 }
        for i in 0..<pinned.count { pinned[i] = 0 }
    }

    /// Analyze a 32BGRA buffer in memory. Returns the formatted feature line (without trailing newline)
    /// and pure CPU compute duration in milliseconds.
    /// `surroundings`: whether the screen beside the window may be measured too. Without it the last three numbers say
    /// that nobody measured (-1 1 -1).
    func analyze(
        base: UnsafePointer<UInt8>,
        width: Int,
        height: Int,
        bytesPerRow: Int,
        region: FeatureRegion,
        surroundings: Bool = true
    ) throws -> (line: String, computeMs: Double) {
        let startMach = mach_absolute_time()
        if region.hdr != 0 {
            throw FeatureError.hdrUnsupported
        }
        if width < 128 || height < 128 {
            throw FeatureError.invalidSurface
        }

        var area = region
        let portrait = area.rotation == 2 || area.rotation == 4
        let effW = UInt32(portrait ? height : width)
        let effH = UInt32(portrait ? width : height)
        if area.w == 0 {
            area.w = effW
            area.h = effH
        }
        if area.w < 128 || area.h < 96 || area.x + area.w > effW || area.y + area.h > effH {
            throw FeatureError.displayChanged
        }
        if !area.same(as: previous) || UInt32(width) != lastWidth || UInt32(height) != lastHeight {
            have = false
        }
        let shaded = area.dim != previous.dim
        previous = area
        lastWidth = UInt32(width)
        lastHeight = UInt32(height)

        let nPatches = Self.patchCount
        let rows = Self.patchH
        let cols = Self.patchW
        let inv255: Float = 1.0 / 255.0
        let inv128: Float = 1.0 / 128.0
        let invRows: Float = 1.0 / Float(rows)
        let dimVal = area.dim
        let dimScale: Float = dimVal != 0 ? (1000.0 / Float(dimVal)) : 1.0
        let rot = area.rotation
        let fastPath = (rot == 1 && dimVal == 0)

        var means = [Float](repeating: 0, count: nPatches)
        var balanceX = [Float](repeating: 0, count: nPatches)
        var balanceY = [Float](repeating: 0, count: nPatches)
        var wideArr = [Float](repeating: 0, count: nPatches)
        var tallArr = [Float](repeating: 0, count: nPatches)
        var sats = [Float](repeating: 0, count: nPatches)
        var spans = [Float](repeating: 0, count: nPatches)
        var moved = [Float](repeating: 0, count: nPatches)
        var textual = [UInt8](repeating: 0, count: nPatches)
        var sizes: [Int] = []
        sizes.reserveCapacity(256)
        var single = [Int](repeating: 0, count: nPatches)
        var pale = [Int](repeating: 0, count: nPatches)
        var columnHits = [Int](repeating: 0, count: Self.patchCols)

        var currentSig: UInt64 = 1469598103934665603
        var patches = 0
        var changed = 0
        var inkRows = 0
        var faint: Double = 0
        var brightTotal: Double = 0
        var satTotal: Double = 0
        var tintTotal: Double = 0
        var contrastTotal: Double = 0

        var edge = [Float](repeating: 0, count: rows)
        var bands: [(Int, Int)] = []
        bands.reserveCapacity(16)

        @inline(__always)
        func hashFloat(_ f: Float) {
            currentSig = (currentSig ^ UInt64(f.bitPattern)) &* 1099511628211
        }

        let areaX = Int(area.x)
        let areaY = Int(area.y)
        let spanW = Int(area.w) - cols
        let spanH = Int(area.h) - rows

        let rLum = Self.rLumLUT
        let gLum = Self.gLumLUT
        let bLum = Self.bLumLUT
        let invByte = Self.invByteLUT

        for x in 0..<nPatches {
            let px = x % Self.patchCols
            let py = x / Self.patchCols
            let originX = areaX + ((2 * px + 1) * spanW) / 24
            let originY = areaY + ((2 * py + 1) * spanH) / 16

            bands.removeAll(keepingCapacity: true)
            var from = -1
            var lastBand = -1
            var quiet = 0
            var blank = 0
            var gaps = 0
            var paleRows = 0
            var paleBands = 0
            var inkCount = 0
            var ink: Float = 0

            var patchMean: Float = 0
            var patchBalX: Float = 0
            var patchBalY: Float = 0
            var patchWide: Float = 0
            var patchTall: Float = 0
            var patchSat: Float = 0
            var patchSpan: Float = 0

            for y in 0..<rows {
                var sum: Float = 0
                var brightRow: Float = 0
                var satRow: Float = 0
                var tintRow: Float = 0
                var low: Float = 1.0
                var high: Float = 0.0
                var prev: Float = 0.0
                var balance: Float = 0.0
                var wide: Float = 0.0
                var edges: Int32 = 0
                var thin: Int32 = 0
                var lastEdge: Int32 = -10
                var sign: Int32 = 0
                var weak: Int32 = 0

                if fastPath {
                    let rowPtr = base.advanced(by: (originY + y) * bytesPerRow + originX * 4)
                    let st = Self.scanRowFast(
                        rowPtr: rowPtr, rLum: rLum, gLum: gLum, bLum: bLum, invByte: invByte, inv255: inv255
                    )
                    sum = st.sum
                    brightRow = st.brightRow
                    satRow = st.satRow
                    tintRow = st.tintRow
                    low = st.low
                    high = st.high
                    balance = st.balance
                    wide = st.wide
                    edges = st.edges
                    thin = st.thin
                    weak = st.weak
                } else {
                    for i in 0..<cols {
                        let cx = originX + i
                        let cy = originY + y
                        let sx: Int
                        let sy: Int
                        switch rot {
                        case 2:
                            sx = cy
                            sy = height - 1 - cx
                        case 3:
                            sx = width - 1 - cx
                            sy = height - 1 - cy
                        case 4:
                            sx = width - 1 - cy
                            sy = cx
                        default:
                            sx = cx
                            sy = cy
                        }
                        let off = sy * bytesPerRow + sx * 4
                        var b = Float(base[off]) * inv255
                        var g = Float(base[off + 1]) * inv255
                        var r = Float(base[off + 2]) * inv255
                        if dimVal != 0 {
                            r = min(1.0, max(0.0, r * dimScale))
                            g = min(1.0, max(0.0, g * dimScale))
                            b = min(1.0, max(0.0, b * dimScale))
                        }
                        let v = r * 0.2126 + g * 0.7152 + b * 0.0722
                        let peak = max(r, max(g, b))
                        let mn = min(r, min(g, b))
                        sum += v
                        if v >= 0.8 { brightRow += 1.0 }
                        if ((i >> 5) & 1) == 0 { balance += v } else { balance -= v }
                        if i < 64 { wide += v } else { wide -= v }
                        satRow += (peak - mn) / max(0.001, peak)
                        tintRow += r - b
                        if v < low { low = v }
                        if v > high { high = v }
                        let diff = v - prev
                        if i > 0 {
                            let adiff = abs(diff)
                            if adiff > 0.16 {
                                let dir: Int32 = diff > 0 ? 1 : -1
                                if dir != sign && Int32(i) - lastEdge <= 4 {
                                    thin &+= 1
                                }
                                lastEdge = Int32(i)
                                sign = dir
                                edges &+= 1
                            } else if adiff > 0.045 {
                                weak &+= 1
                            }
                        }
                        prev = v
                    }
                }

                // Match the 12 floats stored by the compute shader in features.h.
                let o0 = sum * inv128
                let o1 = brightRow * inv128
                let o2 = satRow * inv128
                let o3 = tintRow * inv128
                let o4 = Float(edges)
                let o5 = Float(thin)
                let o6 = high - low
                let o7 = balance * inv128
                let o8 = wide * inv128
                let o9 = Float(weak)

                hashFloat(o0); hashFloat(o1); hashFloat(o2); hashFloat(o3)
                hashFloat(o4); hashFloat(o5); hashFloat(o6); hashFloat(o7)
                hashFloat(o8); hashFloat(o9); hashFloat(0.0); hashFloat(0.0)

                patchMean += o0 * invRows
                brightTotal += Double(o1)
                satTotal += Double(o2)
                tintTotal += Double(o3)
                patchSat += o2 * invRows
                patchBalY += o0 * (((y / 24) % 2 == 0) ? 1.0 : -1.0) * invRows
                patchTall += o0 * (y < 48 ? 1.0 : -1.0) * invRows
                patchWide += o8 * invRows
                contrastTotal += Double(o6)
                patchSpan += o6 * invRows
                edge[y] = o4

                if o4 + o9 >= 9.0 && o6 > 0.055 && o6 <= 0.28 {
                    paleRows += 1
                } else {
                    if paleRows >= 4 && paleRows <= 30 { paleBands += 1 }
                    paleRows = 0
                }
                patchBalX += o7 * invRows
                if o4 < 3.0 { quiet += 1 }
                blank = (o4 < 3.0 && o6 < 0.16) ? (blank + 1) : 0
                if blank == 3 { gaps += 1 }

                if o4 >= 7.0 && o4 <= 85.0 && o5 >= 3.0 && o6 > 0.28 {
                    if from < 0 { from = y }
                    lastBand = y
                    ink += o6
                    inkCount += 1
                } else if from >= 0 && y - lastBand >= 3 {
                    let hBand = lastBand - from + 1
                    if from > 0 && hBand >= 5 && hBand <= 42 {
                        bands.append((from, lastBand))
                    }
                    from = -1
                }
            }

            means[x] = patchMean
            balanceX[x] = patchBalX
            balanceY[x] = patchBalY
            wideArr[x] = patchWide
            tallArr[x] = patchTall
            sats[x] = patchSat
            spans[x] = patchSpan

            var sortedEdge = edge
            sortedEdge.sort()
            let baseEdge = sortedEdge[rows / 5] + 0.5
            func lineHeight(_ band: (Int, Int)) -> Int {
                var top = band.0
                var bottom = band.1
                let reach = (bottom - top + 1) * 7 / 10
                while top > 0 && band.0 - top < reach && edge[top - 1] > baseEdge {
                    top -= 1
                }
                while bottom < rows - 1 && bottom - band.1 < reach && edge[bottom + 1] > baseEdge {
                    bottom += 1
                }
                return min(42, bottom - top + 1)
            }

            if quiet >= 12 && gaps >= 1 && bands.count >= 2 {
                patches += 1
                textual[x] = 1
                columnHits[x % Self.patchCols] += 1
                for b in bands {
                    inkRows += b.1 - b.0 + 1
                    sizes.append(lineHeight(b))
                }
                if ink < 0.42 * Float(inkCount) {
                    faint += 0.5
                }
            } else if quiet >= 18 && gaps >= 2 && bands.count == 1 && (bands[0].1 - bands[0].0) >= 7 {
                single[x] = bands[0].1 - bands[0].0 + 1
                pale[x] = lineHeight(bands[0])
                columnHits[x % Self.patchCols] += 1
            } else if bands.isEmpty && paleBands >= 2 {
                faint += 1.0
            }

            let luminance = abs(means[x] - prior[x])
            let redistribution = max(
                abs(balanceX[x] - priorX[x]) + abs(balanceY[x] - priorY[x]),
                abs(wideArr[x] - priorWide[x]) + abs(tallArr[x] - priorTall[x])
            )
            if luminance > 0.055 || redistribution > 0.045 {
                changed += 1
            }
            moved[x] = have ? min(1.0, (luminance + redistribution) * 4.0) : 0.0
            runs[x] = (have && (luminance > 0.02 || redistribution > 0.02))
                ? UInt8(min(3, Int(runs[x]) + 1))
                : 0
        }

        for x in 0..<nPatches where single[x] != 0 && columnHits[x % Self.patchCols] >= 3 {
            patches += 1
            textual[x] = 1
            inkRows += single[x]
            sizes.append(pale[x])
        }

        let aim = crosshair(base: base, bytesPerRow: bytesPerRow, area: area)
        let around = surroundings
            ? surroundingLight(
                base: base, width: width, height: height, bytesPerRow: bytesPerRow, area: area,
                screenW: Int(effW), screenH: Int(effH), means: means
            )
            : (rest: -1.0, share: 1.0, whole: -1.0)

        prior = means
        priorX = balanceX
        priorY = balanceY
        priorWide = wideArr
        priorTall = tallArr

        let unsorted = means
        var sortedMeans = means
        sortedMeans.sort()
        sizes.sort()

        let computeMs = Self.machTicksToMs(mach_absolute_time() &- startMach)
        let nTotal = Double(nPatches * rows)

        if sortedMeans[nPatches - 1] < 0.001 {
            have = false
            return ("black", computeMs)
        }

        var cluster = 0
        for cy in 0..<6 {
            for cx in 0..<10 {
                var cnt = 0
                for j in 0..<3 {
                    for i in 0..<3 {
                        if runs[(cy + j) * 12 + cx + i] >= 3 {
                            cnt += 1
                        }
                    }
                }
                if cnt > cluster { cluster = cnt }
            }
        }

        var mid: Double = 0
        var rim: Double = 0
        for x in 0..<nPatches {
            let inside = (x % 12 >= 4 && x % 12 < 8 && x / 12 >= 2 && x / 12 < 6)
            if inside {
                mid += Double(moved[x]) / 16.0
            } else {
                rim += Double(moved[x]) / 80.0
            }
        }

        let medianSize = sizes.count >= 6 ? sizes[sizes.count / 2] : -1
        let changeRatio = have ? Double(changed) / Double(nPatches) : -1.0
        let unchangedFlag = (have && (currentSig == signature || (shaded && changed == 0))) ? 1 : 0

        let posix = Locale(identifier: "en_US_POSIX")
        var out = String(
            format: "%.4f %.4f %.4f %.4f %.4f %.4f %.4f %.4f %d %.4f %.4f %.3f %d %d %.4f %d %.4f %.4f",
            locale: posix,
            Double(sortedMeans[9]),
            Double(sortedMeans[48]),
            Double(sortedMeans[86]),
            brightTotal / nTotal,
            satTotal / nTotal,
            tintTotal / nTotal,
            contrastTotal / nTotal,
            Double(patches) / Double(nPatches),
            medianSize,
            changeRatio,
            Double(inkRows) / nTotal,
            computeMs,
            cluster,
            unchangedFlag,
            faint / Double(nPatches),
            aim,
            mid,
            rim
        )

        func appendShares(_ values: [Double], column: Bool) {
            var part = [Double](repeating: 0, count: 4)
            for x in 0..<nPatches {
                part[column ? (x % 12) / 3 : x / 24] += values[x] / 24.0
            }
            for s in part {
                out += String(format: " %.3f", locale: posix, s)
            }
        }
        func appendSpread(_ values: [Double]) {
            var sum = 0.0
            var sq = 0.0
            for a in values {
                sum += a
                sq += a * a
            }
            let mean = sum / Double(nPatches)
            out += String(format: " %.3f", locale: posix, sqrt(max(0.0, sq / Double(nPatches) - mean * mean)))
        }

        let textualD = textual.map { Double($0) }
        let unsortedD = unsorted.map { Double($0) }
        let satsD = sats.map { Double($0) }
        let spansD = spans.map { Double($0) }

        appendShares(textualD, column: true)
        appendShares(textualD, column: false)
        appendShares(unsortedD, column: true)
        appendShares(satsD, column: true)
        appendShares(satsD, column: false)
        appendShares(spansD, column: true)
        appendSpread(textualD)
        appendSpread(unsortedD)
        appendSpread(satsD)
        appendSpread(spansD)
        out += String(format: " %.4f %.4f %.4f", locale: posix, around.rest, around.share, around.whole)

        signature = currentSig
        have = true
        return (out, computeMs)
    }

    /// Mean light of the screen beside the window (-1 when the window fills it), the share of the screen the window
    /// covers, and the mean light of all of it, on the same 12x8 grid of patches as in `native/features.h`.
    private func surroundingLight(
        base: UnsafePointer<UInt8>, width: Int, height: Int, bytesPerRow: Int, area: FeatureRegion,
        screenW: Int, screenH: Int, means: [Float]
    ) -> (rest: Double, share: Double, whole: Double) {
        let n = Double(Self.patchCount)
        let share = Double(area.w) * Double(area.h) / (Double(screenW) * Double(screenH))
        if share >= 0.97 {
            return (-1, share, means.reduce(0.0) { $0 + Double($1) } / n)
        }
        var whole = 0.0
        var sum = 0.0
        var count = 0
        for i in 0..<Self.patchCount {
            let x = ((2 * (i % Self.patchCols) + 1) * (screenW - Self.patchW)) / 24
            let y = ((2 * (i / Self.patchCols) + 1) * (screenH - Self.patchH)) / 16
            let patch = patchLight(base: base, width: width, height: height, bytesPerRow: bytesPerRow, area: area, x: x, y: y)
            whole += patch / n
            let cx = x + Self.patchW / 2
            let cy = y + Self.patchH / 2
            if cx >= Int(area.x), cx < Int(area.x + area.w), cy >= Int(area.y), cy < Int(area.y + area.h) { continue }
            sum += patch
            count += 1
        }
        return (count > 0 ? sum / Double(count) : -1, share, whole)
    }

    private func patchLight(
        base: UnsafePointer<UInt8>, width: Int, height: Int, bytesPerRow: Int, area: FeatureRegion, x: Int, y: Int
    ) -> Double {
        let pixels = Double(Self.patchW * Self.patchH) * 255
        if area.rotation == 1 && area.dim == 0 {
            var b: UInt32 = 0
            var g: UInt32 = 0
            var r: UInt32 = 0
            for row in 0..<Self.patchH {
                var p = base.advanced(by: (y + row) * bytesPerRow + x * 4)
                var i = 0
                while i < Self.patchW {
                    b &+= UInt32(p[0]) &+ UInt32(p[4]) &+ UInt32(p[8]) &+ UInt32(p[12])
                    g &+= UInt32(p[1]) &+ UInt32(p[5]) &+ UInt32(p[9]) &+ UInt32(p[13])
                    r &+= UInt32(p[2]) &+ UInt32(p[6]) &+ UInt32(p[10]) &+ UInt32(p[14])
                    p = p.advanced(by: 16)
                    i &+= 4
                }
            }
            return (Double(r) * 0.2126 + Double(g) * 0.7152 + Double(b) * 0.0722) / pixels
        }
        let scale: Double = area.dim != 0 ? 1000 / Double(area.dim) : 1
        var light = 0.0
        for row in 0..<Self.patchH {
            for col in 0..<Self.patchW {
                let (cx, cy) = (x + col, y + row)
                let (sx, sy): (Int, Int)
                switch area.rotation {
                case 2: (sx, sy) = (cy, height - 1 - cx)
                case 3: (sx, sy) = (width - 1 - cx, height - 1 - cy)
                case 4: (sx, sy) = (width - 1 - cy, cx)
                default: (sx, sy) = (cx, cy)
                }
                let p = base.advanced(by: sy * bytesPerRow + sx * 4)
                let b = min(255, Double(p[0]) * scale)
                let g = min(255, Double(p[1]) * scale)
                let r = min(255, Double(p[2]) * scale)
                light += r * 0.2126 + g * 0.7152 + b * 0.0722
            }
        }
        return light / pixels
    }

    private func crosshair(base: UnsafePointer<UInt8>, bytesPerRow: Int, area: FeatureRegion) -> Int {
        if area.rotation > 1 {
            haveCentre = false
            return -1
        }
        let C = Self.centerSize
        let left = Int(area.x) + Int(area.w) / 2 - C / 2
        let top = Int(area.y) + Int(area.h) / 2 - C / 2
        let light = area.light
        let inv255Light: Float = 1.0 / (255.0 * light)

        var now = [Float](repeating: 0, count: C * C)
        for y in 0..<C {
            let rowPtr = base.advanced(by: (top + y) * bytesPerRow + left * 4)
            let rowOff = y * C
            for x in 0..<C {
                let p = x &* 4
                now[rowOff + x] = (0.0722 * Float(rowPtr[p]) + 0.7152 * Float(rowPtr[p &+ 1]) + 0.2126 * Float(rowPtr[p &+ 2])) * inv255Light
            }
        }

        let compare = haveCentre && have
        let before = centre
        centre = now
        haveCentre = true
        if !compare {
            for i in 0..<pinned.count { pinned[i] = 0 }
            return 0
        }

        @inline(__always)
        func away(_ x: Int, _ y: Int) -> Double {
            hypot(Double(x) - Double(C) / 2.0 + 0.5, Double(y) - Double(C) / 2.0 + 0.5)
        }

        var ring = 0
        var moving = 0
        for y in 0..<C {
            let rowOff = y * C
            for x in 0..<C where away(x, y) > 22.0 {
                ring += 1
                if abs(now[rowOff + x] - before[rowOff + x]) > 0.035 {
                    moving += 1
                }
            }
        }
        if moving * 100 >= ring * 45 {
            for i in 0..<(C * C) {
                pinned[i] = abs(now[i] - before[i]) < 0.03 ? UInt8(min(9, Int(pinned[i]) + 1)) : 0
            }
        }

        var mark = 0
        var mirrored = 0
        var stray = 0
        for y in 0..<C {
            let rowOff = y * C
            for x in 0..<C where pinned[rowOff + x] >= 4 {
                if away(x, y) > 18.0 {
                    stray += 1
                    continue
                }
                mark += 1
                var twin = false
                for j in -1...1 {
                    let ty = min(C - 1, max(0, C - 1 - y + j))
                    let tyOff = ty * C
                    for i in -1...1 {
                        let tx = min(C - 1, max(0, C - 1 - x + i))
                        if pinned[tyOff + tx] >= 4 {
                            twin = true
                            break
                        }
                    }
                    if twin { break }
                }
                if twin { mirrored += 1 }
            }
        }
        return (mark >= 4 && mark <= 420 && mirrored * 10 >= mark * 7 && stray <= mark / 2) ? mark : 0
    }
}

/// Synthetic fixture runner: reads 10xUInt32 header + 32BGRA pixels from stdin.
/// Never requests permissions or opens any screen capture session.
enum FixturesRunner {
    private static func readExact(_ dst: UnsafeMutableRawPointer, count: Int) -> Int {
        var got = 0
        while got < count {
            let n = Darwin.read(STDIN_FILENO, dst.advanced(by: got), count - got)
            if n == 0 { return got }
            if n < 0 {
                if errno == EINTR { continue }
                return -1
            }
            got += n
        }
        return got
    }

    static func run() -> Int32 {
        let analyzer = FeatureAnalyzer()
        var header = [UInt32](repeating: 0, count: 10)
        var pixels: [UInt8] = []

        do {
            while true {
                let got = header.withUnsafeMutableBytes { buf -> Int in
                    readExact(buf.baseAddress!, count: 40)
                }
                if got == 0 {
                    break
                }
                if got < 8 {
                    throw FeatureError.fixtureSize
                }
                let w = Int(UInt32(littleEndian: header[0]))
                let h = Int(UInt32(littleEndian: header[1]))
                if w <= 0 || h <= 0 || w > 4096 || h > 2160 {
                    throw FeatureError.fixtureSize
                }
                if got != 40 {
                    throw FeatureError.fixtureRegion
                }
                let region = FeatureRegion(
                    x: UInt32(littleEndian: header[2]),
                    y: UInt32(littleEndian: header[3]),
                    w: UInt32(littleEndian: header[4]),
                    h: UInt32(littleEndian: header[5]),
                    rotation: UInt32(littleEndian: header[6]),
                    hdr: UInt32(littleEndian: header[7]),
                    dim: UInt32(littleEndian: header[8]),
                    pad: UInt32(littleEndian: header[9])
                )
                if region.hdr != 0 {
                    throw FeatureError.hdrUnsupported
                }
                let byteCount = w * h * 4
                if pixels.count != byteCount {
                    pixels = [UInt8](repeating: 0, count: byteCount)
                }
                let pgot = pixels.withUnsafeMutableBytes { buf -> Int in
                    readExact(buf.baseAddress!, count: byteCount)
                }
                if pgot != byteCount {
                    throw FeatureError.fixtureShort
                }

                let (line, _) = try pixels.withUnsafeBufferPointer { buf in
                    try analyzer.analyze(base: buf.baseAddress!, width: w, height: h, bytesPerRow: w * 4, region: region)
                }
                var text = line
                text.append("\n")
                let ok = text.withCString { ptr -> Bool in
                    let len = strlen(ptr)
                    return fwrite(ptr, 1, len, stdout) == len && fflush(stdout) == 0
                }
                if !ok { return 0 }
            }
            return 0
        } catch let e as FeatureError {
            fputs("blocked: \(e.code)\n", stderr)
            fflush(stderr)
            return 2
        } catch {
            fputs("blocked: \(error.localizedDescription)\n", stderr)
            fflush(stderr)
            return 2
        }
    }
}
