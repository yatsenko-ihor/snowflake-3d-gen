// The outline of overlapping polygons, for cutting: a list of closed loops.
// Every edge is split where it meets another one. A piece belongs to the
// outline if there is material on one of its sides only.

const EPS = 1e-6
const NUDGE = 1e-7

import { holesOf } from './holes.js'

const rings = (polygon) => [polygon, ...holesOf(polygon)]

function inRing([x, y], ring) {
    let inside = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, ay] = ring[i]
        const [bx, by] = ring[j]
        if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax))
            inside = !inside
    }
    return inside
}

function boxOf(points) {
    const xs = points.map((p) => p[0])
    const ys = points.map((p) => p[1])
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

const apart = (a, b) =>
    a[0] > b[2] + EPS || b[0] > a[2] + EPS || a[1] > b[3] + EPS || b[1] > a[3] + EPS

// positions along edge a (0..1) where edge b crosses or touches it
function cuts([p, q], [r, s]) {
    const dx = q[0] - p[0]
    const dy = q[1] - p[1]
    const ex = s[0] - r[0]
    const ey = s[1] - r[1]
    const cross = dx * ey - dy * ex
    const ox = r[0] - p[0]
    const oy = r[1] - p[1]
    const length2 = dx * dx + dy * dy
    if (Math.abs(cross) > 1e-9) {
        const t = (ox * ey - oy * ex) / cross
        const u = (ox * dy - oy * dx) / cross
        return u > -EPS && u < 1 + EPS ? [t] : []
    }
    // parallel: split at the ends of the other edge if both are on one line
    if (Math.abs(ox * dy - oy * dx) > 1e-7) return []
    return [r, s].map(([x, y]) => ((x - p[0]) * dx + (y - p[1]) * dy) / length2)
}

// gives near-identical points one shared object
function pointRegistry(tolerance = 1e-5) {
    const cells = new Map()
    return ([x, y]) => {
        const cx = Math.round(x / tolerance)
        const cy = Math.round(y / tolerance)
        for (let i = -1; i <= 1; i++)
            for (let j = -1; j <= 1; j++) {
                const found = cells.get(`${cx + i},${cy + j}`)
                if (found) return found
            }
        const point = [x, y]
        cells.set(`${cx},${cy}`, point)
        return point
    }
}

export function unionOutline(polygons) {
    const shapes = polygons.map((polygon) => ({ polygon, box: boxOf(polygon) }))
    const edges = shapes.flatMap(({ polygon }) =>
        rings(polygon).flatMap((ring) =>
            ring.map((p, i) => {
                const edge = [p, ring[(i + 1) % ring.length]]
                return { edge, box: boxOf(edge) }
            })
        )
    )
    const filled = (point) =>
        shapes.some(
            ({ polygon, box }) =>
                point[0] >= box[0] && point[0] <= box[2] &&
                point[1] >= box[1] && point[1] <= box[3] &&
                inRing(point, polygon) &&
                !holesOf(polygon).some((hole) => inRing(point, hole))
        )

    const snap = pointRegistry()
    const kept = new Map() // point -> set of neighbours
    const link = (a, b) => {
        if (!kept.has(a)) kept.set(a, new Set())
        kept.get(a).add(b)
    }

    for (const { edge, box } of edges) {
        const [p, q] = edge
        const stops = [0, 1]
        for (const other of edges)
            if (other.edge !== edge && !apart(box, other.box))
                for (const t of cuts(edge, other.edge))
                    if (t > 0 && t < 1) stops.push(t)
        stops.sort((a, b) => a - b)
        const dx = q[0] - p[0]
        const dy = q[1] - p[1]
        const length = Math.hypot(dx, dy)
        // the sides are probed from the true edge, the pieces join at snapped points
        const nx = (-dy / length) * NUDGE
        const ny = (dx / length) * NUDGE
        const at = (t) => [p[0] + dx * t, p[1] + dy * t]
        for (let i = 1; i < stops.length; i++) {
            const a = snap(at(stops[i - 1]))
            const b = snap(at(stops[i]))
            if (a === b) continue
            const [mx, my] = at((stops[i - 1] + stops[i]) / 2)
            if (filled([mx + nx, my + ny]) !== filled([mx - nx, my - ny])) {
                link(a, b)
                link(b, a)
            }
        }
    }

    // walk the pieces into closed loops
    const loops = []
    for (const [start, neighbours] of kept) {
        while (neighbours.size) {
            const loop = [start]
            let point = start
            while (kept.get(point).size) {
                const next = kept.get(point).values().next().value
                kept.get(point).delete(next)
                kept.get(next).delete(point)
                point = next
                if (point === start) break
                loop.push(point)
            }
            if (loop.length > 2) loops.push(loop)
        }
    }
    return loops
}
