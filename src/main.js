import { ctx, clear } from './core/canvas'
import { Engine } from './core/engine'
import { buildGUI } from './core/gui'

import polar from './methods/polar'
import koch from './methods/koch'
import dla from './methods/dla'
import custom from './methods/custom'
import { generateSCADForCustom } from './core/openscad'

const methods = { Polar: polar, Koch: koch, DLA: dla, Custom: custom }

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
const closeBtn = document.getElementById('close-scad')
const visual = document.getElementById('scad-visual')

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
              const [a, l] = p.split(':').map((x) => x.trim())
              return {
                  angleRad: ((parseFloat(a) || 35) * Math.PI) / 180,
                  lengthRatio: parseFloat(l) || 0.35,
              }
          })
        : [{ angleRad: (35 * Math.PI) / 180, lengthRatio: 0.35 }]
    const polygons = []
    const rotations = Math.max(1, Math.round((Math.PI * 2) / angleStep))
    for (let r = 0; r < rotations; r++) {
        const baseAngle = r * angleStep
        const ex = params.length * Math.cos(baseAngle)
        const ey = params.length * Math.sin(baseAngle)
        polygons.push(segmentPolygon(0, 0, ex, ey, params.thickness))
        const count = Math.max(1, params.branchCount)
        for (let i = 0; i < count; i++) {
            const t = (i + 1) / (count + 1)
            const sx = ex * t,
                sy = ey * t
            const def = branchDefs[i % branchDefs.length]
            const blen = params.length * def.lengthRatio
            const la = baseAngle - def.angleRad
            const lx = sx + blen * Math.cos(la),
                ly = sy + blen * Math.sin(la)
            const ra = baseAngle + def.angleRad
            const rx = sx + blen * Math.cos(ra),
                ry = sy + blen * Math.sin(ra)
            polygons.push(segmentPolygon(sx, sy, lx, ly, params.thickness))
            polygons.push(segmentPolygon(sx, sy, rx, ry, params.thickness))
        }
    }
    return polygons
}

btn?.addEventListener('click', () => {
    const method = engine.method
    if (!method) return
    if (method.name === 'CustomSnowflake') {
        const scad = generateSCADForCustom(method.params)
        scadCode.value = scad
        panel.style.display = 'block'
        const polys = generatePolygonsForCustom(method.params)
        renderPreviewFromPolygons(polys)
    } else {
        scadCode.value = `// OpenSCAD export not implemented for ${method.name}`
        panel.style.display = 'block'
        visual.innerHTML =
            '<div style="padding:16px">Preview not available for this method</div>'
    }
})

copyBtn?.addEventListener('click', async () => {
    if (!scadCode.value) return
    await navigator.clipboard.writeText(scadCode.value)
    copyBtn.textContent = 'Copied'
    setTimeout(() => (copyBtn.textContent = 'Copy code'), 1200)
})

closeBtn?.addEventListener('click', () => {
    panel.style.display = 'none'
})
