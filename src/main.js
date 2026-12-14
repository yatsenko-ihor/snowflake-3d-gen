import './style.css'
import { initThemes } from './core/theme'
import { initLanguages, t } from './core/i18n'
import { startSnowfall } from './ui/snowfall'
import { ctx, clear, sheetQuery } from './core/canvas'
import { createHandles } from './ui/handles'
import { createPanel } from './ui/panel'
import snowflake from './methods/snowflake'
import { generateSCAD } from './core/openscad'
import { generatePolygons } from './core/polygons'
import { polygonsToStl } from './core/model3d'
import { createViewer } from './ui/viewer3d'

initThemes(document.getElementById('theme-switch'))
initLanguages(document.getElementById('lang-switch'))
startSnowfall(document.getElementById('snow'))

// shared by the panel and the drag handles
const state = {
    params: snowflake.params,
    selected: 0,
    tab: 'shape',
    collapsed: sheetQuery.matches, // on a small screen the snowflake comes first
    replace(params) {
        this.params = snowflake.params = params
        this.selected = 0
    },
    changed: () => renderPanel(),
}
const renderPanel = createPanel(document.getElementById('panel'), state)
const drawHandles = createHandles(state)

function frame() {
    const p = state.params
    clear(p.length + p.loopOffset + p.loopRadius + 16)
    snowflake.draw(ctx)
    drawHandles(ctx)
    requestAnimationFrame(frame)
}
frame()

// UI for OpenSCAD render
const btn = document.getElementById('render-scad')
const panel = document.getElementById('scad-panel')
const scadCode = document.getElementById('scad-code')
const copyBtn = document.getElementById('copy-scad')
const downloadScadBtn = document.getElementById('download-scad')
const closeBtn = document.getElementById('close-scad')
const closeTopBtn = document.getElementById('close-scad-top')
const visual = document.getElementById('scad-visual')
const visual3dContainer = document.getElementById('scad-3d')
const visual3dCanvas = document.getElementById('scad-3d-canvas')
const tab2d = document.getElementById('tab-2d')
const tab3d = document.getElementById('tab-3d')

function renderPreviewFromPolygons(polygons) {
    const pad = 10
    let minx = Infinity,
        miny = Infinity,
        maxx = -Infinity,
        maxy = -Infinity
    polygons.forEach((poly) =>
        poly.forEach((p) => {
            minx = Math.min(minx, p[0])
            miny = Math.min(miny, p[1])
            maxx = Math.max(maxx, p[0])
            maxy = Math.max(maxy, p[1])
        })
    )
    if (!isFinite(minx)) {
        visual.innerHTML = `<div style="padding:16px">${t('noPreview')}</div>`
        return
    }
    const w = maxx - minx || 1
    const h = maxy - miny || 1
    const vb = `${minx - pad} ${miny - pad} ${w + pad * 2} ${h + pad * 2}`
    const outlines = polygons.flatMap((p) => (p.hole ? [p, p.hole] : [p]))
    const svgParts = outlines.map((poly) => {
        const points = poly.map((p) => `${p[0]},${p[1]}`).join(' ')
        return `<polygon points="${points}" fill="none" stroke="currentColor" stroke-width="0.8" />`
    })
    visual.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" style="width:100%;height:100%">${svgParts.join(
        ''
    )}</svg>`
}

// created on first use: WebGL is not needed until then
let viewer = null

function render3D(polygons) {
    if (!viewer) {
        viewer = createViewer(visual3dContainer, visual3dCanvas)
        bindViewerControls(viewer)
    }
    viewer.show(polygons)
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

    const material = document.getElementById('view-material')
    const scene = document.getElementById('view-scene')
    material.addEventListener('change', () => viewer.setMaterial(material.value))
    scene.addEventListener('change', () => viewer.setScene(scene.value))
    viewer.setMaterial(material.value)
    viewer.setScene(scene.value)

    const keys = {
        '+': 'zoom-in', '=': 'zoom-in', '-': 'zoom-out', 0: 'fit',
        1: 'front', 2: 'angle', 3: 'side', r: 'rotate',
    }
    addEventListener('keydown', (e) => {
        const open = panel.style.display !== 'none' && visual3dContainer.clientWidth
        const typing = e.target.closest?.('input, textarea, select')
        if (open && !typing && !e.ctrlKey && !e.metaKey && keys[e.key])
            actions[keys[e.key]]()
    })
}

btn?.addEventListener('click', () => {
    scadCode.value = generateSCAD(snowflake.params)
    panel.style.display = 'block'
    const polys = generatePolygons(snowflake.params)
    renderPreviewFromPolygons(polys)
    // also render 3D preview when 3D tab active
    if (tab3d && tab3d.getAttribute('aria-pressed') === 'true') render3D(polys)
})

tab2d?.addEventListener('click', () => {
    tab2d.setAttribute('aria-pressed', 'true')
    tab3d.setAttribute('aria-pressed', 'false')
    document.getElementById('scad-visual').style.display = 'block'
    document.getElementById('scad-3d').style.display = 'none'
})

tab3d?.addEventListener('click', () => {
    tab3d.setAttribute('aria-pressed', 'true')
    tab2d.setAttribute('aria-pressed', 'false')
    document.getElementById('scad-visual').style.display = 'none'
    document.getElementById('scad-3d').style.display = 'block'
    render3D(generatePolygons(snowflake.params))
})

copyBtn?.addEventListener('click', async () => {
    if (!scadCode.value) return
    await navigator.clipboard.writeText(scadCode.value)
    copyBtn.textContent = t('copied')
    setTimeout(() => (copyBtn.textContent = t('copy')), 1200)
})

// Download SCAD file
downloadScadBtn?.addEventListener('click', () => {
    const scad = generateSCAD(snowflake.params)

    const blob = new Blob([scad], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${snowflake.name}.scad`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
})

closeBtn?.addEventListener('click', () => {
    panel.style.display = 'none'
})

closeTopBtn?.addEventListener('click', () => {
    panel.style.display = 'none'
    // restore 2D tab when closing
    tab2d?.setAttribute('aria-pressed', 'true')
    tab3d?.setAttribute('aria-pressed', 'false')
    document.getElementById('scad-visual').style.display = 'block'
    document.getElementById('scad-3d').style.display = 'none'
})

// Panel header buttons mirror top-left actions
document.getElementById('panel-export-stl')?.addEventListener('click', () => {
    document.getElementById('export-stl')?.click()
})
document
    .getElementById('panel-download-scad')
    ?.addEventListener('click', () => {
        document.getElementById('download-scad')?.click()
    })
document
    .getElementById('panel-snowflake-design')
    ?.addEventListener('click', () => {
        document.getElementById('close-scad-top')?.click()
    })

// Export STL from current Snowflake model using three.js extrusion
const exportBtn = document.getElementById('export-stl')
exportBtn?.addEventListener('click', () => {
    const stlString = polygonsToStl(generatePolygons(snowflake.params))
    const blob = new Blob([stlString], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${snowflake.name}.stl`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
})
