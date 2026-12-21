// Editing operations on the parameters. No DOM here.
import { stemAt, stemPoints, toArm } from './geometry.js'
import { formulas, makeBranch, makeParams, toothFormulas } from './presets.js'

export const MAX_BRANCHES = 12

export const limits = {
    angle: [0, 90],
    len: [0.05, 1],
    dist: [0, 1],
    thickness: [0.1, 3],
}

const round = (value) => Math.round(value * 100) / 100
export const clamp = (value, [min, max]) => round(Math.min(max, Math.max(min, value)))

export const MAX_RAYS = 72

// the angle between two rays for a number of rays, 1..72
export const rotationStepFor = (count) => 360 / Math.min(MAX_RAYS, Math.max(1, Math.round(count)))

export function addBranch(params) {
    if (params.branches.length >= MAX_BRANCHES) return params.branches.length - 1
    params.branches.push(makeBranch([35, 0.25, 0.6]))
    return params.branches.length - 1
}

export function removeBranch(params, index) {
    if (params.branches.length <= 1) return index
    params.branches.splice(index, 1)
    return Math.max(0, index - 1)
}

// only the positions trade places, the shapes stay with their numbers
export function moveBranch(params, index, delta) {
    const a = params.branches[index]
    const b = params.branches[index + delta]
    if (b) [a.dist, b.dist] = [b.dist, a.dist]
}

// what a mode shows before the user types: for branches and for the stem
export const branchDefaults = { param: formulas.leaf[1], 'y=f(x)': formulas.wave[1] }
export const stemDefaults = {
    param: 'blen*t, blen*0.17*Math.sin(t*Math.PI)',
    'y=f(x)': formulas.arc[1],
}

// every mode remembers its own text
export function setMode(branch, mode, defaults = branchDefaults) {
    branch.drafts ??= {}
    if (branch.mode !== 'line') branch.drafts[branch.mode] = branch.formula
    if (mode !== 'line')
        branch.formula = branch.drafts[mode] ?? defaults[mode]
    branch.mode = mode
    branch.auto = false
}

// "x, y" has a comma outside brackets; Math.pow(x, 2) does not
function isPair(text) {
    let depth = 0
    for (const char of text) {
        if ('([{'.includes(char)) depth++
        else if (')]}'.includes(char)) depth--
        else if (char === ',' && depth === 0) return true
    }
    return false
}

// Typing into a straight branch switches it to a formula. The mode follows the
// text, keystroke by keystroke, until the user picks a mode.
export function setFormula(branch, text) {
    if (branch.mode === 'line') branch.auto = true
    branch.formula = text
    if (branch.auto)
        branch.mode = /\bt\b/.test(text) && isPair(text) ? 'param' : 'y=f(x)'
}

export function setExample(branch, name) {
    const [mode, formula] = formulas[name] ?? toothFormulas[name]
    Object.assign(branch, { mode, formula, auto: false })
}

// a preset or a random shape keeps the colour, the arm and the loop settings
export function withShape(params, { thickness, branches }) {
    return { ...params, thickness, branches }
}

export function applyToAll(params, index) {
    const { mode, formula } = params.branches[index]
    for (const branch of params.branches) Object.assign(branch, { mode, formula, auto: false })
}

// the point of the stem that is nearest to (x, y), as a fraction of its length
function nearestOnStem(stem, x, y) {
    let best = 0
    let distance = Infinity
    for (let i = 0; i <= 200; i++) {
        const point = stemAt(stem, i / 200)
        const [px, py] = toArm(-Math.PI / 2, point.x, point.y)
        const d = Math.hypot(px - x, py - y)
        if (d < distance) [best, distance] = [i / 200, d]
    }
    return best
}

// (x, y) is the mouse in model units; the handles sit on the arm that points up
export function dragBranch(params, branch, handle, x, y) {
    const stem = stemPoints(params)
    if (handle === 'root') {
        branch.dist = clamp(nearestOnStem(stem, x, y), limits.dist)
        return
    }
    const root = stemAt(stem, branch.dist)
    const [rx, ry] = toArm(-Math.PI / 2, root.x, root.y)
    const [ux, uy] = toArm(-Math.PI / 2, Math.cos(root.angle), Math.sin(root.angle))
    const along = (x - rx) * ux + (y - ry) * uy
    const aside = Math.abs((x - rx) * uy - (y - ry) * ux)
    branch.angle = Math.round(clamp((Math.atan2(aside, along) * 180) / Math.PI, limits.angle))
    branch.len = clamp(Math.hypot(aside, along) / params.length, limits.len)
}

export function randomParams(random = Math.random) {
    const between = (min, max) => round(min + random() * (max - min))
    const count = 2 + Math.floor(random() * 3)
    const params = makeParams()
    params.thickness = between(1.4, 3)
    params.branches = Array.from({ length: count }, (_, i) =>
        makeBranch([
            Math.round(between(25, 70)),
            between(0.15, 0.45),
            between((i + 0.5) / (count + 1), (i + 1) / (count + 1)),
        ])
    )
    return params
}
