// Editing operations on the parameters. No DOM here.
import { formulas, makeBranch, makeParams } from './presets.js'

export const MAX_BRANCHES = 12

export const limits = {
    angle: [0, 90],
    len: [0.05, 1],
    dist: [0, 1],
    thickness: [0.1, 3],
}

const round = (value) => Math.round(value * 100) / 100
export const clamp = (value, [min, max]) => round(Math.min(max, Math.max(min, value)))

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

// every mode remembers its own text
export function setMode(branch, mode) {
    branch.drafts ??= {}
    if (branch.mode !== 'line') branch.drafts[branch.mode] = branch.formula
    if (mode !== 'line')
        branch.formula =
            branch.drafts[mode] ?? formulas[mode === 'param' ? 'leaf' : 'wave'][1]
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
    const [mode, formula] = formulas[name]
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

// (x, y) is the mouse in model units; the handles sit on the arm that points up
export function dragBranch(params, branch, handle, x, y) {
    if (handle === 'root') {
        branch.dist = clamp(-y / params.length, limits.dist)
        return
    }
    const dx = Math.abs(x)
    const dy = -params.length * branch.dist - y
    branch.angle = Math.round(clamp((Math.atan2(dx, dy) * 180) / Math.PI, limits.angle))
    branch.len = clamp(Math.hypot(dx, dy) / params.length, limits.len)
}

export function randomParams(random = Math.random) {
    const between = (min, max) => round(min + random() * (max - min))
    const count = 2 + Math.floor(random() * 3)
    const params = makeParams()
    params.thickness = 2 + Math.floor(random() * 4)
    params.branches = Array.from({ length: count }, (_, i) =>
        makeBranch([
            Math.round(between(25, 70)),
            between(0.15, 0.45),
            between((i + 0.5) / (count + 1), (i + 1) / (count + 1)),
        ])
    )
    return params
}
