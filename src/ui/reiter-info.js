// The "i" popup of the Reiter method: how the ice grows, what the three numbers
// do, and the Packard rules, each with pictures made by the same simulation
import { t } from '../core/i18n.js'
import { reiter } from '../core/reiter.js'
import { openTabDialog } from './tab-dialog.js'

const BASE = { alpha: 1, beta: 0.5, gamma: 5, grid: 22, rule: 'water' }

// the crystal at the moment `part` (0..1) of its growth
function picture(own, part = 1, caption = '') {
    const { cells, steps } = reiter({ ...BASE, ...own, gamma: (own.gamma ?? BASE.gamma) / 10000, radius: 46 })
    const now = part * steps
    const path = cells
        .filter(({ at }) => at <= now)
        .map(({ polygon }) => `M${polygon.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`)
        .join('')
    return `<figure><svg viewBox="-50 -50 100 100" fill="currentColor" stroke="currentColor" stroke-width="0.2" aria-hidden="true"><path d="${path}"/></svg>
        <figcaption>${caption}</figcaption></figure>`
}

const row = (items) => `<div class="lsi-steps">${items.join('')}</div>`

function basics() {
    const step = (part) => picture({}, part, `${t('reiStep')} ${Math.round(part * reiter({ ...BASE, gamma: BASE.gamma / 10000, radius: 46 }).steps)}`)
    return `<p>${t('reiterInfo1')}</p>
        <h3>${t('reiStepsTitle')}</h3>
        ${row([0.15, 0.35, 0.65, 1].map(step))}
        <p>${t('reiterInfo3')}</p>`
}

function numbers() {
    return `<p>${t('reiterInfo2')}</p>
        <h3>${t('reiterBeta')}</h3>
        <p>${t('reiBeta')}</p>
        ${row([0.4, 0.6, 0.8].map((beta) => picture({ beta, gamma: 1 }, 1, `${t('reiterBeta')}: ${beta}`)))}
        <h3>${t('reiterGamma')}</h3>
        <p>${t('reiGamma')}</p>
        ${row([1, 5, 50].map((gamma) => picture({ gamma, beta: 0.45 }, 1, `${t('reiterGamma')}: ${gamma}`)))}
        <p><button type="button" data-use="fern">${t('lsiTry')}: ${t('ri_fern')}</button></p>`
}

function packard() {
    return `<p>${t('reiPackard1')}</p>
        ${row(['one', 'odd'].map((rule) => picture({ rule }, 1, t(`rule_${rule}`))))}
        <p>${t('reiPackard2')}</p>`
}

export const reiterInfoTabs = { basics, numbers, packard }

export const openReiterInfo = (use) =>
    openTabDialog({ title: 'reiterInfoTitle', prefix: 'rei', tabs: reiterInfoTabs, wiki: 'reiterWiki', wikiUrl: 'reiterWikiUrl', use })
