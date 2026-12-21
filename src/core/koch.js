// The Koch snowflake: a triangle whose every side grows a bump on its middle
// third, again and again. No DOM here.

export const MAX_DEPTH = 4

const cache = new Map()

// Cuts every segment in three and raises an equilateral bump on the middle
// third. The line goes clockwise on the screen, so the bump points to the right
// of the direction (y grows downwards).
function refine(points) {
    const next = []
    for (let i = 0; i < points.length - 1; i++) {
        const [ax, ay] = points[i]
        const [bx, by] = points[i + 1]
        const dx = bx - ax
        const dy = by - ay
        const height = Math.sqrt(3) / 6
        next.push(
            [ax, ay],
            [ax + dx / 3, ay + dy / 3],
            [ax + dx / 2 + dy * height, ay + dy / 2 - dx * height],
            [ax + (dx * 2) / 3, ay + (dy * 2) / 3]
        )
    }
    next.push(points[points.length - 1])
    return next
}

// { points, top, reach }: one closed line around the centre, with a corner of
// the triangle at the top. It starts and ends at the tip of the bottom side.
// `top` is how high the line reaches above the centre, `reach` how far from it.
export function koch({ depth, radius }) {
    const levels = Math.min(MAX_DEPTH, Math.max(1, Math.round(depth)))
    const key = `${levels} ${radius}`
    if (!cache.has(key)) {
        const corner = (degrees) => [
            radius * Math.cos((degrees * Math.PI) / 180),
            radius * Math.sin((degrees * Math.PI) / 180),
        ]
        let line = [corner(-90), corner(30), corner(150), corner(-90)]
        for (let i = 0; i < levels; i++) line = refine(line)
        // 3 * 4^levels segments: the middle one of the line is the bottom side
        const segments = line.length - 1
        const middle = segments / 2
        const points = [...line.slice(middle), ...line.slice(1, middle + 1)]
        cache.set(key, {
            points,
            top: Math.max(...points.map(([, y]) => -y)),
            reach: Math.max(...points.map(([x, y]) => Math.hypot(x, y))),
        })
        if (cache.size > 12) cache.delete(cache.keys().next().value)
    }
    return cache.get(key)
}
