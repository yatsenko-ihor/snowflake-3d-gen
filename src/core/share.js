// The model as a JSON file, to pass to another computer. A file may come from
// anyone, so every value is checked before it is used.
import { limits, MAX_BRANCHES } from './editor.js'
import { loopShapes } from './loop.js'
import { MAX_DEPTH, MAX_RULES, MAX_TEXT } from './lsystem.js'
import { PHOTO_OUTLINES, PHOTO_RANGES, photoCrystals } from './photo.js'
import { makeBranch, makeParams } from './presets.js'
import { REITER_RULES } from './reiter.js'

const FORMAT = 'snowflake-lab'
const MAX_FORMULA = 500

const ranges = {
    length: [10, 1000],
    height: [0.8, 200],
    thickness: [1.2, 50],
    stemThickness: [0.1, 50],
    rotationStep: [5, 360],
    stickiness: [0.05, 1],
    kochDepth: [1, 4],
    kochRings: [1, 6],
    kochScale: [0.3, 0.9],
    kochTwist: [-180, 180],
    kochFillShift: [10, 50],
    kochFillDepth: [0, 3],
    reiterAlpha: [0.5, 2.5],
    reiterBeta: [0.2, 0.95],
    reiterGamma: [0, 100],
    reiterGrid: [12, 60],
    ...PHOTO_RANGES,
    photoPattern: [20, 2000],
    loopRadius: [1.5, 100],
    loopOffset: [0, 500],
    seed: [0, 4294967295],
}

const number = (value, [min, max], fallback) =>
    Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback

const oneOf = (value, options, fallback) => (options.includes(value) ? value : fallback)

const formulaOf = ({ mode, formula } = {}) => ({
    mode: oneOf(mode, ['line', 'param', 'y=f(x)'], 'line'),
    formula: typeof formula === 'string' ? formula.slice(0, MAX_FORMULA) : '',
})

function readBranch(source) {
    const branch = makeBranch([35, 0.3, 0.5])
    for (const key of ['angle', 'len', 'dist', 'thickness'])
        branch[key] = number(source?.[key], limits[key], branch[key])
    return Object.assign(branch, formulaOf(source ?? {}))
}

function readLSystem(source) {
    const base = makeParams().lsystem
    const text = (value, fallback, max) => (typeof value === 'string' ? value.slice(0, max) : fallback)
    return {
        axiom: text(source?.axiom, base.axiom, MAX_TEXT),
        rules: text(source?.rules, base.rules, MAX_RULES * (MAX_TEXT + 4)),
        angle: number(source?.angle, [1, 360], base.angle),
        heading: number(source?.heading, [-360, 360], base.heading),
        depth: Math.round(number(source?.depth, [1, MAX_DEPTH], base.depth)),
    }
}

export function serialize(params) {
    // drafts and the typing state belong to the editor, not to the model
    const bare = ({ drafts, auto, ...rest }) => rest
    const model = {
        ...params,
        stem: bare(params.stem),
        kochTooth: bare(params.kochTooth ?? {}),
        branches: params.branches.map(bare),
    }
    return JSON.stringify({ format: FORMAT, version: 1, params: model }, null, 2) + '\n'
}

// the parameters from the text of a file; throws if it is not a model
export function parseModel(text) {
    const data = JSON.parse(text)
    const source = data?.params
    if (data?.format !== FORMAT || !Array.isArray(source?.branches) || !source.branches.length)
        throw new Error('not a snowflake model')

    const params = makeParams()
    for (const [key, range] of Object.entries(ranges))
        params[key] = number(source[key], range, params[key])
    params.seed = Math.round(params.seed)
    params.kochDepth = Math.round(params.kochDepth)
    params.kochRings = Math.round(params.kochRings)
    params.kochFillDepth = Math.round(params.kochFillDepth)
    params.reiterGrid = Math.round(params.reiterGrid)
    params.photoTerms = Math.round(params.photoTerms)
    params.photoDetail = Math.round(params.photoDetail)
    params.photoCrystal = oneOf(source.photoCrystal, photoCrystals, photoCrystals[0])
    params.photoOutline = oneOf(source.photoOutline, PHOTO_OUTLINES, 'sharp')
    params.photoJoin = source.photoJoin !== false
    params.photoFixed = source.photoFixed === true
    params.kochSpokes = source.kochSpokes === true
    params.kochFill = source.kochFill === true
    params.kochOutline = source.kochOutline !== false
    params.kochFillKind = oneOf(source.kochFillKind, ['triangles', 'solid'], 'triangles')
    params.kochInvert = source.kochInvert === true
    params.reiterRule = oneOf(source.reiterRule, REITER_RULES, 'water')
    params.method = oneOf(source.method, ['branches', 'dla', 'koch', 'lsystem', 'reiter', 'photo'], 'branches')
    params.loopEnabled = source.loopEnabled !== false
    params.loopShape = oneOf(source.loopShape, loopShapes, 'circle')
    if (/^#[0-9a-f]{6}$/i.test(source.color)) params.color = source.color
    params.stem = { len: 1, ...formulaOf(source.stem ?? {}) }
    params.kochTooth = formulaOf(source.kochTooth ?? {})
    params.lsystem = readLSystem(source.lsystem)
    params.branches = source.branches.slice(0, MAX_BRANCHES).map(readBranch)
    return params
}
