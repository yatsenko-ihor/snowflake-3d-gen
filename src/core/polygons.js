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

function circlePolygon(cx, cy, r, segments = 24) {
    return Array.from({ length: segments }, (_, i) => {
        const a = (i / segments) * Math.PI * 2
        return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
    })
}

// Polygons for the 2D/3D preview and the STL export
export function generatePolygons(params) {
    const polygons = snowflakeStrokes(params).flatMap(({ points, width }) =>
        points.slice(1).map((point, i) => segmentPolygon(points[i], point, width))
    )
    const ring = loopRing(params)
    if (ring) {
        const outer = circlePolygon(ring.x, ring.y, ring.outerR)
        outer.hole = circlePolygon(ring.x, ring.y, ring.innerR)
        polygons.push(outer)
    }
    return polygons
}
