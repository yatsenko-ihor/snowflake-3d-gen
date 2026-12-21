// A dialog with tabs, shared by the "i" popups that have examples. `tabs` is
// { id: () => html }; the titles are the keys `${prefix}Tab_${id}`. A button with
// data-use="name" calls `use(name)` and closes the dialog.
import { t } from '../core/i18n.js'
import { icon } from '../core/icons.js'

export const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

export function openTabDialog({ title, prefix, tabs, wiki, wikiUrl, use }) {
    const dialog = document.createElement('dialog')
    dialog.className = 'formula-help'
    const ids = Object.keys(tabs)
    dialog.innerHTML = `<header><h2>${escape(t(title))}</h2>
            <button type="button" data-close aria-label="${t('close')}">${icon('close')}</button></header>
        <div class="info-tabs" role="tablist">${ids
            .map((id, i) => `<button type="button" role="tab" data-tab="${id}" aria-pressed="${i === 0}">${t(`${prefix}Tab_${id}`)}</button>`)
            .join('')}</div>
        ${ids.map((id, i) => `<section data-panel="${id}" ${i ? 'hidden' : ''}>${tabs[id]()}</section>`).join('')}
        <p><a href="${escape(t(wikiUrl))}" target="_blank" rel="noopener noreferrer">${escape(t(wiki))}</a></p>`
    dialog.addEventListener('click', (e) => {
        const tab = e.target.closest('[data-tab]')
        if (tab) {
            for (const other of dialog.querySelectorAll('[data-tab]')) other.setAttribute('aria-pressed', other === tab)
            for (const panel of dialog.querySelectorAll('[data-panel]')) panel.hidden = panel.dataset.panel !== tab.dataset.tab
            return
        }
        const example = e.target.closest('[data-use]')
        if (example) use?.(example.dataset.use)
        // a click on the dialog itself is a click on the backdrop around it
        if (example || e.target === dialog || e.target.closest('[data-close]')) dialog.close()
    })
    dialog.addEventListener('close', () => dialog.remove())
    document.body.append(dialog)
    dialog.showModal()
}
