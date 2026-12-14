// The "i" popup of the formula field: what a formula is, with drawn examples
import { branchPoints } from '../core/geometry.js'
import { t } from '../core/i18n.js'
import { icon } from '../core/icons.js'
import { helpExamples } from '../core/presets.js'

const LENGTH = 100 // the size of an example branch in its picture

// the curve over a dashed x axis, with a dot where the branch starts
function picture(mode, formula) {
    const points = branchPoints({ length: LENGTH }, { len: 1, mode, formula })
    // wide enough for the usual curves, wider if a curve leaves that box
    const xs = [-12, 118, ...points.map(([x]) => x - 6), ...points.map(([x]) => x + 6)]
    const ys = [-62, 62, ...points.map(([, y]) => -y - 6), ...points.map(([, y]) => -y + 6)]
    const [left, top] = [Math.min(...xs), Math.min(...ys)]
    return `<svg viewBox="${left} ${top} ${Math.max(...xs) - left} ${Math.max(...ys) - top}" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">
        <path d="M-6 0H112" stroke-width="1" stroke-dasharray="4 4" opacity="0.5"/>
        <polyline points="${points.map(([x, y]) => `${x},${-y}`).join(' ')}" stroke-width="3"/>
        <circle cx="${points[0][0]}" cy="${-points[0][1]}" r="4" fill="currentColor" stroke="none"/>
    </svg>`
}

const axes = () => `<svg class="axes" viewBox="0 0 220 90" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
    <path d="M20 70H190M182 65l8 5-8 5M20 70V15M15 23l5-8 5 8"/>
    <path d="M20 70C60 20 110 80 160 35" stroke-width="3"/>
    <circle cx="20" cy="70" r="4" fill="currentColor" stroke="none"/>
    <text x="196" y="74" fill="currentColor" stroke="none">x</text>
    <text x="28" y="20" fill="currentColor" stroke="none">y</text>
</svg>`

function content() {
    const examples = helpExamples.map(
        ([name, mode, formula], i) => `<button type="button" data-try="${i}">
            ${picture(mode, formula)}<b>${t(name)}</b><small>${mode}</small><code>${formula}</code></button>`)
    const variables = ['x', 't', 'L', 'blen'].map(
        (name) => `<dt><code>${name}</code></dt><dd>${t(`var_${name}`)}</dd>`)
    return `<header><h2>${t('helpTitle')}</h2>
            <button type="button" data-close aria-label="${t('close')}">${icon('close')}</button></header>
        <p>${t('helpIntro')}</p>
        ${axes()}
        <ul><li><code>y=f(x)</code> ${t('helpFunction')}</li><li><code>param</code> ${t('helpParam')}</li></ul>
        <dl>${variables.join('')}</dl>
        <p>${t('helpMath')} <code>Math.sin</code>, <code>Math.cos</code>, <code>Math.abs</code>, <code>Math.PI</code>, <code>**</code></p>
        <h3>${t('helpTry')}</h3>
        <div class="help-examples">${examples.join('')}</div>`
}

// opens the popup; `use(mode, formula)` is called for a chosen example
export function openFormulaHelp(use) {
    const dialog = document.createElement('dialog')
    dialog.className = 'formula-help'
    dialog.innerHTML = content()
    dialog.addEventListener('click', (e) => {
        const example = e.target.closest('[data-try]')
        if (example) {
            const [, mode, formula] = helpExamples[example.dataset.try]
            use(mode, formula)
        }
        // a click on the dialog itself is a click on the backdrop around it
        if (example || e.target === dialog || e.target.closest('[data-close]')) dialog.close()
    })
    dialog.addEventListener('close', () => dialog.remove())
    document.body.append(dialog)
    dialog.showModal()
}
