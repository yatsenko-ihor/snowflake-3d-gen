// The three screens under the common header: editor, 2D preview, 3D preview
import { t } from '../core/i18n.js'
import { holesOf } from '../core/holes.js'
import { highlightSCAD } from '../core/highlight.js'
import { generateSCAD } from '../core/openscad.js'
import { bounds, generatePolygons, growthPieces } from '../core/polygons.js'
import { createViewer } from './viewer3d.js'

const $ = (id) => document.getElementById(id)

function svgPreview(polygons) {
    const [minX, minY, maxX, maxY] = bounds(polygons)
    const [width, height] = [maxX - minX, maxY - minY]
    const pad = width * 0.02
    const outlines = polygons.flatMap((p) => [p, ...holesOf(p)])
    const shapes = outlines
        .map((p) => `<polygon points="${p.join(' ')}"/>`)
        .join('')
    return `<svg viewBox="${minX - pad} ${minY - pad} ${width + 2 * pad} ${height + 2 * pad}"
        fill="none" stroke="currentColor" stroke-width="${width / 600}">${shapes}</svg>`
}

// created on first use: WebGL is not needed until then
function lazyViewer() {
    let viewer = null
    return () => {
        if (viewer) return viewer
        viewer = createViewer($('scad-3d'), $('scad-3d-canvas'))
        bindViewerControls(viewer)
        return viewer
    }
}

function bindViewerControls(viewer) {
    const actions = {
        'zoom-in': () => viewer.zoom(1.25),
        'zoom-out': () => viewer.zoom(0.8),
        fit: () => viewer.fit(),
        front: () => viewer.view('front'),
        angle: () => viewer.view('angle'),
        side: () => viewer.view('side'),
        rotate: () => {
            const on = viewer.toggleRotation()
            document.querySelector('[data-3d="rotate"]').setAttribute('aria-pressed', on)
        },
    }
    for (const button of document.querySelectorAll('[data-3d]'))
        button.addEventListener('click', actions[button.dataset['3d']])

    const material = $('view-material')
    const scene = $('view-scene')
    material.addEventListener('change', () => viewer.setMaterial(material.value))
    scene.addEventListener('change', () => viewer.setScene(scene.value))
    viewer.setMaterial(material.value)
    viewer.setScene(scene.value)

    const keys = {
        '+': 'zoom-in', '=': 'zoom-in', '-': 'zoom-out', 0: 'fit',
        1: 'front', 2: 'angle', 3: 'side', r: 'rotate',
    }
    addEventListener('keydown', (e) => {
        const typing = e.target.closest?.('input, textarea, select')
        const shown = document.body.dataset.screen === '3d'
        if (shown && !typing && !e.ctrlKey && !e.metaKey && keys[e.key])
            actions[keys[e.key]]()
    })
}

export function createScreens(state) {
    const viewer = lazyViewer()

    function refresh() {
        const screen = document.body.dataset.screen
        if (screen === 'edit') return
        $('scad-code').innerHTML = highlightSCAD(generateSCAD(state.params))
        const polygons = generatePolygons(state.params)
        if (screen === '2d') $('scad-visual').innerHTML = svgPreview(polygons)
        else viewer().show(polygons, state.params.height)
    }

    // the loop ring grows last: it is not a stroke, so it is not among the pieces
    function grow(progress) {
        if (document.body.dataset.screen === '3d')
            viewer().grow(progress, () => growthPieces(state.params))
    }

    function show(screen) {
        document.body.dataset.screen = screen
        for (const button of document.querySelectorAll('[data-screen-button]'))
            button.setAttribute('aria-pressed', button.dataset.screenButton === screen)
        refresh()
    }

    for (const button of document.querySelectorAll('[data-screen-button]'))
        button.addEventListener('click', () => show(button.dataset.screenButton))

    $('copy-scad').addEventListener('click', async () => {
        await navigator.clipboard.writeText($('scad-code').textContent)
        const label = $('copy-scad').querySelector('[data-i18n]')
        label.textContent = t('copied')
        setTimeout(() => (label.textContent = t('copy')), 1200)
    })

    // the header height changes with the screen width and the theme; a theme
    // changes only the padding, so the observer has to watch the border box
    const header = document.querySelector('.topbar')
    new ResizeObserver(() =>
        document.documentElement.style.setProperty(
            '--header-bottom',
            `${header.getBoundingClientRect().bottom}px`
        )
    ).observe(header, { box: 'border-box' })

    show('edit')

    return { grow, refresh }
}
