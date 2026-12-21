// Reiter's snow crystal: a cellular automaton on a hexagonal grid. Every cell
// holds some water. A cell next to ice, or ice itself, keeps its water and gains
// `gamma`; the other cells share their water with the neighbours (`alpha` says
// how fast). A cell with 1 or more is ice. The rule is the same everywhere, so
// the crystal has six equal arms. No DOM here.

// the panel and the file count the freezing water in these units
export const GAMMA_UNIT = 10000
// 'water': Reiter's model. The Packard rules: a cell freezes when exactly one
// ('one'), or an odd number ('odd'), of its six neighbours are ice.
export const REITER_RULES = ['water', 'one', 'odd']
export const MIN_GRID = 12
export const MAX_GRID = 60
const MAX_STEPS = 3000
const SQRT3 = Math.sqrt(3)

// the six neighbours of a cell (q, r); the edge i of a hexagon faces NEIGHBOURS[i]
const NEIGHBOURS = [[0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1], [1, 0]]
// the corners of a pointy-top hexagon, in units of (SQRT3 / 2, 1 / 2) of its size
const CORNERS = [[1, 1], [0, 2], [-1, 1], [-1, -1], [0, -2], [1, -1]]

export const gridOf = (grid) => Math.min(MAX_GRID, Math.max(MIN_GRID, Math.round(grid) || MIN_GRID))

const hexDistance = (q, r) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r))

// The cells that freeze, as [q, r, step at which the cell froze], and the number
// of steps. Stops when the ice reaches the edge of the grid.
export function grow({ alpha, beta, gamma, grid, rule = 'water' }) {
    if (rule !== 'water') return packard(rule, gridOf(grid))
    const N = gridOf(grid)
    const W = 2 * N + 3
    const at = (q, r) => (r + N + 1) * W + q + N + 1
    const around = NEIGHBOURS.map(([q, r]) => r * W + q)
    const cells = []
    for (let r = -N; r <= N; r++)
        for (let q = -N; q <= N; q++) if (hexDistance(q, r) <= N) cells.push([q, r, hexDistance(q, r)])
    cells.sort((a, b) => a[2] - b[2])
    const index = Int32Array.from(cells, ([q, r]) => at(q, r))
    // the first within[d] cells are the ones at most d cells from the centre
    const within = new Int32Array(N + 2)
    for (const [, , d] of cells) within[d + 1]++
    for (let d = 1; d < within.length; d++) within[d] += within[d - 1]

    let water = new Float64Array(W * W).fill(beta)
    let next = new Float64Array(W * W).fill(beta)
    const ice = new Float64Array(W * W)
    const other = new Float64Array(W * W).fill(beta) // outside the used cells it stays beta
    const frozen = new Int32Array(W * W).fill(-1)
    water[at(0, 0)] = 1
    frozen[at(0, 0)] = 0
    let reach = 0
    let steps = 0

    for (; steps < MAX_STEPS && reach < N - 1; steps++) {
        // the water moves only near the crystal
        const used = within[Math.min(N, reach + 2) + 1]
        for (let n = 0; n < used; n++) {
            const i = index[n]
            let receptive = water[i] >= 1
            for (let k = 0; k < 6 && !receptive; k++) receptive = water[i + around[k]] >= 1
            ice[i] = receptive ? water[i] + gamma : 0
            other[i] = receptive ? 0 : water[i]
        }
        for (let n = 0; n < used; n++) {
            const i = index[n]
            let sum = 0
            for (let k = 0; k < 6; k++) sum += other[i + around[k]]
            next[i] = other[i] + ice[i] + (alpha / 2) * (sum / 6 - other[i])
        }
        ;[water, next] = [next, water]
        for (let n = 0; n < used; n++) {
            const i = index[n]
            if (water[i] >= 1 && frozen[i] < 0) {
                frozen[i] = steps + 1
                reach = Math.max(reach, cells[n][2])
            }
        }
    }
    const frozenCells = []
    cells.forEach(([q, r], n) => {
        if (frozen[index[n]] >= 0) frozenCells.push([q, r, frozen[index[n]]])
    })
    return { cells: frozenCells, steps }
}

// The Packard snowflake: no water, only a rule about the neighbours
function packard(rule, N) {
    const key = (q, r) => `${q},${r}`
    const time = new Map([[key(0, 0), 0]])
    const frozen = [[0, 0, 0]]
    let steps = 0
    for (let reach = 0; steps < MAX_STEPS && reach < N - 1; steps++) {
        const found = []
        // only the cells around the ice can freeze
        const candidates = new Set()
        for (const [q, r] of frozen)
            for (const [dq, dr] of NEIGHBOURS) candidates.add(key(q + dq, r + dr))
        for (const id of candidates) {
            if (time.has(id)) continue
            const [q, r] = id.split(',').map(Number)
            const near = NEIGHBOURS.filter(([dq, dr]) => time.has(key(q + dq, r + dr))).length
            if (rule === 'one' ? near === 1 : near % 2 === 1) found.push([q, r])
        }
        if (!found.length) break
        for (const [q, r] of found) {
            time.set(key(q, r), steps + 1)
            frozen.push([q, r, steps + 1])
            reach = Math.max(reach, hexDistance(q, r))
        }
    }
    return { cells: frozen.filter(([q, r]) => hexDistance(q, r) <= N), steps }
}

// a vertex of the grid has integer coordinates (X, Y) in units of (SQRT3 / 2, 1 / 2)
const corner = (q, r, i) => [2 * q + r + CORNERS[i][0], 3 * r + CORNERS[i][1]]
const key = ([X, Y]) => (X + 1000) * 4000 + Y + 1000

const area = (ring) =>
    ring.reduce((sum, [x, y], i) => sum + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0) / 2

function inside([x, y], ring) {
    let odd = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, ay] = ring[i]
        const [bx, by] = ring[j]
        if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) odd = !odd
    }
    return odd
}

// the loops that surround the cells: outer ones go one way, holes the other way
function loops(cells) {
    const present = new Set(cells.map(([q, r]) => `${q},${r}`))
    const next = new Map()
    const point = new Map()
    for (const [q, r] of cells)
        NEIGHBOURS.forEach(([dq, dr], i) => {
            if (present.has(`${q + dq},${r + dr}`)) return
            const from = corner(q, r, i)
            const to = corner(q, r, (i + 1) % 6)
            next.set(key(from), key(to))
            point.set(key(from), from)
            point.set(key(to), to)
        })
    const result = []
    while (next.size) {
        const [first] = next.keys()
        const ring = []
        let k = first
        do {
            ring.push(point.get(k))
            const following = next.get(k)
            next.delete(k)
            k = following
        } while (k !== first)
        result.push(straight(ring))
    }
    return result
}

// without the points in the middle of a straight line
function straight(ring) {
    return ring.filter(([x, y], i) => {
        const [ax, ay] = ring[(i + ring.length - 1) % ring.length]
        const [bx, by] = ring[(i + 1) % ring.length]
        return (x - ax) * (by - y) - (y - ay) * (bx - x) !== 0
    })
}

const cache = new Map()

// The crystal as polygons in millimetres, the first arm pointing up (y grows
// downwards): { outlines: [polygon with .holes], cells: [{ polygon, at }], ... }
export function reiter({ alpha, beta, gamma, grid, radius, rule = 'water', rays = 6 }) {
    const id = [alpha, beta, gamma, gridOf(grid), radius, rule, rays].join(' ')
    if (cache.has(id)) return cache.get(id)
    const grown = grow({ alpha, beta, gamma, grid, rule })
    const { steps } = grown
    // The grid has six arms. For another number, one arm is cut out of the
    // crystal, as a wedge, and copied around the centre.
    const half = Math.min(30, 180 / rays)
    const cells = rays === 6 ? grown.cells : grown.cells.filter(([q, r]) => {
        const angle = (Math.atan2(1.5 * r, SQRT3 * (q + r / 2)) * 180) / Math.PI
        return Math.abs(angle) <= half + 1e-9 || (q === 0 && r === 0)
    })
    const rings = loops(cells)
    const lattice = rings.flat()
    // the farthest point of the crystal gets to `radius`
    const far = Math.max(...lattice.map(([X, Y]) => Math.hypot((X * SQRT3) / 2, Y / 2)))
    const k = radius / far
    // turned a quarter, so that the first arm points up
    const copies = rays === 6 ? 1 : rays
    const placeAt = (copy) => {
        const turn = (copy * 2 * Math.PI) / copies
        return ([X, Y]) => {
            const [x, y] = [(Y / 2) * k, -((X * SQRT3) / 2) * k]
            return [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)]
        }
    }
    const outers = rings.filter((ring) => area(ring) > 0)
    const holes = rings.filter((ring) => area(ring) < 0)
    const sizes = outers.map(area)
    const outlines = []
    const shapes = []
    for (let copy = 0; copy < copies; copy++) {
        const place = placeAt(copy)
        const own = outers.map((ring) => Object.assign(ring.map(place), { holes: [] }))
        for (const hole of holes) {
            let best = -1
            outers.forEach((ring, i) => {
                if (inside(hole[0], ring) && (best < 0 || sizes[i] < sizes[best])) best = i
            })
            if (best >= 0) own[best].holes.push(hole.map(place))
        }
        outlines.push(...own)
        for (const [q, r, time] of cells)
            shapes.push({ polygon: CORNERS.map((_, i) => place(corner(q, r, i))), at: time })
    }
    const top = -Math.min(...lattice.map((p) => placeAt(0)(p)[1]))
    const result = { outlines, cells: shapes, steps, top, reach: radius }
    cache.set(id, result)
    if (cache.size > 20) cache.delete(cache.keys().next().value)
    return result
}

// water, in the order of the sliders of the panel
export const REITER_RANGES = {
    reiterAlpha: [0.5, 2.5],
    reiterBeta: [0.2, 0.95],
    reiterGamma: [0, 100],
    reiterGrid: [MIN_GRID, MAX_GRID],
}
