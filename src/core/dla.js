// Diffusion-limited aggregation: particles wander until they touch the crystal
// and stick there. Every particle is linked to the one it touched, so the
// crystal is a tree of short lines, which the rest of the app can draw and print.
//
// Everything is in one arm frame: x along the arm, y to its side, millimetres.

const MAX_PARTICLES = 1600 // over all arms: keeps the SVG export quick

// small seeded generator (mulberry32): the same seed gives the same crystal
function generator(seed) {
    let a = seed >>> 0
    return () => {
        a = (a + 0x6d2b79f5) >>> 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

const rotate = ([x, y], a) => [
    x * Math.cos(a) - y * Math.sin(a),
    x * Math.sin(a) + y * Math.cos(a),
]

// every mirrored and rotated copy of a point
function images(point, arms) {
    return Array.from({ length: arms }, (_, i) => (i * 2 * Math.PI) / arms).flatMap(
        (a) => [rotate(point, a), rotate([point[0], -point[1]], a)]
    )
}

// particles sorted into square cells to find the neighbours of a walker
function grid(cell) {
    const cells = new Map()
    const key = (i, j) => i * 100000 + j
    return {
        add(point, node) {
            const k = key(Math.floor(point[0] / cell), Math.floor(point[1] / cell))
            if (!cells.has(k)) cells.set(k, [])
            cells.get(k).push({ point, node })
        },
        nearest([x, y]) {
            let best = null
            const ci = Math.floor(x / cell)
            const cj = Math.floor(y / cell)
            for (let i = ci - 1; i <= ci + 1; i++)
                for (let j = cj - 1; j <= cj + 1; j++)
                    for (const found of cells.get(key(i, j)) ?? []) {
                        const distance = Math.hypot(found.point[0] - x, found.point[1] - y)
                        if (!best || distance < best.distance) best = { ...found, distance }
                    }
            return best
        },
    }
}

// The tree inside one half arm: { point, parent: the point it hangs on, depth }
function grow({ seed, radius, step, stickiness, arms }) {
    const random = generator(seed)
    const half = Math.PI / arms
    const nodes = [{ point: [0, 0], parent: null, depth: 0, children: [] }]
    const near = grid(step * 2)
    near.add([0, 0], nodes[0])
    let reach = 0
    let total = 1

    // turn and mirror a point into the half arm between the angles 0 and `half`
    function fold([x, y]) {
        const sector = Math.round(Math.atan2(y, x) / (2 * half))
        const turned = rotate([x, y], -sector * 2 * half)
        const side = turned[1] < 0 ? -1 : 1
        return (point) => {
            const [px, py] = rotate(point, -sector * 2 * half)
            return [px, py * side]
        }
    }

    for (let walkers = 0; reach < radius && total < MAX_PARTICLES && walkers < 6000; walkers++) {
        const start = reach + step * 3
        let position = rotate([start, 0], random() * 2 * Math.PI)
        for (let moves = 0; moves < 5000; moves++) {
            const distance = Math.hypot(...position)
            if (distance > start * 2) break // lost: send the next one
            const touch = near.nearest(position)
            if (touch && touch.distance <= step && random() < stickiness) {
                const [tx, ty] = touch.point
                const k = step / (touch.distance || step)
                const turn = fold(position)
                const parent = turn(touch.point)
                const point = turn([tx + (position[0] - tx) * k, ty + (position[1] - ty) * k])
                // snap to a mirror line, or the two copies would lie side by side
                const r = Math.hypot(...point)
                const angle = Math.atan2(point[1], point[0])
                const limit = Math.asin(Math.min(1, step / 2.5 / r))
                const snapped =
                    angle < limit ? [r, 0]
                    : half - angle < limit ? rotate([r, 0], half)
                    : point
                if (near.nearest(snapped)?.distance < step * 0.6) break // occupied
                const node = {
                    point: snapped,
                    parent,
                    depth: touch.node.depth + 1,
                    children: [],
                    source: touch.node,
                }
                touch.node.children.push(node)
                nodes.push(node)
                const copies = images(snapped, arms)
                for (const copy of copies) near.add(copy, node)
                reach = Math.max(reach, r)
                total += copies.length
                break
            }
            // long jumps far from the crystal, short steps next to it
            const jump = Math.max(step / 2, distance - reach - step)
            const [dx, dy] = rotate([jump, 0], random() * 2 * Math.PI)
            position = [position[0] + dx, position[1] + dy]
        }
    }
    return nodes
}

// Join the links into long lines, so that bends can be closed like on a branch.
// A node may hang on a mirrored copy of its source: then a new line starts.
function chains(nodes) {
    const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6
    const used = new Set()
    const lines = []
    for (const node of nodes.slice(1)) {
        if (used.has(node)) continue
        const line = { depth: node.depth - 1, points: [node.parent, node.point] }
        let last = node
        used.add(node)
        for (;;) {
            const next = last.children.find((c) => !used.has(c) && same(c.parent, last.point))
            if (!next) break
            line.points.push(next.point)
            used.add(next)
            last = next
        }
        lines.push(line)
    }
    return lines
}

const cache = new Map()

// { lines: [{ depth, points }], step, top: the highest point on the arm axis }
// for one arm and its mirror image
export function crystal(options) {
    const key = JSON.stringify(options)
    if (!cache.has(key)) {
        const nodes = grow(options)
        const half = chains(nodes)
        const mirrored = half.map(({ depth, points }) => ({
            depth,
            points: points.map(([x, y]) => [x, -y]),
        }))
        const onAxis = ({ point }) => Math.abs(point[1]) < 1e-6
        cache.set(key, {
            lines: [...half, ...mirrored],
            step: options.step,
            reach: Math.max(...nodes.map((n) => Math.hypot(...n.point))),
            top: Math.max(...nodes.filter(onAxis).map((n) => n.point[0])),
        })
        if (cache.size > 12) cache.delete(cache.keys().next().value)
    }
    return cache.get(key)
}
