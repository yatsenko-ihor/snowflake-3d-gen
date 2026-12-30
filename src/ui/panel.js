// The parameters panel: three tabs over the shared state
import {
    addBranch, applyToAll, clamp, limits, moveBranch, randomParams, rotationStepFor,
    MAX_RAYS, removeBranch, setExample, setFormula, setMode, stemDefaults, withShape,
} from '../core/editor.js'
import {
    armCount, branchPoints, formulaError, isCrystal, isGenerated, isKoch, isLSystem, isPhoto, isReiter, lsystemInfo, MIN_WIDTH,
    photoWidth, snowflakeFills, snowflakeStrokes, toothError, toothPoints,
} from '../core/geometry.js'
import { lsystem, MAX_DEPTH } from '../core/lsystem.js'
import { PHOTO_OUTLINES, PHOTO_RANGES, photoSetOf, photoSets } from '../core/photo.js'
import { GAMMA_UNIT, REITER_RANGES } from '../core/reiter.js'
import { t } from '../core/i18n.js'
import { icon } from '../core/icons.js'
import { loopOutline, loopShapes } from '../core/loop.js'
import { modelSize } from '../core/polygons.js'
import {
    crystals, formulas, kochExamples, lsystems, makeParams, presets, reiters, systemOf, toothDefaults, toothFormulas,
} from '../core/presets.js'
import { openFormulaHelp } from './formula-help.js'
import { openInfo } from './info.js'
import { openLSystemInfo } from './lsystem-info.js'
import { openPhotoInfo } from './photo-info.js'
import { pictures } from './photo-pictures.js'
import { openReiterInfo } from './reiter-info.js'

// [slider min, slider max, step]; branch values are also clamped to `limits`
const fields = {
    angle: [...limits.angle, 1],
    len: [...limits.len, 0.01],
    dist: [...limits.dist, 0.01],
    branchThickness: [...limits.thickness, 0.1],
    diameter: [40, 300, 5],
    thickness: [MIN_WIDTH, 6, 0.1],
    height: [1, 10, 0.5],
    stemThickness: [0.1, 3, 0.1],
    rayCount: [1, 24, 1],
    stickiness: [0.05, 1, 0.05],
    kochDepth: [1, 4, 1],
    kochRings: [1, 6, 1],
    kochScale: [0.3, 0.9, 0.05],
    kochTwist: [-90, 90, 5],
    kochFillShift: [10, 50, 1],
    kochFillDepth: [0, 3, 1],
    reiterAlpha: [...REITER_RANGES.reiterAlpha, 0.05],
    reiterBeta: [...REITER_RANGES.reiterBeta, 0.01],
    reiterGamma: [...REITER_RANGES.reiterGamma, 1],
    reiterGrid: [...REITER_RANGES.reiterGrid, 1],
    photoTerms: [...PHOTO_RANGES.photoTerms, 1],
    photoDetail: [...PHOTO_RANGES.photoDetail, 5],
    photoPattern: [40, 400, 10],
    lAngle: [1, 180, 1],
    lHeading: [-180, 180, 5],
    lDepth: [1, MAX_DEPTH, 1],
    loopRadius: [2, 12, 0.5],
    loopOffset: [0, 15, 0.5],
}
// the number box accepts more than the slider, down to these values
const minimum = { diameter: 20, thickness: MIN_WIDTH, height: 0.8, stemThickness: 0.1, rayCount: 1, stickiness: 0.05, kochDepth: 1, kochRings: 1, kochScale: 0.3, kochTwist: -180, kochFillShift: 10, kochFillDepth: 0, loopRadius: 1.5, loopOffset: 0 }
// the numbers of the L-system: [key in params.lsystem, smallest, largest]
const lsystemKeys = { lAngle: ['angle', 1, 360], lHeading: ['heading', -360, 360], lDepth: ['depth', 1, MAX_DEPTH] }
const branchKeys = { angle: 'angle', len: 'len', dist: 'dist', branchThickness: 'thickness' }

const pressed = (on) => `aria-pressed="${on}"`
const button = (attrs, key) => `<button type="button" ${attrs}>${t(key)}</button>`

function row(key, value) {
    const [min, max, step] = fields[key]
    return `<div class="field"><span>${t(key)}</span><div>
        <button type="button" data-step="${-step}" aria-label="${t(key)} -">${icon('minus')}</button>
        <input type="range" data-field="${key}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${t(key)}">
        <button type="button" data-step="${step}" aria-label="${t(key)} +">${icon('plus')}</button>
        <input type="number" data-field="${key}" step="${step}" value="${value}" aria-label="${t(key)}">
    </div></div>`
}

const sizeText = (params) =>
    t('size').replace('{size}', modelSize(params).map(Math.round).join(' × '))

function thumbnail(strokes, box, width, fills = []) {
    const area = fills
        .flatMap((fill) => [fill, ...(fill.holes ?? [])])
        .map((ring) => `M${ring.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`)
        .join('')
    const lines = strokes
        .map((s) => `<polyline points="${s.points.join(' ')}" stroke-width="${width ?? s.width}"/>`)
        .join('')
    const filled = area ? `<path d="${area}" fill="currentColor" fill-rule="evenodd" stroke="none"/>` : ''
    return `<svg viewBox="${box}" fill="none" stroke="currentColor" stroke-linecap="round">${filled}${lines}</svg>`
}

function shapesTab() {
    const cards = Object.keys(presets).map((name) => {
        const strokes = snowflakeStrokes({ ...makeParams(name), loopEnabled: false })
        return `<button type="button" data-preset="${name}">${thumbnail(strokes, '-58 -58 116 116')}${t(name)}</button>`
    })
    return `<div class="cards">${cards.join('')}</div>
        <div class="pair">
            <button type="button" data-random>${icon('dice')}${t('random')}</button>
            <button type="button" data-reset>${icon('reset')}${t('reset')}</button></div>`
}

function errorText(params, branch) {
    const error = isKoch(params) ? toothError(branch) : formulaError(params, branch)
    if (!error) return ''
    const variables = branch.mode === 'param' ? 't, L, blen, Math.*' : 'x, t, L, blen, Math.*'
    return t(error.key).replace('{detail}', error.detail).replace('{variables}', variables)
}

// the stem examples: the closed shapes would lead back to the centre
const stemExamples = ['wave', 'arc', 'hook', 'zigzag']

function formulaEditor(params, branch, names) {
    const size = 100
    const examples = names.map((name) => {
        const [mode, formula] = formulas[name]
        const sample = { len: size / params.length, mode, formula }
        const points = branchPoints(params, sample)
        const box = `${-size * 0.15} ${-size * 0.55} ${size * 1.3} ${size * 1.1}`
        return `<button type="button" data-example="${name}">${thumbnail([{ points }], box, 3)}${t(name)}</button>`
    })
    return `<div class="hint-row">
            <p class="hint">${t(branch.mode === 'param' ? 'hintParam' : 'hintFunction')}</p>
            <button type="button" data-help title="${t('helpTitle')}" aria-label="${t('helpTitle')}">${icon('info')}</button>
        </div>
        <textarea data-formula spellcheck="false" autocapitalize="off" aria-label="${t('formula')}"></textarea>
        <p class="error" role="status"></p>
        <p class="hint">${t('examples')}</p>
        <div class="cards small">${examples.join('')}</div>`
}

function modeChoice(target, lineKey = 'line') {
    const modes = [['line', t(lineKey)], ['param', 'param'], ['y=f(x)', 'y=f(x)']].map(
        ([mode, name]) => `<button type="button" data-mode="${mode}" ${pressed(target.mode === mode)}>${name}</button>`)
    return `<div class="field"><span>${t('mode')}</span><div class="choice">${modes.join('')}</div></div>`
}

function branchTab({ params, selected }) {
    const branch = params.branches[selected]
    const chips = params.branches.map((_, i) =>
        `<button type="button" data-branch="${i}" ${pressed(i === selected)}>${i + 1}</button>`)
    const action = (attrs, key, name) =>
        `<button type="button" ${attrs} title="${t(key)}" aria-label="${t(key)}">${icon(name)}</button>`
    return `<div class="chips">${chips.join('')}
            ${action('data-add', 'addBranch', 'plus')}${action('data-remove', 'removeBranch', 'close')}
            ${action('data-move="-1"', 'moveUp', 'up')}${action('data-move="1"', 'moveDown', 'down')}</div>
        ${row('angle', branch.angle)}${row('len', branch.len)}${row('dist', branch.dist)}
        ${row('branchThickness', branch.thickness)}
        ${modeChoice(branch)}
        ${formulaEditor(params, branch, Object.keys(formulas))}
        ${button('data-all class="wide"', 'applyAll')}`
}

function crystalTab({ params }) {
    const cards = Object.entries(crystals).map(([name, own]) => {
        const strokes = snowflakeStrokes({ ...params, ...own, loopEnabled: false, length: 50 })
        return `<button type="button" data-crystal-example="${name}">${thumbnail(strokes, '-58 -58 116 116', 1.4)}${t(`cr_${name}`)}</button>`
    })
    return `<div class="hint-row">
            <p class="hint">${t('crystalHint')}</p>
            <button type="button" data-info="crystal" title="${t('crystalInfoTitle')}" aria-label="${t('crystalInfoTitle')}">${icon('info')}</button>
        </div>
        <div class="cards">${cards.join('')}</div>
        <div class="pair">
            <button type="button" data-crystal>${icon('dice')}${t('newCrystal')}</button>
            <button type="button" data-reset>${icon('reset')}${t('reset')}</button></div>
        ${row('stickiness', params.stickiness)}
        ${row('diameter', params.length * 2)}${row('thickness', params.thickness)}`
}

// a tooth is drawn along a segment of length 1, the outside is up
function toothEditor(params) {
    const examples = Object.entries(toothFormulas).map(([name, [mode, formula]]) => {
        const points = toothPoints({ mode, formula }, 24).map(([x, y]) => [x, -y])
        return `<button type="button" data-example="${name}">${thumbnail([{ points }], '-0.1 -0.6 1.2 1', 0.05)}${t(name)}</button>`
    })
    return `<h3>${t('tooth')}</h3>
        ${modeChoice(params.kochTooth, 'toothClassic')}
        <p class="hint">${t('toothHint')}</p>
        <textarea data-formula spellcheck="false" autocapitalize="off" aria-label="${t('tooth')}"></textarea>
        <p class="error" role="status"></p>
        <p class="hint">${t('examples')}</p>
        <div class="cards small">${examples.join('')}</div>`
}

function kochTab({ params }) {
    const cards = Object.entries(kochExamples).map(([name, own]) => {
        const sample = { ...params, ...own, loopEnabled: false, length: 50 }
        return `<button type="button" data-koch-example="${name}">${thumbnail(snowflakeStrokes(sample), '-58 -58 116 116', 1.4, snowflakeFills(sample))}${t(`ko_${name}`)}</button>`
    })
    return `<p class="hint">${t('kochHint')}</p>
        <div class="cards">${cards.join('')}</div>
        <div class="pair">
            <button type="button" data-reset>${icon('reset')}${t('reset')}</button></div>
        ${row('kochDepth', params.kochDepth)}
        ${row('kochRings', params.kochRings)}${row('kochScale', params.kochScale)}${row('kochTwist', params.kochTwist)}
        <div class="field"><span>${t('kochSpokes')}</span><div class="choice">
            <button type="button" data-spokes="1" ${pressed(params.kochSpokes)}>${t('loopOn')}</button>
            <button type="button" data-spokes="0" ${pressed(!params.kochSpokes)}>${t('loopOff')}</button></div></div>
        <div class="field"><span>${t('kochFill')}</span><div class="choice">
            ${[['off', !params.kochFill], ['solid', params.kochFill && params.kochFillKind === 'solid'], ['triangles', params.kochFill && params.kochFillKind !== 'solid']]
                .map(([kind, on]) => `<button type="button" data-fill="${kind}" ${pressed(on)}>${t(`fill_${kind}`)}</button>`).join('')}</div></div>
        ${params.kochFill && params.kochFillKind !== 'solid' ? `${row('kochFillShift', params.kochFillShift)}${row('kochFillDepth', params.kochFillDepth ?? 0)}
        <div class="field"><span>${t('kochInvert')}</span><div class="choice">
            <button type="button" data-invert="1" ${pressed(params.kochInvert)}>${t('loopOn')}</button>
            <button type="button" data-invert="0" ${pressed(!params.kochInvert)}>${t('loopOff')}</button></div></div>
        <div class="field"><span>${t('kochOutline')}</span><div class="choice">
            <button type="button" data-outline="1" ${pressed(params.kochOutline !== false)}>${t('loopOn')}</button>
            <button type="button" data-outline="0" ${pressed(params.kochOutline === false)}>${t('loopOff')}</button></div></div>
        <p class="hint">${t('kochFillHint')}</p>` : params.kochFill ? `<div class="field"><span>${t('kochOutline')}</span><div class="choice">
            <button type="button" data-outline="1" ${pressed(params.kochOutline !== false)}>${t('loopOn')}</button>
            <button type="button" data-outline="0" ${pressed(params.kochOutline === false)}>${t('loopOff')}</button></div></div>` : ''}
        ${row('diameter', params.length * 2)}${row('thickness', params.thickness)}
        ${toothEditor(params)}`
}

function reiterTab({ params }) {
    const cards = params.reiterRule !== 'water' ? [] : Object.entries(reiters).map(([name, own]) => {
        const fills = snowflakeFills({ ...params, method: 'reiter', reiterAlpha: own.alpha, reiterBeta: own.beta, reiterGamma: own.gamma * GAMMA_UNIT, reiterGrid: 24, length: 50 })
        const path = fills
            .flatMap((fill) => [fill, ...fill.holes])
            .map((ring) => `M${ring.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`)
            .join('')
        return `<button type="button" data-reiter="${name}"><svg viewBox="-56 -56 112 112" fill="currentColor"><path fill-rule="evenodd" d="${path}"/></svg>${t(`ri_${name}`)}</button>`
    })
    return `<div class="hint-row">
            <p class="hint">${t('reiterHint')}</p>
            <button type="button" data-info="reiter" title="${t('reiterInfoTitle')}" aria-label="${t('reiterInfoTitle')}">${icon('info')}</button>
        </div>
        <div class="cards">${cards.join('')}</div>
        <div class="field"><span>${t('reiterRule')}</span><div class="choice">${['water', 'one', 'odd'].map((rule) =>
            `<button type="button" data-rule="${rule}" ${pressed(params.reiterRule === rule)}>${t(`rule_${rule}`)}</button>`).join('')}</div></div>
        ${params.reiterRule === 'water' ? `${row('reiterAlpha', params.reiterAlpha)}${row('reiterBeta', params.reiterBeta)}
        ${row('reiterGamma', params.reiterGamma)}` : `<p class="hint">${t(`ruleHint_${params.reiterRule}`)}</p>`}
        ${row('reiterGrid', params.reiterGrid)}${row('rayCount', armCount(params))}
        ${row('diameter', params.length * 2)}`
}

// how wide the lines of a scaled pattern really are: thin ones need a thin nozzle
const photoWidthText = (params) =>
    t('photoFixedHint').replace('{width}', photoWidth(params).toFixed(2)).replace('{size}', Math.round(params.photoPattern))

// crystals traced from a photograph: the cards, the kind of outline and what to keep for a print
function photoTab({ params }) {
    const set = photoSetOf(params.photoCrystal)
    const chips = Object.keys(photoSets).map((name) =>
        `<button type="button" data-photo-set="${name}" ${pressed(name === set)}>${t(`phset_${name}`)}</button>`)
    const cards = photoSets[set].map((name, i) => {
        // every line of the photograph: the card shows the crystal, not one way to print it
        const strokes = snowflakeStrokes({ ...params, method: 'photo', photoCrystal: name, photoOutline: 'sharp', photoDetail: 100, photoJoin: false, photoFixed: false, rotationStep: 60, loopEnabled: false, length: 50 })
        return `<button type="button" data-photo="${name}" ${pressed(params.photoCrystal === name)}>${thumbnail(strokes, '-56 -56 112 112', 1.2)}${t(i ? `ph_small${i}` : 'ph_big')}</button>`
    })
    const smooth = params.photoOutline === 'fourier'
    return `<div class="hint-row">
            <p class="hint">${t('photoHint')}</p>
            <button type="button" data-info="photo" title="${t('photoInfoTitle')}" aria-label="${t('photoInfoTitle')}">${icon('info')}</button>
        </div>
        <div class="choice sets">${chips.join('')}</div>
        <div class="cards">${cards.join('')}</div>
        <div class="field"><span>${t('photoOutline')}</span><div class="choice">${PHOTO_OUTLINES.map((kind) =>
            `<button type="button" data-photo-outline="${kind}" ${pressed((params.photoOutline ?? 'sharp') === kind)}>${t(`photoOutline_${kind}`)}</button>`).join('')}</div></div>
        ${smooth ? `${row('photoTerms', params.photoTerms)}<p class="hint">${t('photoFourierHint')}</p>` : ''}
        ${row('photoDetail', params.photoDetail)}
        <div class="field"><span>${t('photoJoin')}</span><div class="choice">
            <button type="button" data-photo-join="1" ${pressed(params.photoJoin !== false)}>${t('loopOn')}</button>
            <button type="button" data-photo-join="0" ${pressed(params.photoJoin === false)}>${t('loopOff')}</button></div></div>
        <p class="hint">${t(params.photoJoin === false ? 'photoLooseHint' : 'photoJoinHint')}</p>
        <div class="field"><span>${t('photoFixed')}</span><div class="choice">
            <button type="button" data-photo-fixed="1" ${pressed(params.photoFixed === true)}>${t('loopOn')}</button>
            <button type="button" data-photo-fixed="0" ${pressed(params.photoFixed !== true)}>${t('loopOff')}</button></div></div>
        ${params.photoFixed ? `${row('photoPattern', params.photoPattern)}
        <p class="hint" data-photo-width>${photoWidthText(params)}</p>` : `<p class="hint">${t('photoFixedOffHint')}</p>`}
        ${row('rayCount', armCount(params))}
        ${row('diameter', params.length * 2)}${row('thickness', params.thickness)}`
}

// the texts of the L-system, as the editor shows them
function lsystemMessages(params) {
    const info = lsystemInfo(params)
    const error = [info.errors.length ? t('lsErrorRule').replace('{detail}', info.errors[0]) : '']
    if (!info.segments) error.push(t('lsEmpty'))
    const note = info.segments && info.limited ? t('lsLimited').replace('{depth}', info.depth) : ''
    return { error: error.filter(Boolean).join(' '), note }
}

function lsystemTab({ params }) {
    const cards = Object.keys(lsystems).map((name) => {
        const { strokes } = lsystem({ ...lsystems[name], radius: 50 })
        return `<button type="button" data-lsystem="${name}">${thumbnail(strokes, '-56 -56 112 112', 1.6)}${t(`ls_${name}`)}</button>`
    })
    const { error, note } = lsystemMessages(params)
    return `<div class="hint-row">
            <p class="hint">${t('lsystemHint')}</p>
            <button type="button" data-info="lsystem" title="${t('lsystemInfoTitle')}" aria-label="${t('lsystemInfoTitle')}">${icon('info')}</button>
        </div>
        <div class="cards">${cards.join('')}</div>
        <div class="field"><div class="label-row"><span>${t('lsAxiom')}</span>
            <button type="button" data-info="lsystem" title="${t('lsystemInfoTitle')}" aria-label="${t('lsystemInfoTitle')}">${icon('info')}</button></div>
            <input type="text" data-ls="axiom" class="wide-input" spellcheck="false" autocapitalize="off" maxlength="200" aria-label="${t('lsAxiom')}"></div>
        <div class="field"><div class="label-row"><span>${t('lsRules')}</span>
            <button type="button" data-info="lsystem" title="${t('lsystemInfoTitle')}" aria-label="${t('lsystemInfoTitle')}">${icon('info')}</button></div>
            <textarea data-ls="rules" spellcheck="false" autocapitalize="off" aria-label="${t('lsRules')}"></textarea></div>
        <p class="error" role="status" data-ls-error>${error}</p>
        <p class="hint" role="status" data-ls-note>${note}</p>
        ${row('lAngle', params.lsystem.angle)}${row('lHeading', params.lsystem.heading)}${row('lDepth', params.lsystem.depth)}
        ${row('diameter', params.length * 2)}${row('thickness', params.thickness)}`
}

function loopShapeChoice(params) {
    const options = loopShapes.map((name) => {
        const points = loopOutline(name, 0, 0, 5).join(' ')
        const current = (params.loopShape ?? 'circle') === name
        return `<button type="button" data-loop-shape="${name}" ${pressed(current)} title="${t(name)}" aria-label="${t(name)}">
            <svg viewBox="-11 -11 22 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="${points}"/></svg></button>`
    })
    return `<div class="field"><span>${t('loopShape')}</span><div class="choice shapes">${options.join('')}</div></div>`
}

function detailsTab({ params }) {
    const generated = isGenerated(params)
    // the stem belongs to the branches method only
    const stem = generated ? '' : `<h3>${t('stem')}</h3>
        ${modeChoice(params.stem)}
        ${formulaEditor(params, params.stem, stemExamples)}`
    return `<h3>${t('arm')}</h3>
        ${row('diameter', params.length * 2)}${isReiter(params) ? '' : row('thickness', params.thickness)}
        ${generated ? '' : row('stemThickness', params.stemThickness)}${generated && !isCrystal(params) && !isReiter(params) && !isPhoto(params) ? '' : row('rayCount', armCount(params))}
        <div class="field"><span>${t('color')}</span><div><input type="color" data-color value="${params.color}" aria-label="${t('color')}"></div></div>
        ${stem}
        <h3>${t('loop')}</h3>
        <div class="choice">
            <button type="button" data-loop="1" ${pressed(params.loopEnabled)}>${t('loopOn')}</button>
            <button type="button" data-loop="0" ${pressed(!params.loopEnabled)}>${t('loopOff')}</button>
        </div>
        ${loopShapeChoice(params)}
        ${row('loopRadius', params.loopRadius)}${row('loopOffset', params.loopOffset)}
        <h3>${t('print')}</h3>
        ${row('height', params.height)}
        <p class="hint model-size">${sizeText(params)}</p>`
}

const tabs = { shape: ['shapes', shapesTab], branch: ['branches', branchTab], details: ['details', detailsTab] }
const crystalTabs = { shape: ['crystal', crystalTab], details: tabs.details }
const kochTabs = { shape: ['kochTab', kochTab], details: tabs.details }
const reiterTabs = { shape: ['reiterTab', reiterTab], details: tabs.details }
const lsystemTabs = { shape: ['lsystem', lsystemTab], details: tabs.details }
const photoTabs = { shape: ['photoTab', photoTab], details: tabs.details }
const tabsOf = (params) =>
    isPhoto(params) ? photoTabs : isReiter(params) ? reiterTabs : isLSystem(params) ? lsystemTabs : isKoch(params) ? kochTabs : isCrystal(params) ? crystalTabs : tabs

function methodChoice(params) {
    const options = [['branches', 'rays'], ['dla', 'crystal'], ['koch', 'koch'], ['lsystem', 'lsystem'], ['reiter', 'reiter'], ['photo', 'photo']].map(
        ([method, key]) => `<button type="button" data-method="${method}" ${pressed(params.method === method)}>${t(key)}</button>`)
    return `<div class="choice method">${options.join('')}</div>`
}

export function createPanel(element, state) {
    let scroll = 0

    // whose formula the open tab edits
    function edited() {
        if (isKoch(state.params)) return state.params.kochTooth
        return state.tab === 'details' ? state.params.stem : state.params.branches[state.selected]
    }

    function render() {
        const focus = focusSelector()
        const body = element.querySelector('.panel-body')
        scroll = body?.scrollTop ?? scroll
        const shown = tabsOf(state.params)
        if (!shown[state.tab]) state.tab = 'shape'
        const names = Object.entries(shown).map(([id, [key]]) =>
            `<button type="button" role="tab" data-tab="${id}" ${pressed(state.tab === id)}>${t(key)}</button>`)
        element.classList.toggle('collapsed', state.collapsed)
        element.dataset.tab = state.tab
        element.innerHTML = `${methodChoice(state.params)}<div class="tabs">${names.join('')}
                <button type="button" class="collapse" data-collapse aria-label="${t('controls')}" aria-expanded="${!state.collapsed}">${icon(state.collapsed ? 'chevronUp' : 'chevronDown')}</button></div>
            <div class="panel-body">${shown[state.tab][1](state)}</div>`
        for (const field of element.querySelectorAll('[data-ls]')) field.value = state.params.lsystem[field.dataset.ls]
        const textarea = element.querySelector('[data-formula]')
        if (textarea) {
            textarea.value = edited().formula
            element.querySelector('.error').textContent = errorText(state.params, edited())
        }
        element.querySelector('.panel-body').scrollTop = scroll
        if (focus) element.querySelector(focus)?.focus({ preventScroll: true })
    }

    // returns the value as it was stored
    function setField(key, value) {
        const branchKey = branchKeys[key]
        if (branchKey) {
            const branch = state.params.branches[state.selected]
            return (branch[branchKey] = clamp(value, limits[branchKey]))
        }
        if (lsystemKeys[key]) {
            const [name, min, max] = lsystemKeys[key]
            const stored = Math.min(max, Math.max(min, name === 'depth' ? Math.round(value) : value))
            return (state.params.lsystem[name] = stored)
        }
        let stored = Math.max(minimum[key] ?? 0, value)
        if (REITER_RANGES[key]) {
            stored = clamp(value, REITER_RANGES[key])
            if (key === 'reiterGrid' || key === 'reiterGamma') stored = Math.round(stored)
        }
        if (PHOTO_RANGES[key]) stored = Math.round(clamp(value, PHOTO_RANGES[key]))
        if (key === 'photoPattern') stored = Math.min(2000, Math.max(20, Math.round(stored)))
        if (key === 'stickiness') stored = Math.min(1, stored)
        if (key === 'kochDepth') stored = Math.min(4, Math.round(stored))
        if (key === 'kochRings') stored = Math.min(6, Math.round(stored))
        if (key === 'kochScale') stored = Math.min(0.9, stored)
        if (key === 'kochTwist') stored = Math.min(180, stored)
        if (key === 'kochFillDepth') stored = Math.min(3, Math.round(stored))
        if (key === 'kochFillShift') stored = Math.min(50, Math.round(stored))
        if (key === 'rayCount') {
            stored = Math.min(MAX_RAYS, Math.round(stored))
            state.params.rotationStep = rotationStepFor(stored)
            return stored
        }
        if (key === 'diameter') state.params.length = stored / 2
        else state.params[key] = stored
        return stored
    }

    // the messages under the fields of the L-system follow what is typed
    function updateLSystemMessages() {
        const error = element.querySelector('[data-ls-error]')
        if (!error) return
        const { error: text, note } = lsystemMessages(state.params)
        error.textContent = text
        element.querySelector('[data-ls-note]').textContent = note
    }

    function getField(key) {
        if (lsystemKeys[key]) return state.params.lsystem[lsystemKeys[key][0]]
        if (branchKeys[key]) return state.params.branches[state.selected][branchKeys[key]]
        if (key === 'rayCount') return armCount(state.params)
        return key === 'diameter' ? state.params.length * 2 : state.params[key]
    }

    function updateSize() {
        const line = element.querySelector('.model-size')
        if (line) line.textContent = sizeText(state.params)
    }

    // a finished edit shows what was stored, not what was typed
    element.addEventListener('change', (e) => {
        const input = e.target
        if (!input.dataset.field) return
        const key = input.dataset.field
        const stored = input.value === '' ? getField(key) : setField(key, Number(input.value))
        for (const other of input.parentElement.querySelectorAll('[data-field]'))
            other.value = stored
        updateSize()
        updateLSystemMessages()
    })

    // the panel is rebuilt as a whole, so put the keyboard focus back
    function focusSelector() {
        const active = document.activeElement
        if (!element.contains(active) || active.tagName !== 'BUTTON') return null
        const data = [...active.attributes].filter((a) => a.name.startsWith('data-'))
        if (!data.length) return null
        return 'button' + data.map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join('')
    }

    element.addEventListener('input', (e) => {
        const input = e.target
        const branch = edited()
        if (input.matches('[data-ls]')) {
            state.params.lsystem[input.dataset.ls] = input.value
            updateLSystemMessages()
        } else if (input.matches('[data-formula]')) {
            setFormula(branch, input.value)
            // no re-render: the cursor stays in the text
            for (const b of element.querySelectorAll('[data-mode]'))
                b.setAttribute('aria-pressed', b.dataset.mode === branch.mode)
            element.querySelector('.error').textContent = errorText(state.params, branch)
        } else if (input.matches('[data-color]')) {
            state.params.color = input.value
        } else if (input.dataset.field && input.value !== '') {
            setField(input.dataset.field, Number(input.value))
            for (const other of input.parentElement.querySelectorAll('[data-field]'))
                if (other !== input) other.value = input.value
            updateSize()
            updateLSystemMessages()
        }
    })

    element.addEventListener('click', (e) => {
        const target = e.target.closest('button')
        if (!target) return
        const d = target.dataset
        const { params, selected } = state
        if (d.info === 'lsystem') {
            openLSystemInfo((name) => {
                params.lsystem = systemOf(lsystems[name])
                params.thickness = lsystems[name].thickness
                render()
            })
            return
        }
        if (d.info === 'reiter') {
            openReiterInfo((name) => {
                const own = reiters[name]
                Object.assign(params, { reiterRule: 'water', reiterAlpha: own.alpha, reiterBeta: own.beta, reiterGamma: own.gamma * GAMMA_UNIT })
                render()
            })
            return
        }
        if (d.info === 'photo') {
            openPhotoInfo(pictures, (name) => {
                params.photoCrystal = photoSets[name][0]
                render()
            }, photoSetOf(params.photoCrystal))
            return
        }
        if (d.info) {
            openInfo(d.info)
            return
        }
        if ('help' in d) {
            const chosen = edited()
            openFormulaHelp((mode, formula) => {
                Object.assign(chosen, { mode, formula, auto: false })
                render()
            })
            return
        }
        if (d.step) {
            const number = target.parentElement.querySelector('input[type="number"]')
            number.value = Math.round((Number(number.value) + Number(d.step)) * 100) / 100
            number.dispatchEvent(new Event('change', { bubbles: true }))
            return
        }
        if ('collapse' in d) state.collapsed = !state.collapsed
        else if (d.tab) {
            state.tab = d.tab
            state.collapsed = false
            scroll = 0
            element.querySelector('.panel-body').scrollTop = 0
        } else if (d.preset) state.replace(withShape(params, makeParams(d.preset)))
        else if ('random' in d) state.replace(withShape(params, randomParams()))
        else if ('reset' in d) state.replace({ ...makeParams(), method: params.method })
        else if (d.method) params.method = d.method
        else if (d.kochExample) Object.assign(params, kochExamples[d.kochExample])
        else if (d.crystalExample) Object.assign(params, crystals[d.crystalExample])
        else if ('crystal' in d) params.seed = 1 + Math.floor(Math.random() * 1e9)
        else if (d.branch) state.selected = Number(d.branch)
        else if ('add' in d) state.selected = addBranch(params)
        else if ('remove' in d) state.selected = removeBranch(params, selected)
        else if (d.move) moveBranch(params, selected, Number(d.move))
        else if (d.mode) setMode(edited(), d.mode, isKoch(params) ? toothDefaults : state.tab === 'details' ? stemDefaults : undefined)
        else if (d.example) setExample(edited(), d.example)
        else if ('all' in d) applyToAll(params, selected)
        else if (d.lsystem) {
            params.lsystem = systemOf(lsystems[d.lsystem])
            params.thickness = lsystems[d.lsystem].thickness
        }
        else if (d.photoSet) {
            params.photoCrystal = photoSets[d.photoSet][0]
            params.thickness = MIN_WIDTH
        }
        else if (d.photo) {
            params.photoCrystal = d.photo
            // thin lines keep more of the ridges apart
            params.thickness = MIN_WIDTH
        }
        else if (d.photoOutline) params.photoOutline = d.photoOutline
        else if (d.photoJoin) params.photoJoin = d.photoJoin === '1'
        else if (d.photoFixed) params.photoFixed = d.photoFixed === '1'
        else if (d.rule) params.reiterRule = d.rule
        else if (d.reiter) {
            const own = reiters[d.reiter]
            Object.assign(params, { reiterRule: 'water', reiterAlpha: own.alpha, reiterBeta: own.beta, reiterGamma: own.gamma * GAMMA_UNIT })
        }
        else if (d.fill) {
            params.kochFill = d.fill !== 'off'
            if (params.kochFill) params.kochFillKind = d.fill
        }
        else if (d.invert) params.kochInvert = d.invert === '1'
        else if (d.outline) params.kochOutline = d.outline === '1'
        else if (d.spokes) params.kochSpokes = d.spokes === '1'
        else if (d.loop) params.loopEnabled = d.loop === '1'
        else if (d.loopShape) params.loopShape = d.loopShape
        render()
    })

    document.addEventListener('languagechange', render)
    render()
    return render
}
