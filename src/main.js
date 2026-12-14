import './style.css'
import { initThemes } from './core/theme'
import { initLanguages, t } from './core/i18n'
import { startSnowfall } from './ui/snowfall'
import { ctx, clear, sheetQuery } from './core/canvas'
import { Engine } from './core/engine'
import { buildGUI } from './core/gui'

import snowflake from './methods/snowflake'
import { generateSCADForCustom } from './core/openscad'
import { generatePolygonsForCustom } from './core/polygons'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls'
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter'

initThemes(document.getElementById('theme-switch'))
initLanguages(document.getElementById('lang-switch'))
startSnowfall(document.getElementById('snow'))

const methods = { snowflake: snowflake }

const engine = new Engine(ctx)

// хук очищення перед кожним кадром
engine.update = function (t) {
    const p = this.method?.params
    clear(p ? p.length + p.loopOffset + p.loopRadius + 16 : 250)
    Engine.prototype.update.call(this, t)
}

const gui = buildGUI(engine, methods)
// on a small screen the snowflake comes first
if (sheetQuery.matches) gui.close()
engine.update()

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

let threeRenderer = null
let threeScene = null
let threeCamera = null
let threeControls = null
let threeMeshGroup = null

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

function ensureThree() {
    if (threeRenderer) return
    threeRenderer = new THREE.WebGLRenderer({
        canvas: visual3dCanvas,
        antialias: true,
        alpha: true,
    })
    threeRenderer.setPixelRatio(window.devicePixelRatio || 1)
    threeRenderer.setSize(
        visual3dCanvas.clientWidth,
        visual3dCanvas.clientHeight,
        false
    )

    threeScene = new THREE.Scene()

    threeCamera = new THREE.PerspectiveCamera(
        45,
        visual3dCanvas.clientWidth / visual3dCanvas.clientHeight,
        0.1,
        10000
    )
    threeCamera.position.set(0, -300, 400)

    threeControls = new OrbitControls(threeCamera, threeRenderer.domElement)
    threeControls.enableDamping = true

    const dir = new THREE.DirectionalLight(0xffffff, 0.9)
    dir.position.set(0, -1, 1)
    threeScene.add(dir)
    threeScene.add(new THREE.AmbientLight(0xffffff, 0.4))

    threeMeshGroup = new THREE.Group()
    threeScene.add(threeMeshGroup)

    window.addEventListener('resize', () => {
        if (!threeRenderer) return
        const w = visual3dCanvas.clientWidth
        const h = visual3dCanvas.clientHeight
        threeCamera.aspect = w / h
        threeCamera.updateProjectionMatrix()
        threeRenderer.setSize(w, h, false)
    })
    ;(function animate() {
        requestAnimationFrame(animate)
        if (threeControls) threeControls.update()
        if (threeRenderer && threeScene && threeCamera)
            threeRenderer.render(threeScene, threeCamera)
    })()
}

function clearThree() {
    if (!threeMeshGroup) return
    while (threeMeshGroup.children.length) {
        const c = threeMeshGroup.children.pop()
        if (c.geometry) c.geometry.dispose()
        if (c.material) c.material.dispose()
    }
}

function render3D(polygons) {
    ensureThree()
    clearThree()
    const width = visual3dCanvas.clientWidth || 1
    const height = visual3dCanvas.clientHeight || 1
    threeRenderer.setSize(width, height, false)
    threeCamera.aspect = width / height
    threeCamera.updateProjectionMatrix()

    const material = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.1,
        roughness: 0.6,
    })
    const depth = 2

    // build shapes and extrude
    for (const poly of polygons) {
        const shape = new THREE.Shape()
        poly.forEach((pt, idx) => {
            if (idx === 0) shape.moveTo(pt[0], pt[1])
            else shape.lineTo(pt[0], pt[1])
        })
        if (poly.hole) {
            const points = poly.hole.map(([x, y]) => new THREE.Vector2(x, y))
            shape.holes.push(new THREE.Path(points))
        }
        const geom = new THREE.ExtrudeGeometry(shape, {
            depth,
            bevelEnabled: false,
        })
        const mesh = new THREE.Mesh(geom, material)
        threeMeshGroup.add(mesh)
    }

    // center and scale
    const box = new THREE.Box3().setFromObject(threeMeshGroup)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    threeMeshGroup.position.x -= center.x
    threeMeshGroup.position.y -= center.y
    threeMeshGroup.position.z -= center.z

    const maxDim = Math.max(size.x, size.y, size.z)
    const fit = 300 / (maxDim || 1)
    threeMeshGroup.scale.set(fit, fit, fit)
    // step back on a portrait screen so that the sides stay visible
    const back = Math.max(1, 1 / threeCamera.aspect)
    threeCamera.position.set(0, -300 * back, 400 * back)
    threeCamera.lookAt(new THREE.Vector3(0, 0, 0))
}

btn?.addEventListener('click', () => {
    const method = engine.method
    if (!method) return
    if (method.name === 'Snowflake') {
        const scad = generateSCADForCustom(method.params)
        scadCode.value = scad
        panel.style.display = 'block'
        const polys = generatePolygonsForCustom(method.params)
        renderPreviewFromPolygons(polys)
        // also render 3D preview when 3D tab active
        if (tab3d && tab3d.getAttribute('aria-pressed') === 'true')
            render3D(polys)
    } else {
        scadCode.value = `// OpenSCAD export not implemented for ${method.name}`
        panel.style.display = 'block'
        visual.innerHTML =
            `<div style="padding:16px">${t('noPreview')}</div>`
    }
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
    // if already have code, render 3D from current method
    const method = engine.method
    if (method && method.name === 'Snowflake') {
        const polys = generatePolygonsForCustom(method.params)
        render3D(polys)
    }
})

copyBtn?.addEventListener('click', async () => {
    if (!scadCode.value) return
    await navigator.clipboard.writeText(scadCode.value)
    copyBtn.textContent = t('copied')
    setTimeout(() => (copyBtn.textContent = t('copy')), 1200)
})

// Download SCAD file
downloadScadBtn?.addEventListener('click', () => {
    const method = engine.method
    if (!method) return
    let scad = ''
    if (method.name === 'Snowflake') scad = generateSCADForCustom(method.params)
    else
        scad =
            scadCode.value ||
            `// OpenSCAD export not implemented for ${method.name}`

    const blob = new Blob([scad], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(method && method.name) || 'model'}.scad`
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
    const method = engine.method
    if (!method || method.name !== 'Snowflake') return
    const polys = generatePolygonsForCustom(method.params)
    // ensure 3D scene and render meshes
    ensureThree()
    render3D(polys)

    const exporter = new STLExporter()
    // export ASCII STL
    const stlString = exporter.parse(threeMeshGroup, { binary: false })
    const blob = new Blob([stlString], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${method.name || 'model'}.stl`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
})
