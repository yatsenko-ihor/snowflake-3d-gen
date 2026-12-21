// The Koch snowflake: a triangle whose every side grows a bump on its middle
// third, again and again. No DOM here.

export const MAX_DEPTH = 4
export const MAX_RINGS = 6

const cache = new Map()

export const FILL_SHIFT = [10, 50] // percent of a side

export const levelsOf = (depth) => Math.min(MAX_DEPTH, Math.max(1, Math.round(depth)))

// the classic Koch tooth: a segment from (0, 0) to (1, 0) with a bump on its
// middle third; y is the height of the bump, positive to the outside
export const KOCH_TOOTH = [[0, 0], [1 / 3, 0], [1 / 2, Math.sqrt(3) / 6], [2 / 3, 0], [1, 0]]

// Replaces every segment of the line by the tooth. The line goes clockwise on
// the screen, so "outside" is the right of the direction (y grows downwards).
function refine(points, tooth) {
    const next = []
    for (let i = 0; i < points.length - 1; i++) {
        const [ax, ay] = points[i]
        const dx = points[i + 1][0] - ax
        const dy = points[i + 1][1] - ay
        for (const [u, v] of tooth.slice(0, -1)) next.push([ax + dx * u + dy * v, ay + dy * u - dx * v])
    }
    next.push(points[points.length - 1])
    return next
}

// The triangles of the classic snowflake: the first one, and one bump on every
// segment at every level. Each is [a, b, c]. A point of the triangle on every
// side, at the fraction `share` of it, gives an inscribed triangle: the smaller
// the share, the more it is turned against its parent.
export function kochTriangles({ depth, radius }) {
    const corner = (degrees) => [
        radius * Math.cos((degrees * Math.PI) / 180),
        radius * Math.sin((degrees * Math.PI) / 180),
    ]
    const triangles = []
    let line = [corner(-90), corner(30), corner(150), corner(-90)]
    triangles.push(line.slice(0, 3))
    for (let i = 0; i < levelsOf(depth); i++) {
        for (let k = 0; k < line.length - 1; k++) {
            const [ax, ay] = line[k]
            const dx = line[k + 1][0] - ax
            const dy = line[k + 1][1] - ay
            const third = (u) => [ax + dx * u, ay + dy * u]
            triangles.push([third(1 / 3), [ax + dx / 2 + (dy * Math.sqrt(3)) / 6, ay + dy / 2 - (dx * Math.sqrt(3)) / 6], third(2 / 3)])
        }
        line = refine(line, KOCH_TOOTH)
    }
    return triangles
}

// the three triangles that are left in the corners of a triangle after `inner` is cut out of it
export const corners = ([a, b, c], [i1, i2, i3]) => [[a, i1, i3], [b, i2, i1], [c, i3, i2]]

export const MAX_FILL_LEVELS = 3
export const MAX_FILLS = 5000

export function inscribed([a, b, c], share) {
    const along = (from, to) => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]
    return [along(a, b), along(b, c), along(c, a)]
}

const lengthOf = (points) =>
    points.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - points[i][0], y - points[i][1]), 0)

// { points, top, reach, corner, arrival }: one closed line around the centre,
// with a corner of the triangle at the top. It starts and ends at the tip of
// the bottom side. `tooth` is a line from (0, 0) to (1, 0), or null for the
// classic one. `top` is how high the line reaches above the centre, `reach` how
// far from it, `corner` the distance of the top corner, `arrival` how far along
// the line that corner lies.
export function koch({ depth, radius, tooth = null }) {
    const levels = levelsOf(depth)
    const key = JSON.stringify([levels, radius, tooth])
    if (!cache.has(key)) {
        const corner = (degrees) => [
            radius * Math.cos((degrees * Math.PI) / 180),
            radius * Math.sin((degrees * Math.PI) / 180),
        ]
        let line = [corner(-90), corner(30), corner(150), corner(-90)]
        for (let i = 0; i < levels; i++) line = refine(line, tooth ?? KOCH_TOOTH)
        // a custom tooth may reach far: the whole line is brought to the size
        if (tooth) {
            const far = Math.max(...line.map(([x, y]) => Math.hypot(x, y)))
            line = line.map(([x, y]) => [(x * radius) / far, (y * radius) / far])
        }
        // the three sides have the same number of segments: start in the middle
        // of the bottom one
        const side = (line.length - 1) / 3
        const seam = side + Math.floor(side / 2)
        const points = [...line.slice(seam), ...line.slice(1, seam + 1)]
        cache.set(key, {
            points,
            top: Math.max(...points.map(([, y]) => -y)),
            reach: Math.max(...points.map(([x, y]) => Math.hypot(x, y))),
            corner: Math.hypot(...line[0]),
            arrival: lengthOf(points.slice(0, line.length - seam)),
        })
        if (cache.size > 12) cache.delete(cache.keys().next().value)
    }
    return cache.get(key)
}
