// A small "i" popup: a title, a few paragraphs and a link to Wikipedia. The
// texts and the link come from i18n.js, so each language has its own.
import { t } from '../core/i18n.js'
import { icon } from '../core/icons.js'

const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

// `name` is the start of the keys: `<name>InfoTitle`, `<name>Info1`, `<name>Info2`..., `<name>Wiki`, `<name>WikiUrl`
export function openInfo(name) {
    const paragraphs = []
    for (let i = 1; t(`${name}Info${i}`) !== `${name}Info${i}`; i++) paragraphs.push(t(`${name}Info${i}`))
    const dialog = document.createElement('dialog')
    dialog.className = 'formula-help'
    dialog.innerHTML = `<header><h2>${escape(t(`${name}InfoTitle`))}</h2>
            <button type="button" data-close aria-label="${t('close')}">${icon('close')}</button></header>
        ${paragraphs.map((text) => `<p>${escape(text)}</p>`).join('')}
        <p><a href="${escape(t(`${name}WikiUrl`))}" target="_blank" rel="noopener noreferrer">${escape(t(`${name}Wiki`))}</a></p>`
    dialog.addEventListener('click', (e) => {
        // a click on the dialog itself is a click on the backdrop around it
        if (e.target === dialog || e.target.closest('[data-close]')) dialog.close()
    })
    dialog.addEventListener('close', () => dialog.remove())
    document.body.append(dialog)
    dialog.showModal()
}
