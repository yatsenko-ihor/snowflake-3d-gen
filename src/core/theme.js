// Screen themes. Nothing here changes the exported model.
export const themes = {
    winter: { icon: '❄️', loopColor: '#e9c46a' },
    christmas: { icon: '🎄', loopColor: '#f2c14e' },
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
        const name = document.createElement('span')
        name.dataset.i18n = id
        button.append(`${icon} `, name)
        button.addEventListener('click', () => applyTheme(id))
        switcher.append(button)
    }
    applyTheme(localStorage.getItem(STORAGE_KEY))
}
