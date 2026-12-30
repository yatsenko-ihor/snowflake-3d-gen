// The app's own line icons, 24x24, drawn with the current text colour
const paths = {
    logo: 'M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5M3 10.5l3.4-.9L5.5 6.2M21 13.5l-3.4.9.9 3.4M3 13.5l3.4.9-.9 3.4M21 10.5l-3.4-.9.9-3.4',
    snow: 'M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M10 4.5l2 2 2-2M10 19.5l2-2 2 2',
    tree: 'M12 3l5 7h-3l4 6H6l4-6H7zM12 16v5',
    dice: 'M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01',
    reset: 'M4 4v6h6M5 15a8 8 0 101-8l-2 3',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    close: 'M6 6l12 12M18 6L6 18',
    up: 'M12 19V5M6 11l6-6 6 6',
    down: 'M12 5v14M6 13l6 6 6-6',
    chevronUp: 'M6 15l6-6 6 6',
    chevronDown: 'M6 9l6 6 6-6',
    chevronLeft: 'M15 6l-6 6 6 6',
    chevronRight: 'M9 6l6 6-6 6',
    fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    rotate: 'M20 12a8 8 0 11-3-6.2M20 3v4h-4',
    download: 'M12 3v12M7 10l5 5 5-5M4 20h16',
    upload: 'M12 15V3M7 8l5-5 5 5M4 20h16',
    user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 20c0-4 4-6 8-6s8 2 8 6',
    edit: 'M4 20l4-1L19 8a2 2 0 00-3-3L5 16zM14 7l3 3',
    square: 'M5 5h14v14H5z',
    cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
    copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
    play: 'M7 4l13 8-13 8z',
    stop: 'M6 6h12v12H6z',
    info: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v6M12 7.5h.01',
}

export const iconNames = Object.keys(paths)
export const iconPath = (name) => paths[name]

export const icon = (name) =>
    `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`

// fills every [data-icon] placeholder of the static markup
export function drawIcons(root = document) {
    for (const element of root.querySelectorAll('[data-icon]'))
        element.innerHTML = icon(element.dataset.icon)
}
