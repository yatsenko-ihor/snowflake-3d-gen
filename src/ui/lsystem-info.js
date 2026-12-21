// The "i" popup of the L-system: the commands with pictures and two worked
// examples. The pictures are drawn by the same turtle as the snowflake, so they
// cannot disagree with it.
import { expand, lsystem, parseRules } from '../core/lsystem.js'
import { t } from '../core/i18n.js'
import { icon } from '../core/icons.js'
import { lsystems, systemOf } from '../core/presets.js'

const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

// a drawing of a system, with a dot where the turtle starts
function picture(system, { depth = 0, width = 3 } = {}) {
    const { strokes } = lsystem({ heading: 0, angle: 60, ...system, depth, radius: 46 })
    const lines = strokes.map(
        ({ points }) => `<polyline points="${points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}"/>`)
    const [x, y] = strokes[0]?.points[0] ?? [0, 0]
    return `<svg viewBox="-56 -56 112 112" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        ${lines.join('')}<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${width * 1.3}" fill="currentColor" stroke="none"/></svg>`
}

// the text after `depth` steps, shortened if it is long
function textAt(system, depth) {
    const { text } = expand(system.axiom, parseRules(system.rules).rules, depth)
    return text.length > 64 ? `${text.slice(0, 60)}...` : text
}

const steps = (system, depths, width) => `<div class="lsi-steps">${depths
    .map((depth) => `<figure>${picture(system, { depth, width })}<figcaption>${t('lDepth')} ${depth}</figcaption></figure>`)
    .join('')}</div>`

function basics() {
    const row = (picture_, code, key) => `${picture_}<div><code>${code}</code> ${t(key)}</div>`
    const demo = (axiom) => picture({ axiom, rules: '' })
    const table = [
        row(demo('F'), 'F  G', 'lsiDraw'),
        row(demo('FfF'), 'f', 'lsiMove'),
        row(demo('F+F'), '+', 'lsiLeft'),
        row(demo('F-F'), '-', 'lsiRight'),
        row(demo('F[+F]F'), '[  ]', 'lsiBranch'),
    ]
    return `<p>${t('lsystemInfo1')}</p>
        <h3>${t('lsiCommands')}</h3>
        <div class="lsi-table">${table.join('')}</div>
        <p>${t('lsiTurnBack')} <code>|</code></p>
        <p>${t('lsiOther')}</p>
        <h3>${t('lsiAngleTitle')}</h3>
        <p>${t('lsiAngle')}</p>
        <div class="lsi-steps">
            <figure>${picture({ axiom: 'F+F+F+F', rules: '', angle: 90, heading: 90 })}<figcaption>F+F+F+F, 90</figcaption></figure>
            <figure>${picture({ axiom: 'F++F++F', rules: '', angle: 60, heading: 60 })}<figcaption>F++F++F, 60</figcaption></figure>
            <figure>${picture({ axiom: 'F+F+F+F+F+F', rules: '', angle: 60, heading: 0 })}<figcaption>F+F+F+F+F+F, 60</figcaption></figure>
        </div>
        <p>${t('lsystemInfo4')}</p>`
}

const tryButton = (name) => `<button type="button" data-use="${name}">${t('lsiTry')}: ${t(`ls_${name}`)}</button>`

function kochExample() {
    const koch = systemOf(lsystems.koch)
    return `<p>${t('lsiKoch1')} <code>${koch.axiom}</code></p>
        ${steps({ ...koch, rules: '' }, [0], 3)}
        <h3>${t('lsiRuleTitle')}</h3>
        <p><code>F=F+F--F+F</code></p>
        <p>${t('lsiKoch2')}</p>
        <div class="lsi-steps">
            <figure>${picture({ axiom: 'F', rules: '', angle: 60, heading: 0 })}<figcaption>${t('lsiWas')}: F</figcaption></figure>
            <figure>${picture({ axiom: 'F+F--F+F', rules: '', angle: 60, heading: 0 })}<figcaption>${t('lsiBecame')}: F+F--F+F</figcaption></figure>
        </div>
        <h3>${t('lsiStepsTitle')}</h3>
        <p>${t('lsiKoch3')}</p>
        ${steps(koch, [0, 1, 2, 3], 2.4)}
        <p>${tryButton('koch')}</p>`
}

function dragonExample() {
    const dragon = systemOf(lsystems.dragon)
    const strings = [0, 1, 2].map((depth) => `<li>${t('lDepth')} ${depth}: <code>${escape(textAt(dragon, depth))}</code></li>`)
    return `<p>${t('lsiDragon1')} <code>${dragon.axiom}</code></p>
        <p><code>X=X+YF+</code><br><code>Y=-FX-Y</code></p>
        <p>${t('lsiDragon2')}</p>
        <ul>${strings.join('')}</ul>
        <h3>${t('lsiStepsTitle')}</h3>
        <p>${t('lsiDragon3')}</p>
        ${steps(dragon, [1, 2, 3, 4, 6, 10], 2.2)}
        <p>${tryButton('dragon')}</p>`
}

export const lsystemInfoTabs = { basics: basics, koch: kochExample, dragon: dragonExample }

// opens the popup; `use(name)` is called for the button of an example
export function openLSystemInfo(use) {
    const dialog = document.createElement('dialog')
    dialog.className = 'formula-help'
    const ids = Object.keys(lsystemInfoTabs)
    dialog.innerHTML = `<header><h2>${escape(t('lsystemInfoTitle'))}</h2>
            <button type="button" data-close aria-label="${t('close')}">${icon('close')}</button></header>
        <div class="info-tabs" role="tablist">${ids
            .map((id, i) => `<button type="button" role="tab" data-tab="${id}" aria-pressed="${i === 0}">${t(`lsiTab_${id}`)}</button>`)
            .join('')}</div>
        ${ids.map((id, i) => `<section data-panel="${id}" ${i ? 'hidden' : ''}>${lsystemInfoTabs[id]()}</section>`).join('')}
        <p><a href="${escape(t('lsystemWikiUrl'))}" target="_blank" rel="noopener noreferrer">${escape(t('lsystemWiki'))}</a></p>`
    dialog.addEventListener('click', (e) => {
        const tab = e.target.closest('[data-tab]')
        if (tab) {
            for (const other of dialog.querySelectorAll('[data-tab]')) other.setAttribute('aria-pressed', other === tab)
            for (const panel of dialog.querySelectorAll('[data-panel]')) panel.hidden = panel.dataset.panel !== tab.dataset.tab
            return
        }
        const example = e.target.closest('[data-use]')
        if (example) use(example.dataset.use)
        // a click on the dialog itself is a click on the backdrop around it
        if (example || e.target === dialog || e.target.closest('[data-close]')) dialog.close()
    })
    dialog.addEventListener('close', () => dialog.remove())
    document.body.append(dialog)
    dialog.showModal()
}
