import { icon as drawIcon, iconPath } from './icons.js'

// Screen themes. Nothing here changes the exported model.
export const themes = {
    winter: {
        icon: 'snow',
        loopColor: '#e9c46a',
        background: ['#1d2f5c', '#070b1a'],
        favicon: { background: '#111a38', stroke: '#e9c46a' },
    },
    christmas: {
        icon: 'tree',
        loopColor: '#f2c14e',
        background: ['#1c5a41', '#082319'],
        favicon: { background: '#a31d28', stroke: '#f6e7b4' },
    },
}

// the canvas reads the current colours from here
export const theme = { ...themes.winter }

const STORAGE_KEY = 'snowflake-theme'

// the icon of the browser tab: the logo on a rounded square in the colours of the theme
export const faviconSvg = ({ background, stroke }) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">` +
    `<rect width="32" height="32" rx="7" fill="${background}"/>` +
    `<path transform="translate(4 4)" d="${iconPath('logo')}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`

function setIconLink(rel, attributes) {
    document.head.querySelector(`link[data-theme-icon="${rel}${attributes.type ?? ''}"]`)?.remove()
    const link = document.createElement('link')
    Object.assign(link, { rel, ...attributes })
    link.dataset.themeIcon = rel + (attributes.type ?? '')
    document.head.append(link)
}

// Safari has no SVG tab icons: it gets a PNG drawn from the same picture
function showFavicon(id) {
    const url = `data:image/svg+xml,${encodeURIComponent(faviconSvg(themes[id].favicon))}`
    // the icons of the page come from the first theme; the theme's own replace them
    for (const link of document.head.querySelectorAll('link[rel~="icon"]:not([data-theme-icon]), link[rel="apple-touch-icon"]:not([data-theme-icon])'))
        link.remove()
    setIconLink('icon', { type: 'image/svg+xml', href: url })
    const image = new Image()
    image.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 180
        canvas.getContext('2d').drawImage(image, 0, 0, 180, 180)
        // the user may have changed the theme while the picture loaded
        if (document.body.dataset.theme !== id) return
        const png = canvas.toDataURL('image/png')
        setIconLink('icon', { type: 'image/png', sizes: '180x180', href: png })
        setIconLink('apple-touch-icon', { href: png })
    }
    image.src = url
}

function applyTheme(name) {
    const id = themes[name] ? name : 'winter'
    Object.assign(theme, themes[id])
    document.body.dataset.theme = id
    showFavicon(id)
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
