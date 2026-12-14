// The shape of the snowflake. The canvas, the previews and both exports use it.
// All lengths are millimetres.
import { loopGeometry } from './loop.js'

const SAMPLES = 24

// thinner lines do not print well
export const MIN_WIDTH = 1.2
const lineWidth = (width) => Math.max(MIN_WIDTH, width)

export const branchLength = (params, branch) => params.length * branch.len

// 'param' returns [x, y] for t in 0..1, 'y=f(x)' returns y for x in 0..blen
function compile(mode, formula) {
    return mode === 'param'
        ? new Function('t', 'L', 'blen', `return [${formula}]`)
        : new Function('x', 'L', 'blen', `const t = x / blen; return [${formula}]`)
}

// Points of one branch in its own frame: x along the branch, y to its side.
// Throws if the formula does not work.
function sample(params, branch) {
    const blen = branchLength(params, branch)
    const f = compile(branch.mode, branch.formula)
    return Array.from({ length: SAMPLES + 1 }, (_, i) => {
        const t = i / SAMPLES
        let point
        if (branch.mode === 'param') point = f(t, params.length, blen)
        else {
            const y = f(t * blen, params.length, blen)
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

export function armCount(params) {
    const count = Math.round(360 / params.rotationStep)
    return Number.isNaN(count) ? 1 : Math.min(72, Math.max(1, count))
}

// Every line of the snowflake as { points, width }. The first arm points up
// and carries the loop; y grows downwards, as on the screen.
export function snowflakeStrokes(params) {
    const step = (params.rotationStep * Math.PI) / 180
    const strokes = []
    for (let arm = 0; arm < armCount(params); arm++) {
        const angle = arm * step - Math.PI / 2
        const ex = Math.cos(angle)
        const ey = Math.sin(angle)
        const stem =
            arm === 0 && params.loopEnabled
                ? loopGeometry(params).stemLength
                : params.length
        strokes.push({
            points: [[0, 0], [stem * ex, stem * ey]],
            width: lineWidth(params.thickness * params.stemThickness),
        })
        for (const branch of params.branches) {
            const sx = params.length * branch.dist * ex
            const sy = params.length * branch.dist * ey
            const local = branchPoints(params, branch)
            const spread = (branch.angle * Math.PI) / 180
            // the two sides of a branch are mirror images across the arm
            for (const side of [-1, 1]) {
                const a = angle + side * spread
                const points = local.map(([x, y]) => [
                    sx + x * Math.cos(a) + side * y * Math.sin(a),
                    sy + x * Math.sin(a) - side * y * Math.cos(a),
                ])
                strokes.push({ points, width: lineWidth(params.thickness * branch.thickness) })
            }
        }
    }
    return strokes
}

// width and height of the whole ornament
export function modelSize(params) {
    const xs = []
    const ys = []
    for (const { points, width } of snowflakeStrokes(params))
        for (const [x, y] of points) {
            xs.push(x - width / 2, x + width / 2)
            ys.push(y - width / 2, y + width / 2)
        }
    const ring = loopRing(params)
    if (ring) {
        xs.push(ring.x - ring.outerR, ring.x + ring.outerR)
        ys.push(ring.y - ring.outerR, ring.y + ring.outerR)
    }
    const span = (values) => Math.max(...values) - Math.min(...values)
    return [span(xs), span(ys)]
}

// centre and radii of the hanger ring, or null
export function loopRing(params) {
    if (!params.loopEnabled) return null
    const { offset, outerR, innerR } = loopGeometry(params)
    return { x: 0, y: -(params.length + offset), outerR, innerR }
}
