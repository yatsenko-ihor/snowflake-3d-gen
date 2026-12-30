// The shape of the snowflake. The canvas, the previews and both exports use it.
// All lengths are millimetres.
import { crystal } from './dla.js'
import { GAMMA_UNIT, reiter } from './reiter.js'
import { corners, FILL_SHIFT, inscribed, koch, kochTriangles, levelsOf, MAX_FILL_LEVELS, MAX_FILLS, MAX_RINGS } from './koch.js'
import { lsystem } from './lsystem.js'
import { photo } from './photo.js'
import { lsystems } from './presets.js'
import { compileExpression } from './expression.js'
import { loopGeometry, loopOutline } from './loop.js'

const SAMPLES = 24

// thinner lines do not print well
export const MIN_WIDTH = 1.2
const lineWidth = (width) => Math.max(MIN_WIDTH, width)

export const branchLength = (params, branch) => params.length * branch.len

// 'param' returns [x, y] for t in 0..1, 'y=f(x)' returns y for x in 0..blen
const variables = { param: ['t', 'L', 'blen'], 'y=f(x)': ['x', 't', 'L', 'blen'] }

// formulas are compiled once: the geometry asks for them for every arm
const compiled = new Map()

function compile(mode, formula) {
    const key = `${mode} ${formula}`
    if (!compiled.has(key)) {
        compiled.set(key, compileExpression(formula, variables[mode] ?? variables['y=f(x)']))
        if (compiled.size > 100) compiled.delete(compiled.keys().next().value)
    }
    return compiled.get(key)
}

// Points of one branch in its own frame: x along the branch, y to its side.
// Throws if the formula does not work.
function sample(params, branch, count = SAMPLES) {
    const blen = branchLength(params, branch)
    const f = compile(branch.mode, branch.formula)
    return Array.from({ length: count + 1 }, (_, i) => {
        const t = i / count
        let point
        if (branch.mode === 'param') point = f({ t, L: params.length, blen })
        else {
            const y = f({ x: t * blen, t: (t * blen) / blen, L: params.length, blen })
            if (y.length !== 1) throw new RangeError('one expression')
            point = [t * blen, y[0]]
        }
        if (point.length !== 2) throw new RangeError('two expressions')
        if (!point.every(Number.isFinite)) throw new RangeError('not a number')
        return point
    })
}

const usesFormula = (branch) => branch.mode !== 'line' && !!branch.formula?.trim()

// a branch with a broken formula is drawn straight
export function branchPoints(params, branch) {
    if (usesFormula(branch)) {
        try {
            return sample(params, branch)
        } catch {
            // the editor shows the message from formulaError
        }
    }
    return [[0, 0], [branchLength(params, branch), 0]]
}

// "foo is not defined" in Chrome and Firefox, "Can't find variable: foo" in Safari
export const unknownName = (message) =>
    message.match(/variable: (\S+)/)?.[1] ?? message.split(' ')[0]

// null if the formula works, otherwise { key, detail } for the editor
export function formulaError(params, branch) {
    if (!usesFormula(branch)) return null
    try {
        sample(params, branch)
        return null
    } catch (e) {
        if (e instanceof ReferenceError)
            return { key: 'errorVariable', detail: unknownName(e.message) }
        if (e.message === 'one expression') return { key: 'errorSingle' }
        if (e.message === 'two expressions') return { key: 'errorPair' }
        if (e.message === 'not a number') return { key: 'errorNumber' }
        return { key: 'errorSyntax', detail: e.message }
    }
}

// The stem of one arm in its own frame, from the centre: x along the arm, y to
// its side. A curved stem turns with the arm, so the arms are not mirrored.
export function stemPoints(params) {
    const points = branchPoints(params, { mode: 'line', ...params.stem, len: 1 })
    const [x0, y0] = points[0]
    return points.map(([x, y]) => [x - x0, y - y0])
}

const distance = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay)

const pathLength = (points) =>
    points.slice(1).reduce((sum, point, i) => sum + distance(points[i], point), 0)

// the beginning of a line, `length` long
function cut(points, length) {
    const part = [points[0]]
    for (let i = 1; i < points.length && length > 0; i++) {
        const [ax, ay] = points[i - 1]
        const [bx, by] = points[i]
        const step = distance(points[i - 1], points[i])
        const k = step > length ? length / step : 1
        part.push([ax + (bx - ax) * k, ay + (by - ay) * k])
        length -= step
    }
    return part
}

// The snowflake at the moment `progress` (0..1) of its growth: every line grows
// at the same speed, a branch starts when the stem reaches it.
export function grownStrokes(params, progress) {
    const strokes = snowflakeStrokes(params)
    if (progress >= 1) return strokes
    const end = Math.max(...strokes.map((s) => s.start + pathLength(s.points)))
    return strokes
        .filter((s) => progress * end > s.start)
        .map((s) => ({ ...s, points: cut(s.points, progress * end - s.start) }))
}

// position and direction at the fraction d (0..1) of the way along the stem
export function stemAt(points, d) {
    const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]))
    let rest = d * lengths.reduce((sum, length) => sum + length, 0)
    let i = 0
    while (i < lengths.length - 1 && rest > lengths[i]) rest -= lengths[i++]
    // a formula may stand still for a while: those pieces have no direction
    while (i > 0 && !lengths[i]) rest = lengths[--i]
    const [x, y] = points[i]
    const angle = Math.atan2(points[i + 1][1] - y, points[i + 1][0] - x)
    return { x: x + rest * Math.cos(angle), y: y + rest * Math.sin(angle), angle }
}

// a point of an arm frame on the screen, for the arm turned by `angle`
export const toArm = (angle, x, y) => [
    x * Math.cos(angle) - y * Math.sin(angle),
    x * Math.sin(angle) + y * Math.cos(angle),
]

export const isCrystal = (params) => params.method === 'dla'
export const isKoch = (params) => params.method === 'koch'
// the methods that draw the whole shape themselves: no stem, no branches to edit
export const isLSystem = (params) => params.method === 'lsystem'
// the snow crystal of the cellular automaton: made of filled shapes, not of lines
export const isReiter = (params) => params.method === 'reiter'
// a crystal traced from a photograph: an outline and the ridges inside it
export const isPhoto = (params) => params.method === 'photo'
export const isGenerated = (params) =>
    isCrystal(params) || isKoch(params) || isLSystem(params) || isReiter(params) || isPhoto(params)

export const reiterOf = (params) =>
    reiter({
        alpha: params.reiterAlpha, beta: params.reiterBeta, gamma: params.reiterGamma / GAMMA_UNIT,
        grid: params.reiterGrid, radius: params.length, rule: params.reiterRule, rays: armCount(params),
    })

// The filled shapes of the model: polygons, each with its `.holes`
export function snowflakeFills(params) {
    if (isReiter(params)) return reiterOf(params).outlines
    if (kochFilled(params)) {
        if (params.kochFillKind === 'solid') return [Object.assign(kochSilhouette(params), { holes: [] })]
        const triangles = kochFills(params)
        // the other way round: the snowflake is solid and the triangles are holes in it
        return params.kochInvert
            ? [Object.assign(kochSilhouette(params), { holes: triangles.map((triangle) => shrunk(triangle)) })]
            : triangles
    }
    return []
}

// The triangles of the Koch snowflake, each with a turned triangle inside it. A
// triangle that is too small to print is left out. The first vertex of each lies
// on the line, so the fills stay attached to it.
// a solid fill works with any tooth; the triangles need the classic one
const kochFilled = (params) =>
    isKoch(params) && params.kochFill && (params.kochFillKind === 'solid' || !toothPoints(params.kochTooth))

// the whole snowflake as one polygon
const kochSilhouette = (params) => kochOf(params).points.slice(0, -1).map(([x, y]) => [x, y])

// a triangle drawn a little smaller around its centre, so that two holes never touch
function shrunk(triangle, factor = 0.96) {
    const cx = (triangle[0][0] + triangle[1][0] + triangle[2][0]) / 3
    const cy = (triangle[0][1] + triangle[1][1] + triangle[2][1]) / 3
    return triangle.map(([x, y]) => [cx + (x - cx) * factor, cy + (y - cy) * factor])
}

function kochFills(params) {
    const share = Math.min(FILL_SHIFT[1], Math.max(FILL_SHIFT[0], params.kochFillShift ?? 25)) / 100
    // without the line, only the cut sets the smallest piece
    const smallest = params.kochOutline === false ? 0.4 : lineWidth(params.thickness) * 1.5
    const levels = Math.min(MAX_FILL_LEVELS, Math.max(0, Math.round(params.kochFillDepth ?? 0)))
    const fills = []
    // a triangle, the one inscribed in it and, `more` times, the same in each corner that is left
    const fill = (triangle, more) => {
        const inner = inscribed(triangle, share)
        if (fills.length >= MAX_FILLS || Math.hypot(inner[1][0] - inner[0][0], inner[1][1] - inner[0][1]) < smallest) return
        fills.push(inner)
        if (more) for (const corner of corners(triangle, inner)) fill(corner, more - 1)
    }
    for (const triangle of kochTriangles({ depth: params.kochDepth, radius: params.length })) fill(triangle, levels)
    return fills
}

// the same area as small pieces, each with the moment it appears (for the growth)
export const snowflakeCells = (params) => (isReiter(params) ? reiterOf(params).cells : [])

// The L-system of the model as written, for the messages of the editor
export const lsystemInfo = (params) => lsystem({ ...params.lsystem, radius: params.length })

// what is drawn: a system that draws nothing is replaced by the first ready-made one
function lsystemOf(params) {
    const own = lsystemInfo(params)
    return own.segments ? own : lsystem({ ...lsystems.koch, radius: params.length })
}

function lsystemStrokes(params) {
    const { strokes, top, topX, length } = lsystemOf(params)
    const width = lineWidth(params.thickness)
    const result = strokes.map(({ points, start }) => ({ points, start, width }))
    if (params.loopEnabled) {
        const { offset, drop } = loopGeometry(params)
        const end = top + offset - drop
        // the neck goes up from the highest point of the drawing
        if (end > top) result.push({ start: length, points: [[topX, -top], [topX, -end]], width })
    }
    return result
}

// A custom tooth is a branch of length 1: x goes along the segment, y out of it.
// Every level multiplies the segments, so a deep line gets a coarser tooth.
const UNIT = { length: 1 }
const TOOTH_SEGMENTS = 1000
const MAX_TOOTH = 5

export const toothError = (tooth) => formulaError(UNIT, { len: 1, ...tooth })

// A straight piece of the tooth is one segment, however many samples it has:
// every segment grows its own tooth on the next level.
function straighten(points) {
    const result = [points[0]]
    for (let i = 1; i < points.length - 1; i++) {
        const [ax, ay] = result[result.length - 1]
        const [x, y] = points[i]
        const [bx, by] = points[i + 1]
        const cross = (x - ax) * (by - y) - (y - ay) * (bx - x)
        const same = (x - ax) * (bx - x) + (y - ay) * (by - y) > 0
        if (Math.abs(cross) > 1e-9 || !same) result.push(points[i])
    }
    result.push(points[points.length - 1])
    return result
}

// the points of a tooth from (0, 0) to (1, 0), or null for the classic one
export function toothPoints(tooth, count = SAMPLES) {
    if (!tooth || !usesFormula(tooth)) return null
    try {
        const points = sample(UNIT, { len: 1, ...tooth }, count).map(([x, y]) => [
            Math.min(MAX_TOOTH, Math.max(-MAX_TOOTH, x)),
            Math.min(MAX_TOOTH, Math.max(-MAX_TOOTH, y)),
        ])
        // the line must go on from one segment to the next
        points[0] = [0, 0]
        points[count] = [1, 0]
        return straighten(points)
    } catch {
        return null // the editor shows the message from toothError
    }
}

// The ring number `k` of the Koch method: ring 0 is the snowflake, the others are
// copies inside it. A copy is smaller by `kochScale` and has one level less, so
// its details keep about the same size.
function kochRing(params, k) {
    const levels = Math.max(1, levelsOf(params.kochDepth) - k)
    const count = Math.min(SAMPLES, Math.max(3, Math.floor(TOOTH_SEGMENTS ** (1 / levels))))
    const scale = Math.min(0.9, Math.max(0.3, params.kochScale ?? 0.6))
    return koch({ depth: levels, radius: params.length * scale ** k, tooth: toothPoints(params.kochTooth, count) })
}

const kochOf = (params) => kochRing(params, 0)

// A shape made of fills only has no line to carry the loop. The neck goes up the
// vertical axis from just inside the highest edge of a fill to the middle of the
// lower wall of the ring, so the loop is never left hanging in the air.
function fillNeck(params, top) {
    if (!params.loopEnabled) return []
    const { offset, drop } = loopGeometry(params)
    const width = lineWidth(params.thickness)
    // the highest place where the axis crosses the edge of a fill
    let high = Infinity
    for (const polygon of snowflakeFills(params))
        for (let i = 0; i < polygon.length; i++) {
            const [ax, ay] = polygon[i]
            const [bx, by] = polygon[(i + 1) % polygon.length]
            if (ax === bx || (ax > 0) === (bx > 0)) continue
            high = Math.min(high, ay + ((by - ay) * (0 - ax)) / (bx - ax))
        }
    const from = Math.max(0, (Number.isFinite(high) ? -high : top) - Math.max(width, 1.5))
    const end = top + offset - drop
    return end > from ? [{ start: from, points: [[0, -from], [0, -end]], width }] : []
}

// The rings, the spokes that hold them together and the neck to the loop
function kochStrokes(params) {
    // the filled triangles can stand alone, without the line around them
    if (kochFilled(params) && params.kochOutline === false) return fillNeck(params, kochOf(params).top)
    const { points, top, corner, arrival } = kochOf(params)
    const width = lineWidth(params.thickness)
    const rings = Math.min(MAX_RINGS, Math.max(1, Math.round(params.kochRings ?? 1)))
    const strokes = []
    for (let k = 0; k < rings; k++) {
        const twist = (k * (params.kochTwist ?? 0) * Math.PI) / 180
        const ring = (k ? kochRing(params, k).points : points).map(([x, y]) => (twist ? toArm(twist, x, y) : [x, y]))
        // the line goes once more over its first segment, so the ends do not leave
        // a notch at the tip where they meet
        strokes.push({ start: 0, points: [...ring, ring[1]], width })
    }
    // three lines through the centre cross every ring, whatever its twist
    if (params.kochSpokes && rings > 1)
        for (const degrees of [-90, -30, 30]) {
            const [x, y] = [corner * Math.cos((degrees * Math.PI) / 180), corner * Math.sin((degrees * Math.PI) / 180)]
            strokes.push({ start: 0, points: [[x, y], [-x, -y]], width })
        }
    if (params.loopEnabled) {
        const { offset, drop } = loopGeometry(params)
        const end = top + offset - drop
        // the neck starts at the top corner, which the line reaches half way round
        if (end > corner) strokes.push({ start: arrival, points: [[0, -corner], [0, -end]], width })
    }
    return strokes
}

// With a fixed pattern the crystal is worked out for the diameter `photoPattern` and
// then shrunk or stretched to the real one, lines and all: a small ornament keeps
// the ridges of a big one, with lines thinner than the printable minimum.
export const photoScale = (params) =>
    params.photoFixed && params.photoPattern > 0 ? (params.length * 2) / params.photoPattern : 1

// the width of the lines of the traced crystal as they are drawn and printed, mm
export const photoWidth = (params) => lineWidth(params.thickness) * photoScale(params)

export function photoOf(params) {
    const k = photoScale(params)
    const { outline, lines, top, bridges } = photo({
        crystal: params.photoCrystal, radius: params.length / k, rays: armCount(params), outline: params.photoOutline,
        terms: params.photoTerms, detail: params.photoDetail, join: params.photoJoin !== false, width: lineWidth(params.thickness),
    })
    if (k === 1) return { outline, lines, top, bridges }
    const sized = (points) => points.map(([x, y]) => [x * k, y * k])
    return { outline: outline.map(sized), lines: lines.map(sized), top: top * k, bridges }
}

// The outline, the ridges inside it and the neck to the loop
function photoStrokes(params) {
    const { outline, lines, top } = photoOf(params)
    const width = photoWidth(params)
    // the rim of the crystal and of its holes
    const strokes = outline.map((points) => ({ start: 0, points, width }))
    // a ridge grows from its end that is nearer to the centre
    for (const points of lines) {
        const from = points.map(([x, y]) => Math.hypot(x, y))
        strokes.push({ start: Math.min(...from), points: from[0] <= from[1] ? points : [points[1], points[0]], width })
    }
    if (params.loopEnabled) {
        const { offset, drop } = loopGeometry(params)
        // The neck joins the loop to the crystal: it starts inside the outline and ends
        // in the middle of the lower wall of the ring, never in its hole. It carries the
        // ornament, so it is never thinner than the printable minimum.
        const neck = lineWidth(params.thickness)
        const from = Math.max(0, top - Math.max(neck, 1.5))
        const end = top + offset - drop
        if (end > from) strokes.push({ start: from, points: [[0, -from], [0, -end]], width: neck })
    }
    return strokes
}

function crystalOf(params) {
    const width = lineWidth(params.thickness)
    // a big crystal needs longer links, or it takes too many particles
    const step = Math.max(width * 1.4, params.length / 20)
    return crystal({
        seed: params.seed,
        stickiness: params.stickiness,
        arms: armCount(params),
        step,
        // the outermost particle and half a line make up the radius
        radius: Math.max(step, params.length - step),
    })
}

function crystalStrokes(params) {
    const { lines, step, top } = crystalOf(params)
    const width = lineWidth(params.thickness)
    const strokes = []
    const seen = new Set()
    for (let arm = 0; arm < armCount(params); arm++) {
        const angle = (arm * params.rotationStep * Math.PI) / 180 - Math.PI / 2
        for (const { depth, points } of lines) {
            const turned = points.map(([x, y]) => toArm(angle, x, y))
            // lines on a mirror axis come twice
            const key = turned.flat().map((v) => v.toFixed(3)).join()
            if (seen.has(key)) continue
            seen.add(key)
            strokes.push({ start: depth * step, points: turned, width })
        }
    }
    // the loop may sit above the crystal: a straight neck reaches up to it
    if (params.loopEnabled) {
        const { offset, drop } = loopGeometry(params)
        const end = generatedTop(params) + offset - drop
        if (end > top)
            strokes.push({ start: top, points: [[0, -top], [0, -end]], width })
    }
    return strokes
}

// how high the crystal or the Koch snowflake reaches above its centre
function generatedTop(params) {
    if (isKoch(params)) return kochOf(params).top
    if (isLSystem(params)) return lsystemOf(params).top
    if (isReiter(params)) return reiterOf(params).top
    if (isPhoto(params)) return photoOf(params).top
    const { lines } = crystalOf(params)
    let top = 0
    for (let arm = 0; arm < armCount(params); arm++) {
        const angle = (arm * params.rotationStep * Math.PI) / 180 - Math.PI / 2
        for (const { points } of lines)
            for (const [x, y] of points) top = Math.max(top, -toArm(angle, x, y)[1])
    }
    return top
}

// how far the arm with the loop reaches from the centre
export function armReach(params) {
    if (isKoch(params)) return Math.max(params.length, kochOf(params).reach)
    if (isLSystem(params)) return Math.max(params.length, lsystemOf(params).reach)
    if (isReiter(params) || isPhoto(params)) return params.length
    if (isCrystal(params)) return Math.max(params.length, crystalOf(params).reach)
    return Math.max(params.length, ...stemPoints(params).map(([x, y]) => Math.hypot(x, y)))
}

export function armCount(params) {
    const count = Math.round(360 / params.rotationStep)
    return Number.isNaN(count) ? 1 : Math.min(72, Math.max(1, count))
}

// Every line of the snowflake as { points, width }. The first arm points up
// and carries the loop; y grows downwards, as on the screen.
export function snowflakeStrokes(params) {
    if (isReiter(params)) return fillNeck(params, reiterOf(params).top)
    if (isKoch(params)) return kochStrokes(params)
    if (isPhoto(params)) return photoStrokes(params)
    if (isLSystem(params)) return lsystemStrokes(params)
    if (isCrystal(params)) return crystalStrokes(params)
    const step = (params.rotationStep * Math.PI) / 180
    const strokes = []
    const stem = stemPoints(params)
    for (let arm = 0; arm < armCount(params); arm++) {
        const angle = arm * step - Math.PI / 2
        let line = stem
        if (arm === 0 && params.loopEnabled) {
            // the stem may have to grow to reach the ring
            const neck = loopGeometry(params).stemLength - params.length
            if (neck > 0) {
                const end = stemAt(stem, 1)
                const top = [end.x + neck * Math.cos(end.angle), end.y + neck * Math.sin(end.angle)]
                line = stem.length > 2 ? [...stem, top] : [stem[0], top]
            }
        }
        strokes.push({
            start: 0, // how far from the centre along the stem the line begins
            points: line.map(([x, y]) => toArm(angle, x, y)),
            width: lineWidth(params.thickness * params.stemThickness),
        })
        for (const branch of params.branches) {
            const root = stemAt(stem, branch.dist)
            const [sx, sy] = toArm(angle, root.x, root.y)
            const local = branchPoints(params, branch)
            const spread = (branch.angle * Math.PI) / 180
            // the two sides of a branch are mirror images across the stem
            for (const side of [-1, 1]) {
                const a = angle + root.angle + side * spread
                const points = local.map(([x, y]) => [
                    sx + x * Math.cos(a) + side * y * Math.sin(a),
                    sy + x * Math.sin(a) - side * y * Math.cos(a),
                ])
                const width = lineWidth(params.thickness * branch.thickness)
                strokes.push({ start: branch.dist * pathLength(stem), points, width })
            }
        }
    }
    return strokes
}

// centre, sizes and outlines of the hanger loop, or null
export function loopRing(params) {
    if (!params.loopEnabled) return null
    const { offset, outerR, innerR } = loopGeometry(params)
    let x = 0
    let y
    if (isGenerated(params)) {
        x = isLSystem(params) ? lsystemOf(params).topX : 0
        y = -(generatedTop(params) + offset)
    }
    else {
        const end = stemAt(stemPoints(params), 1)
        ;[x, y] = toArm(
            -Math.PI / 2,
            end.x + offset * Math.cos(end.angle),
            end.y + offset * Math.sin(end.angle)
        )
    }
    return {
        x,
        y,
        outerR,
        innerR,
        outer: loopOutline(params.loopShape, x, y, outerR),
        inner: loopOutline(params.loopShape, x, y, innerR),
    }
}
