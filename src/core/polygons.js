import { loopRing, snowflakeStrokes } from './geometry.js'

// the rectangle that covers one segment of a line
export function segmentPolygon([x1, y1], [x2, y2], width) {
    const length = Math.hypot(x2 - x1, y2 - y1) || 1
    const ox = (-(y2 - y1) / length) * (width / 2)
    const oy = ((x2 - x1) / length) * (width / 2)
    return [
        [x1 + ox, y1 + oy],
        [x2 + ox, y2 + oy],
        [x2 - ox, y2 - oy],
        [x1 - ox, y1 - oy],
    ]
}

// Two rectangles leave a notch on the outer side of a bend; a triangle fills it
export function joinPolygons(points, width) {
    const joins = []
    for (let i = 1; i < points.length - 1; i++) {
        const [ax, ay] = points[i - 1]
        const [x, y] = points[i]
        const [bx, by] = points[i + 1]
        const before = Math.hypot(x - ax, y - ay)
        const after = Math.hypot(bx - x, by - y)
        if (!before || !after) continue
        const turn = ((x - ax) * (by - y) - (y - ay) * (bx - x)) / (before * after)
        if (Math.abs(turn) * width < 0.002) continue // nothing to see
        const h = (-Math.sign(turn) * width) / 2
        joins.push([
            [x, y],
            [x - ((y - ay) / before) * h, y + ((x - ax) / before) * h],
            [x - ((by - y) / after) * h, y + ((bx - x) / after) * h],
        ])
    }
    return joins
}

function circlePolygon(cx, cy, r, segments = 24) {
    return Array.from({ length: segments }, (_, i) => {
        const a = (i / segments) * Math.PI * 2
        return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
    })
}

// [minX, minY, maxX, maxY]
export function bounds(polygons) {
    const xs = polygons.flatMap((p) => p.map(([x]) => x))
    const ys = polygons.flatMap((p) => p.map(([, y]) => y))
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

// width and height of the whole ornament
export function modelSize(params) {
    const [minX, minY, maxX, maxY] = bounds(generatePolygons(params))
    return [maxX - minX, maxY - minY]
}

// The snowflake cut into short pieces for the 3D growth: each with the distance
// from the centre, along the lines, at which it is complete. Sorted by it.
export function growthPieces(params, step = 1.5) {
    const pieces = []
    for (const { start, points, width } of snowflakeStrokes(params)) {
        let travelled = start
        const reached = [travelled]
        for (let i = 1; i < points.length; i++) {
            const [ax, ay] = points[i - 1]
            const [bx, by] = points[i]
            const length = Math.hypot(bx - ax, by - ay)
            // a hair less: rounding must not add a piece
            const count = Math.max(1, Math.ceil(length / step - 1e-6))
            const at = (k) => [ax + ((bx - ax) * k) / count, ay + ((by - ay) * k) / count]
            for (let k = 1; k <= count; k++)
                pieces.push({
                    at: travelled + (length * k) / count,
                    polygon: segmentPolygon(at(k - 1), at(k), width),
                })
            travelled += length
            reached.push(travelled)
        }
        // the triangles of the bends appear with their points
        for (const polygon of joinPolygons(points, width)) {
            const [x, y] = polygon[0]
            const i = points.findIndex((p) => p[0] === x && p[1] === y)
            pieces.push({ at: reached[i], polygon })
        }
    }
    return pieces.sort((a, b) => a.at - b.at)
}

// Polygons for the 2D/3D preview and the STL export
export function generatePolygons(params) {
    const polygons = snowflakeStrokes(params).flatMap(({ points, width }) => [
        ...points.slice(1).map((point, i) => segmentPolygon(points[i], point, width)),
        ...joinPolygons(points, width),
    ])
    const ring = loopRing(params)
    if (ring) {
        const outer = circlePolygon(ring.x, ring.y, ring.outerR)
        outer.hole = circlePolygon(ring.x, ring.y, ring.innerR)
        polygons.push(outer)
    }
    return polygons
}
