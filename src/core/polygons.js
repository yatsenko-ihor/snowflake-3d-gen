import { segmentPolygon } from './openscad.js'
import { loopGeometry } from './loop.js'

// Polygons for the 2D/3D preview and the STL export
export function generatePolygonsForCustom(params) {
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
                  angleRad:
                      ((Number.isFinite(parseFloat(a)) ? parseFloat(a) : 35) *
                          Math.PI) /
                      180,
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
        const loop =
            params.loopEnabled && r === topIndex
                ? loopGeometry(params, branchDefs)
                : null
        const stemLength = loop ? loop.stemLength : params.length
        polygons.push(
            segmentPolygon(
                0,
                0,
                stemLength * Math.cos(baseAngle),
                stemLength * Math.sin(baseAngle),
                stemW
            )
        )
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
                                sx + x0 * Math.cos(ra) + y0 * Math.sin(ra)
                            const q0y =
                                sy + x0 * Math.sin(ra) - y0 * Math.cos(ra)
                            const q1x =
                                sx + x1 * Math.cos(ra) + y1 * Math.sin(ra)
                            const q1y =
                                sy + x1 * Math.sin(ra) - y1 * Math.cos(ra)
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
                                sx + x0 * Math.cos(ra) + y0 * Math.sin(ra)
                            const q0y =
                                sy + x0 * Math.sin(ra) - y0 * Math.cos(ra)
                            const q1x =
                                sx + x1 * Math.cos(ra) + y1 * Math.sin(ra)
                            const q1y =
                                sy + x1 * Math.sin(ra) - y1 * Math.cos(ra)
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
        if (loop) {
            const cx = ex + loop.offset * Math.cos(baseAngle)
            const cy = ey + loop.offset * Math.sin(baseAngle)
            const ring = circlePolygon(cx, cy, loop.outerR, 24)
            ring.hole = circlePolygon(cx, cy, loop.innerR, 24)
            polygons.push(ring)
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
