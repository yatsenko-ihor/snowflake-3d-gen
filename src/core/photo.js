// The method 'photo': snow crystals traced from photographs. A crystal is kept
// as one 30° wedge (see photo-data.js); turns and mirrors make the whole of it.
// The result is in screen coordinates: y grows downwards, an arm points up.
import { crystals, sets } from './photo-data.js'

export const photoSets = sets
export const photoCrystals = Object.values(sets).flat()
// the sheet a crystal belongs to; an unknown name counts as the first crystal
export const photoSetOf = (crystal) =>
    Object.keys(sets).find((name) => sets[name].includes(crystal)) ?? Object.keys(sets)[0]
export const PHOTO_OUTLINES = ['sharp', 'fourier']
export const MAX_TERMS = 40
export const PHOTO_RANGES = { photoTerms: [3, MAX_TERMS], photoDetail: [10, 100] }
const MAX_RAYS = 24

// the harmonic number `i` of the series is rays * K[i] + 1
const K = [0]
for (let k = 1; K.length < MAX_TERMS; k++) K.push(-k, k)

// For a print in one piece. All in millimetres.
const MIN_LINE = 2 // shorter ridges are left out
const CLEARANCE = 1 // free space between two parallel lines
const MIN_JOINT = 0.6 // how much two lines must overlap to count as joined
const MAX_BRIDGES = 60

const sub = ([ax, ay], [bx, by]) => [ax - bx, ay - by]
const lengthOf = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1])

// the point of the segment a-b that is nearest to p
function nearest(p, [a, b]) {
    const [dx, dy] = sub(b, a)
    const square = dx * dx + dy * dy
    const t = square ? Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / square)) : 0
    return [a[0] + dx * t, a[1] + dy * t]
}

const pointDistance = (p, segment) => {
    const [x, y] = nearest(p, segment)
    return Math.hypot(p[0] - x, p[1] - y)
}

const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

const crosses = ([a, b], [c, d]) =>
    side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0

// the distance between two segments
function distance(s, u) {
    if (crosses(s, u)) return 0
    return Math.min(pointDistance(s[0], u), pointDistance(s[1], u), pointDistance(u[0], s), pointDistance(u[1], s))
}

// even-odd: inside the first ring and outside the holes
function inside([x, y], rings) {
    let odd = false
    for (const ring of rings)
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [ax, ay] = ring[i]
            const [bx, by] = ring[j]
            if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) odd = !odd
        }
    return odd
}

// the parts of a segment that lie inside the crystal: `cutters` are the segments of
// its outline, `rings` the polygons that tell inside from outside
function clip([a, b], cutters, rings) {
    const cuts = [0, 1]
    const [dx, dy] = sub(b, a)
    for (const [c, d] of cutters) {
        const [ex, ey] = sub(d, c)
        const det = dx * ey - dy * ex
        if (Math.abs(det) < 1e-12) continue
        const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / det
        const u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / det
        if (t > 0 && t < 1 && u >= 0 && u <= 1) cuts.push(t)
    }
    cuts.sort((p, q) => p - q)
    const at = (t) => [a[0] + dx * t, a[1] + dy * t]
    const parts = []
    for (let i = 1; i < cuts.length; i++) {
        if (cuts[i] - cuts[i - 1] < 1e-9 || !inside(at((cuts[i] + cuts[i - 1]) / 2), rings)) continue
        const last = parts[parts.length - 1]
        // two parts that meet on the outline are one line
        if (last && last.to === cuts[i - 1]) last.to = cuts[i]
        else parts.push({ from: cuts[i - 1], to: cuts[i] })
    }
    return parts.map(({ from, to }) => [at(from), at(to)])
}

// The turns and mirrors of a crystal with `rays` arms. The wedge lies between the
// mirror axes at 0 and PI / rays. Symmetry number g = 2 * turn + mirror.
function symmetry(rays) {
    const count = 2 * rays
    const apply = (g, [x, y]) => {
        const angle = (2 * Math.PI * (g >> 1)) / rays
        const [c, s] = [Math.cos(angle), Math.sin(angle)]
        const v = g & 1 ? -y : y
        return [x * c - v * s, x * s + v * c]
    }
    // first g, then h
    const compose = (h, g) => {
        const turn = h & 1 ? (h >> 1) - (g >> 1) : (h >> 1) + (g >> 1)
        return 2 * (((turn % rays) + rays) % rays) + ((h ^ g) & 1)
    }
    return { count, apply, compose }
}

// The sides of a ring that are the outline, as lines. A side on a mirror axis is
// only where the wedge was cut out, not a part of the outline.
const AXIS = [0, Math.PI / 6]
const onAxis = ([x, y], angle) => Math.abs(Math.cos(angle) * y - Math.sin(angle) * x) < 5e-4

// the data is rounded: a point that is on a mirror axis within the rounding is put on it,
// so that the outline meets its mirror image in one point
function snap(point) {
    for (const angle of AXIS)
        if (onAxis(point, angle)) {
            const [c, s] = [Math.cos(angle), Math.sin(angle)]
            const along = point[0] * c + point[1] * s
            return [along * c, along * s]
        }
    return point
}

function wallsOf(ring, bend) {
    const cut = (i) => {
        const [a, b] = [ring[i], ring[(i + 1) % ring.length]]
        return AXIS.some((angle) => onAxis(a, angle) && onAxis(b, angle)) || (a[0] === b[0] && a[1] === b[1])
    }
    // start right after a cut, so that no line is torn in two
    const first = ring.findIndex((_, i) => cut(i))
    const lines = []
    let line = null
    for (let k = 1; k <= ring.length; k++) {
        const i = (Math.max(0, first) + k) % ring.length
        if (cut(i)) {
            line = null
            continue
        }
        if (!line) lines.push((line = [bend(ring[i])]))
        line.push(bend(ring[(i + 1) % ring.length]))
    }
    return lines
}

// lines that end in the same point become one; a line that comes back to its
// start is closed and goes once more over its first segment, for the corner there
function chain(lines, tolerance) {
    const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < tolerance
    const left = lines.map((line) => [...line])
    const result = []
    while (left.length) {
        let line = left.pop()
        for (let grown = true; grown && !same(line[0], line[line.length - 1]); ) {
            grown = false
            for (let i = 0; i < left.length; i++) {
                const other = left[i]
                const end = line[line.length - 1]
                if (same(end, other[0])) line = [...line, ...other.slice(1)]
                else if (same(end, other[other.length - 1])) line = [...line, ...other.reverse().slice(1)]
                else if (same(line[0], other[other.length - 1])) line = [...other, ...line.slice(1)]
                else if (same(line[0], other[0])) line = [...other.reverse(), ...line.slice(1)]
                else continue
                left.splice(i, 1)
                grown = true
                break
            }
        }
        if (line.length > 3 && same(line[0], line[line.length - 1])) line = [...line.slice(0, -1), line[0], line[1]]
        result.push(line)
    }
    return result
}

// the outline as a Fourier series: x = sum of a*cos(m*t), y = sum of a*sin(m*t)
function fourierRing(a, rays, terms) {
    const count = Math.min(1440, Math.max(360, rays * 72))
    const used = Math.min(MAX_TERMS, Math.max(1, Math.round(terms)))
    return Array.from({ length: count }, (_, i) => {
        const t = (2 * Math.PI * i) / count
        let [x, y] = [0, 0]
        for (let j = 0; j < used; j++) {
            const m = rays * K[j] + 1
            x += a[j] * Math.cos(m * t)
            y += a[j] * Math.sin(m * t)
        }
        return [x, y]
    })
}

const reachOf = (points) => Math.max(...points.map(([x, y]) => Math.hypot(x, y)))

const segmentsOf = (line) => line.slice(1).map((point, i) => [line[i], point])

// [minX, minY, maxX, maxY] of segments
function boxOf(segments) {
    const box = [Infinity, Infinity, -Infinity, -Infinity]
    for (const segment of segments)
        for (const [x, y] of segment) {
            box[0] = Math.min(box[0], x)
            box[1] = Math.min(box[1], y)
            box[2] = Math.max(box[2], x)
            box[3] = Math.max(box[3], y)
        }
    return box
}

const apart = (p, q, reach) => p[0] > q[2] + reach || q[0] > p[2] + reach || p[1] > q[3] + reach || q[1] > p[3] + reach

// are two shapes (segments with their box) closer than `reach`?
function near(p, q, reach) {
    if (apart(p.box, q.box, reach)) return false
    return p.segments.some((s) => q.segments.some((u) => distance(s, u) < reach))
}

// What to keep so that the printed crystal is one piece: no ridge too short, no two
// parallel lines closer than the printer can part, and every line joined to the
// outline, with a short bridge where the photograph has a gap. `walls` are the lines
// of the outline in the wedge: they stay as they are, but a hole that nothing reaches
// is left out with the rest.
function joined(lines, walls, { apply, compose, count }, width, radius) {
    const reach = width - Math.min(MIN_JOINT, width * 0.6) // centre lines this close are joined
    const shape = (segments) => ({ segments, box: boxOf(segments) })
    const piece = (segments, own) => ({
        ...own,
        segments,
        copies: Array.from({ length: count }, (_, g) => shape(segments.map((s) => s.map((point) => apply(g, point))))),
    })
    const kept = walls.map((line) => piece(segmentsOf(line), { wall: true }))

    // 1. the longest lines first; a line that runs beside a kept one is left out
    const beside = width + CLEARANCE
    for (const line of [...lines].sort((p, q) => lengthOf(q) - lengthOf(p))) {
        const length = lengthOf(line)
        if (length < Math.max(MIN_LINE, width * 1.5)) continue
        const [dx, dy] = sub(line[1], line[0])
        const box = boxOf([line])
        const crowd = kept.flatMap(({ copies }) => copies.filter((copy) => !apart(box, copy.box, beside)))
        const samples = Math.max(3, Math.ceil(length))
        let close = 0
        for (let i = 0; i < samples && crowd.length; i++) {
            const t = (i + 0.5) / samples
            const point = [line[0][0] + dx * t, line[0][1] + dy * t]
            const beside_ = crowd.some(({ segments }) => segments.some((other) => {
                const [ex, ey] = sub(other[1], other[0])
                // only lines that go the same way crowd each other
                const along = Math.abs(dx * ex + dy * ey) / (length * (Math.hypot(ex, ey) || 1))
                return along > 0.94 && pointDistance(point, other) < beside
            }))
            if (beside_) close++
        }
        if (close > samples / 2) continue
        kept.push(piece([line], {}))
    }

    // 2. what is joined to what; node g * size + i is the copy g of the piece i
    const size = kept.length + MAX_BRIDGES
    const parent = Array.from({ length: count * size }, (_, i) => i)
    const find = (i) => {
        while (parent[i] !== i) i = parent[i] = parent[parent[i]]
        return i
    }
    const union = (i, j) => {
        parent[find(i)] = find(j)
    }
    // a touch seen in the wedge holds in every turn and mirror of it
    const connect = (i) => {
        for (let j = 0; j < kept.length; j++)
            for (let g = 0; g < count; g++) {
                if (j === i && g === 0) continue
                if (!near(kept[i].copies[0], kept[j].copies[g], reach)) continue
                for (let h = 0; h < count; h++) union(h * size + i, compose(h, g) * size + j)
            }
    }
    for (let i = 0; i < kept.length; i++) connect(i)

    // everything must hang on the wall that reaches farthest from the centre
    let root = 0
    walls.forEach((line, i) => {
        if (reachOf(line) > reachOf(walls[root])) root = i
    })

    // 3. the shortest bridge from a loose piece to anything it is not joined to
    const longest = Math.max(width * 4, radius * 0.16)
    let bridges = 0
    while (kept.length && bridges < MAX_BRIDGES) {
        let best = null
        for (let i = 0; i < kept.length; i++) {
            const own = find(i)
            if (own === find(root)) continue
            // the rim of a hole is a part of the outline: it gets its bridge however long
            const limit = kept[i].wall ? Infinity : longest
            for (let j = 0; j < kept.length; j++)
                for (let g = 0; g < count; g++) {
                    if (find(g * size + j) === own) continue
                    if (best && apart(kept[i].copies[0].box, kept[j].copies[g].box, best.gap)) continue
                    // from an end of the loose piece to the other one, or from an end of the other one to it
                    for (const mine of kept[i].segments)
                        for (const other of kept[j].copies[g].segments)
                            for (const [end, segment] of [[mine[0], other], [mine[1], other], [other[0], mine], [other[1], mine]]) {
                                const point = nearest(end, segment)
                                const gap = Math.hypot(point[0] - end[0], point[1] - end[1])
                                if (gap <= limit && (!best || gap < best.gap)) best = { gap, from: end, to: point }
                            }
                }
        }
        if (!best) break
        // the bridge goes a little into the lines at both of its ends
        const [dx, dy] = sub(best.to, best.from)
        const k = best.gap ? (width * 0.3) / best.gap : 0
        const line = [[best.from[0] - dx * k, best.from[1] - dy * k], [best.to[0] + dx * k, best.to[1] + dy * k]]
        kept.push(piece([line], { bridge: true }))
        bridges++
        connect(kept.length - 1)
    }

    // 4. what is still loose would fall out of the print
    const whole = kept.filter((_, i) => find(i) === find(root))
    return {
        walls: whole.filter(({ wall }) => wall).map(({ segments }) => [segments[0][0], ...segments.map((s) => s[1])]),
        lines: whole.filter(({ wall }) => !wall).map(({ segments }) => segments[0]),
        bridges: whole.filter(({ bridge }) => bridge).length,
    }
}

const cache = new Map()

// crystal: a key of photo-data.js; radius: centre to the farthest point of the
// outline, mm; rays: the number of arms; outline: 'sharp' corners or a 'fourier'
// series of `terms` harmonics; detail: how many of the ridges to draw, percent;
// join: keep only what prints as one piece; width: the line width, mm.
// Returns { outline, lines, top, reach, bridges }: the lines of the outline (the
// rim of the crystal and of its holes), the ridges as pairs of points, and how high
// the outline reaches on the axis of the upper arm.
export function photo({ crystal = photoCrystals[0], radius = 50, rays = 6, outline = 'sharp', terms = MAX_TERMS, detail = 100, join = true, width = 1.2 } = {}) {
    // the name may come from a file: only the crystals of the data count
    const name = photoCrystals.includes(crystal) ? crystal : photoCrystals[0]
    const source = crystals[name]
    const count = Math.min(MAX_RAYS, Math.max(1, Math.round(rays) || 6))
    const key = [name, radius, count, outline, terms, detail, join, width].join()
    if (cache.has(key)) return cache.get(key)

    // the wedge is squeezed or stretched to the angle between the arms
    const bend = ([x, y]) => {
        const angle = (Math.atan2(y, x) * 6) / count
        const r = Math.hypot(x, y)
        return [r * Math.cos(angle), r * Math.sin(angle)]
    }
    const traced = source.rings.map((ring) => ring.map(snap))
    const scale = radius / reachOf(traced.flat())
    const sized = ([x, y]) => [x * scale, y * scale]
    const rings = traced.map((ring) => ring.map((point) => sized(bend(point))))
    const sharp = traced.flatMap((ring) => wallsOf(ring, (point) => sized(bend(point))))

    // The mirror axis on which the outline reaches farther points up: the loop hangs
    // there. An arm may end in a notch, so this can be well below the radius.
    const far = (line, angle) => Math.max(0, ...line.filter((point) => onAxis(point, angle)).map((point) => Math.hypot(...point)))
    const ends = AXIS.map((angle) => Math.max(...traced.map((ring) => far(ring, angle))))
    const up = ends[0] >= ends[1] ? 0 : Math.PI / count
    let top = Math.max(...ends) * scale

    // the ridges keep the size they have in the sharp outline
    const smooth = outline === 'fourier'
    let walls = sharp
    let cutters = sharp.flatMap(segmentsOf)
    let region = rings
    if (smooth) {
        const curve = fourierRing(source.a, count, terms)
        const fit = radius / reachOf(curve)
        const ring = curve.map(([x, y]) => [x * fit, y * fit])
        // the part of the curve from one mirror axis to the next: the rest is its copies
        const half = Math.round(ring.length / (2 * count))
        walls = [ring.slice(0, half + 1)]
        cutters = ring.map((point, i) => [point, ring[(i + 1) % ring.length]])
        region = [ring]
        top = Math.hypot(...ring[up ? half : 0])
    }

    const group = symmetry(count)
    const share = Math.min(100, Math.max(0, detail)) / 100
    const all = source.segs
        .map(([x1, y1, x2, y2]) => [sized(bend([x1, y1])), sized(bend([x2, y2]))])
        .sort((p, q) => lengthOf(q) - lengthOf(p))
    const drawn = all.slice(0, Math.ceil(all.length * share)).flatMap((line) => clip(line, cutters, region))
    const whole = join ? joined(drawn, walls, group, width, radius) : { walls, lines: drawn, bridges: 0 }

    const turn = Math.PI / 2 - up
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    const toScreen = ([x, y]) => [x * c - y * s, -(x * s + y * c)]

    // a line on a mirror axis comes twice
    const seen = new Set()
    const copies = (line) => {
        const result = []
        for (let g = 0; g < group.count; g++) {
            const points = line.map((point) => toScreen(group.apply(g, point)))
            const id = points.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`)
            const forward = id.join()
            if (seen.has(forward) || seen.has(id.reverse().join())) continue
            seen.add(forward)
            result.push(points)
        }
        return result
    }
    const result = {
        outline: chain(whole.walls.flatMap(copies), radius * 2e-3),
        lines: whole.lines.flatMap(copies),
        top,
        reach: radius,
        bridges: whole.bridges,
    }
    cache.set(key, result)
    if (cache.size > 40) cache.delete(cache.keys().next().value)
    return result
}
