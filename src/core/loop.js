// Shape and sizes of the hanger loop. Screen coordinates: y grows downwards.

// corners: angles of the corners in degrees, none for a circle.
// reach: distance to a corner when the sides are at distance 1.
const shapes = {
    circle: { corners: null, reach: 1 },
    triangle: { corners: [-90, 30, 150], reach: 2 },
    triangleDown: { corners: [90, -150, -30], reach: 2 },
    diamond: { corners: [-90, 0, 90, 180], reach: Math.SQRT2 },
}

export const loopShapes = Object.keys(shapes)

const shapeOf = (name) => shapes[name] ?? shapes.circle

// the outline at "radius" r: the sides of a polygon touch the circle of that radius
export function loopOutline(name, x, y, r) {
    const { corners, reach } = shapeOf(name)
    const angles = corners ?? Array.from({ length: 24 }, (_, i) => i * 15)
    return angles.map((degrees) => {
        const a = (degrees * Math.PI) / 180
        return [x + r * reach * Math.cos(a), y + r * reach * Math.sin(a)]
    })
}

export function loopGeometry(params) {
    const widest = Math.max(
        params.stemThickness,
        1,
        ...params.branches.map((b) => b.thickness)
    )
    const outerR = params.loopRadius || 4
    const innerR = Math.max(0.5, outerR - (params.thickness * widest) / 2 - 0.5)
    // how far the lowest point of the loop is below its centre, per unit of r
    const { corners, reach } = shapeOf(params.loopShape)
    const down = corners ? Math.max(...corners.map((c) => Math.sin((c * Math.PI) / 180))) * reach : 1
    // every shape has its lowest point where the circle of the same size has it
    const offset = (params.loopOffset ?? 3) + (down - 1) * outerR
    // the stem ends in the middle of the wall below, so the two always overlap
    const drop = (down * (outerR + innerR)) / 2
    const stemLength = params.length + Math.max(0, offset - drop)
    return { outerR, innerR, offset, drop, stemLength }
}
