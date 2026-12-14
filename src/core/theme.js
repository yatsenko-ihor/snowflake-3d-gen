import { icon as drawIcon } from './icons.js'

// Screen themes. Nothing here changes the exported model.
export const themes = {
    winter: { icon: 'snow', loopColor: '#e9c46a', background: ['#1d2f5c', '#070b1a'] },
    christmas: { icon: 'tree', loopColor: '#f2c14e', background: ['#1c5a41', '#082319'] },
}

// the canvas reads the current colours from here
export const theme = { ...themes.winter }

const STORAGE_KEY = 'snowflake-theme'

function applyTheme(name) {
    const id = themes[name] ? name : 'winter'
    Object.assign(theme, themes[id])
    document.body.dataset.theme = id
    for (const button of document.querySelectorAll('[data-set-theme]'))
        button.setAttribute('aria-pressed', button.dataset.setTheme === id)
    localStorage.setItem(STORAGE_KEY, id)
}

export function initThemes(switcher) {
    for (const [id, { icon }] of Object.entries(themes)) {
        const button = document.createElement('button')
        button.type = 'button'
        button.dataset.setTheme = id
        button.dataset.i18nLabel = id
        button.innerHTML = drawIcon(icon)
        button.addEventListener('click', () => applyTheme(id))
        switcher.append(button)
    }
    applyTheme(localStorage.getItem(STORAGE_KEY))
}
