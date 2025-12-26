import { ctx, clear } from './core/canvas'
import { Engine } from './core/engine'
import { buildGUI } from './core/gui'

import snowflake from './methods/snowflake'
import { generateSCADForCustom } from './core/openscad'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls'
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter'

const methods = { snowflake: snowflake }

const engine = new Engine(ctx)

// хук очищення перед кожним кадром
engine.update = function (t) {
    clear()
    Engine.prototype.update.call(this, t)
}

buildGUI(engine, methods)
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
        visual.innerHTML = '<div style="padding:16px">No preview</div>'
        return
    }
    const w = maxx - minx || 1
    const h = maxy - miny || 1
    const vb = `${minx - pad} ${miny - pad} ${w + pad * 2} ${h + pad * 2}`
    const svgParts = polygons.map((poly) => {
        const points = poly.map((p) => `${p[0]},${p[1]}`).join(' ')
        return `<polygon points="${points}" fill="none" stroke="#1f2937" stroke-width="0.8" />`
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
    threeScene.background = new THREE.Color(0xf8fafc)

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
    threeCamera.position.set(0, -300, 400)
    threeCamera.lookAt(new THREE.Vector3(0, 0, 0))
}

function segmentPolygon(x1, y1, x2, y2, width) {
    const dx = x2 - x1,
        dy = y2 - y1
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len,
        ny = dx / len
    const ox = (nx * width) / 2,
        oy = (ny * width) / 2
    return [
        [x1 + ox, y1 + oy],
        [x2 + ox, y2 + oy],
        [x2 - ox, y2 - oy],
        [x1 - ox, y1 - oy],
    ]
}

function generatePolygonsForCustom(params) {
    const angleStep = (params.rotationStep * Math.PI) / 180
    const parts = (params.branchSpec || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    const branchDefs = parts.length
        ? parts.map((p) => {
              const parts2 = p.split(':').map((x) => x.trim())
              const a = parts2[0]
              const l = parts2[1]
              const d = parts2[2]
              const t = parts2[3]
              return {
                  angleRad: ((parseFloat(a) || 35) * Math.PI) / 180,
                  lengthRatio: parseFloat(l) || 0.35,
                  distRatio: Number.isFinite(parseFloat(d))
                      ? parseFloat(d)
                      : NaN,
                  thicknessRatio: Number.isFinite(parseFloat(t))
                      ? parseFloat(t)
                      : 1,
              }
          })
        : [
              {
                  angleRad: (35 * Math.PI) / 180,
                  lengthRatio: 0.35,
                  distRatio: NaN,
              },
          ]
    const polygons = []
    const rotations = Math.max(1, Math.round((Math.PI * 2) / angleStep))
    // place loop on the first arm (index 0)
    let topIndex = 0
    for (let r = 0; r < rotations; r++) {
        const baseAngle = r * angleStep - Math.PI / 2
        const ex = params.length * Math.cos(baseAngle)
        const ey = params.length * Math.sin(baseAngle)
        const stemW =
            params.thickness *
            (Number.isFinite(params.stemThickness) ? params.stemThickness : 1)
        polygons.push(segmentPolygon(0, 0, ex, ey, stemW))
        const count = Math.max(1, params.branchCount)
        for (let i = 0; i < count; i++) {
            const defaultT = (i + 1) / (count + 1)
            const def = branchDefs[i % branchDefs.length]
            const t = Number.isFinite(def.distRatio) ? def.distRatio : defaultT
            const sx = ex * t,
                sy = ey * t
            const blen = params.length * def.lengthRatio
            const bw =
                params.thickness *
                (Number.isFinite(def.thicknessRatio) ? def.thicknessRatio : 1)

            const mode = (params.branchModes && params.branchModes[i]) || 'line'
            const formula =
                (params.branchFormulas && params.branchFormulas[i]) || ''

            if (mode === 'line' || !formula) {
                const la = baseAngle - def.angleRad
                const lx = sx + blen * Math.cos(la),
                    ly = sy + blen * Math.sin(la)
                const ra = baseAngle + def.angleRad
                const rx = sx + blen * Math.cos(ra),
                    ry = sy + blen * Math.sin(ra)
                polygons.push(segmentPolygon(sx, sy, lx, ly, bw))
                polygons.push(segmentPolygon(sx, sy, rx, ry, bw))
            } else {
                // sample formula
                const samples = 24
                try {
                    if (mode === 'param') {
                        const f = new Function(
                            't',
                            'L',
                            'blen',
                            `return [${formula}]`
                        )
                        for (let s = 0; s < samples; s++) {
                            const t0 = s / samples
                            const t1 = (s + 1) / samples
                            const [x0, y0] = f(t0, params.length, blen)
                            const [x1, y1] = f(t1, params.length, blen)
                            const la = baseAngle - def.angleRad
                            const p0x =
                                sx + x0 * Math.cos(la) - y0 * Math.sin(la)
                            const p0y =
                                sy + x0 * Math.sin(la) + y0 * Math.cos(la)
                            const p1x =
                                sx + x1 * Math.cos(la) - y1 * Math.sin(la)
                            const p1y =
                                sy + x1 * Math.sin(la) + y1 * Math.cos(la)
                            polygons.push(
                                segmentPolygon(p0x, p0y, p1x, p1y, bw)
                            )
                            // mirrored
                            const ra = baseAngle + def.angleRad
                            const q0x =
                                sx + x0 * Math.cos(ra) - y0 * Math.sin(ra)
                            const q0y =
                                sy + x0 * Math.sin(ra) + y0 * Math.cos(ra)
                            const q1x =
                                sx + x1 * Math.cos(ra) - y1 * Math.sin(ra)
                            const q1y =
                                sy + x1 * Math.sin(ra) + y1 * Math.cos(ra)
                            polygons.push(
                                segmentPolygon(q0x, q0y, q1x, q1y, bw)
                            )
                        }
                    } else if (mode === 'y=f(x)') {
                        const g = new Function(
                            'x',
                            'L',
                            'blen',
                            `return (${formula})`
                        )
                        for (let s = 0; s < samples; s++) {
                            const t0 = s / samples
                            const t1 = (s + 1) / samples
                            const x0 = t0 * blen
                            const x1 = t1 * blen
                            const y0 = g(x0, params.length, blen)
                            const y1 = g(x1, params.length, blen)
                            const la = baseAngle - def.angleRad
                            const p0x =
                                sx + x0 * Math.cos(la) - y0 * Math.sin(la)
                            const p0y =
                                sy + x0 * Math.sin(la) + y0 * Math.cos(la)
                            const p1x =
                                sx + x1 * Math.cos(la) - y1 * Math.sin(la)
                            const p1y =
                                sy + x1 * Math.sin(la) + y1 * Math.cos(la)
                            polygons.push(
                                segmentPolygon(p0x, p0y, p1x, p1y, bw)
                            )
                            // mirrored
                            const ra = baseAngle + def.angleRad
                            const q0x =
                                sx + x0 * Math.cos(ra) - y0 * Math.sin(ra)
                            const q0y =
                                sy + x0 * Math.sin(ra) + y0 * Math.cos(ra)
                            const q1x =
                                sx + x1 * Math.cos(ra) - y1 * Math.sin(ra)
                            const q1y =
                                sy + x1 * Math.sin(ra) + y1 * Math.cos(ra)
                            polygons.push(
                                segmentPolygon(q0x, q0y, q1x, q1y, bw)
                            )
                        }
                    }
                } catch (e) {
                    // fallback: straight lines
                    const la = baseAngle - def.angleRad
                    const lx = sx + blen * Math.cos(la),
                        ly = sy + blen * Math.sin(la)
                    const ra = baseAngle + def.angleRad
                    const rx = sx + blen * Math.cos(ra),
                        ry = sy + blen * Math.sin(ra)
                    polygons.push(segmentPolygon(sx, sy, lx, ly, bw))
                    polygons.push(segmentPolygon(sx, sy, rx, ry, bw))
                }
            }
        }
        // add loop polygon for preview on topIndex
        if (params.loopEnabled && r === topIndex) {
            const cx = ex + (params.loopOffset || 6) * Math.cos(baseAngle)
            const cy = ey + (params.loopOffset || 6) * Math.sin(baseAngle)
            const rr = params.loopRadius || 6
            polygons.push(circlePolygon(cx, cy, rr, 24))
        }
    }
    return polygons
}

function circlePolygon(cx, cy, r, segments = 24) {
    const pts = []
    for (let i = 0; i < segments; i++) {
        const a = (i / segments) * Math.PI * 2
        pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)])
    }
    return pts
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
            '<div style="padding:16px">Preview not available for this method</div>'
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
    copyBtn.textContent = 'Copied'
    setTimeout(() => (copyBtn.textContent = 'Copy code'), 1200)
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
