export function segmentPolygon(x1, y1, x2, y2, width) {
    const dx = x2 - x1
    const dy = y2 - y1
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len
    const ny = dx / len
    const ox = (nx * width) / 2
    const oy = (ny * width) / 2

    return [
        [x1 + ox, y1 + oy],
        [x2 + ox, y2 + oy],
        [x2 - ox, y2 - oy],
        [x1 - ox, y1 - oy],
    ]
}

export function polygonToScad(points) {
    const pts = points
        .map((p) => `[${p[0].toFixed(3)}, ${p[1].toFixed(3)}]`)
        .join(', ')
    return `polygon(points=[${pts}]);`
}

// Generate OpenSCAD code for the custom method (2D polygons linear_extrude)
export function generateSCADForCustom(params) {
    const p = params
    const angleStep = (p.rotationStep * Math.PI) / 180
    const branchDefs = parseBranchSpec(p.branchSpec, p.branchCount)

    const polygons = []
    const rotations = Math.max(1, Math.round((Math.PI * 2) / angleStep))

    for (let r = 0; r < rotations; r++) {
        const baseAngle = r * angleStep
        const ex = p.length * Math.cos(baseAngle)
        const ey = p.length * Math.sin(baseAngle)

        // main stem polygon (as rectangle)
        // main stem polygon (as rectangle) using stem thickness multiplier
        const stemW =
            p.thickness *
            (Number.isFinite(p.stemThickness) ? p.stemThickness : 1)
        polygons.push({ poly: segmentPolygon(0, 0, ex, ey, stemW), w: stemW })

        const count = Math.max(1, p.branchCount)
        for (let i = 0; i < count; i++) {
            const defaultT = (i + 1) / (count + 1)
            const def = branchDefs[i % branchDefs.length]
            const t = Number.isFinite(def.distRatio) ? def.distRatio : defaultT
            const sx = ex * t
            const sy = ey * t
            const blen = p.length * def.lengthRatio
            const bw =
                p.thickness *
                (Number.isFinite(def.thicknessRatio) ? def.thicknessRatio : 1)

            const mode = (p.branchModes && p.branchModes[i]) || 'line'
            const formula = (p.branchFormulas && p.branchFormulas[i]) || ''

            if (mode === 'line' || !formula) {
                const la = baseAngle - def.angleRad
                const lx = sx + blen * Math.cos(la)
                const ly = sy + blen * Math.sin(la)
                polygons.push({
                    poly: segmentPolygon(sx, sy, lx, ly, bw),
                    w: bw,
                })

                const ra = baseAngle + def.angleRad
                const rx = sx + blen * Math.cos(ra)
                const ry = sy + blen * Math.sin(ra)
                polygons.push({
                    poly: segmentPolygon(sx, sy, rx, ry, bw),
                    w: bw,
                })
            } else {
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
                            const [x0, y0] = f(t0, p.length, blen)
                            const [x1, y1] = f(t1, p.length, blen)
                            const la = baseAngle - def.angleRad
                            const p0x =
                                sx + x0 * Math.cos(la) - y0 * Math.sin(la)
                            const p0y =
                                sy + x0 * Math.sin(la) + y0 * Math.cos(la)
                            const p1x =
                                sx + x1 * Math.cos(la) - y1 * Math.sin(la)
                            const p1y =
                                sy + x1 * Math.sin(la) + y1 * Math.cos(la)
                            polygons.push({
                                poly: segmentPolygon(p0x, p0y, p1x, p1y, bw),
                                w: bw,
                            })
                            const ra = baseAngle + def.angleRad
                            const q0x =
                                sx + x0 * Math.cos(ra) - y0 * Math.sin(ra)
                            const q0y =
                                sy + x0 * Math.sin(ra) + y0 * Math.cos(ra)
                            const q1x =
                                sx + x1 * Math.cos(ra) - y1 * Math.sin(ra)
                            const q1y =
                                sy + x1 * Math.sin(ra) + y1 * Math.cos(ra)
                            polygons.push({
                                poly: segmentPolygon(q0x, q0y, q1x, q1y, bw),
                                w: bw,
                            })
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
                            const y0 = g(x0, p.length, blen)
                            const y1 = g(x1, p.length, blen)
                            const la = baseAngle - def.angleRad
                            const p0x =
                                sx + x0 * Math.cos(la) - y0 * Math.sin(la)
                            const p0y =
                                sy + x0 * Math.sin(la) + y0 * Math.cos(la)
                            const p1x =
                                sx + x1 * Math.cos(la) - y1 * Math.sin(la)
                            const p1y =
                                sy + x1 * Math.sin(la) + y1 * Math.cos(la)
                            polygons.push({
                                poly: segmentPolygon(p0x, p0y, p1x, p1y, bw),
                                w: bw,
                            })
                            const ra = baseAngle + def.angleRad
                            const q0x =
                                sx + x0 * Math.cos(ra) - y0 * Math.sin(ra)
                            const q0y =
                                sy + x0 * Math.sin(ra) + y0 * Math.cos(ra)
                            const q1x =
                                sx + x1 * Math.cos(ra) - y1 * Math.sin(ra)
                            const q1y =
                                sy + x1 * Math.sin(ra) + y1 * Math.cos(ra)
                            polygons.push({
                                poly: segmentPolygon(q0x, q0y, q1x, q1y, bw),
                                w: bw,
                            })
                        }
                    }
                } catch (e) {
                    const la = baseAngle - def.angleRad
                    const lx = sx + blen * Math.cos(la)
                    const ly = sy + blen * Math.sin(la)
                    polygons.push({
                        poly: segmentPolygon(sx, sy, lx, ly, bw),
                        w: bw,
                    })
                    const ra = baseAngle + def.angleRad
                    const rx = sx + blen * Math.cos(ra)
                    const ry = sy + blen * Math.sin(ra)
                    polygons.push({
                        poly: segmentPolygon(sx, sy, rx, ry, bw),
                        w: bw,
                    })
                }
            }
        }
    }

    // compute loop (hanger) for SCAD if enabled: place on arm closest to "up" (-PI/2)
    let extraCircle = undefined
    if (p.loopEnabled) {
        const targetAngle = -Math.PI / 2
        let topIndex = 0
        let bestDelta = Infinity
        for (let rr = 0; rr < rotations; rr++) {
            const a = rr * angleStep
            const d = Math.abs(
                Math.atan2(Math.sin(a - targetAngle), Math.cos(a - targetAngle))
            )
            if (d < bestDelta) {
                bestDelta = d
                topIndex = rr
            }
        }

        const baseAngle = topIndex * angleStep
        const ex = p.length * Math.cos(baseAngle)
        const ey = p.length * Math.sin(baseAngle)
        const cx = ex + (p.loopOffset || 6) * Math.cos(baseAngle)
        const cy = ey + (p.loopOffset || 6) * Math.sin(baseAngle)
        const r = p.loopRadius || 6
        extraCircle = { x: cx, y: cy, r }
    }

    // Build SCAD using primitives (translate+rotate+square) so code mirrors canvas math
    const parts = []

    function addSegment(x1, y1, x2, y2, thickness) {
        const dx = x2 - x1
        const dy = y2 - y1
        const len = Math.hypot(dx, dy) || 0.0001
        const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI
        const mx = (x1 + x2) / 2
        const my = (y1 + y2) / 2
        parts.push(
            `translate([${mx.toFixed(3)}, ${my.toFixed(
                3
            )}, 0]) rotate(${angleDeg.toFixed(6)}) square([${len.toFixed(
                6
            )}, ${thickness.toFixed(6)}], center=true);`
        )
    }

    // add all segments from computed polygons (we computed them earlier)
    // but rather than using polygon points, recreate segments using same math as canvas
    for (const entry of polygons) {
        const poly = entry.poly
        const w = entry.w
        if (poly.length >= 2) {
            const x1 = poly[0][0]
            const y1 = poly[0][1]
            const x2 = poly[1][0]
            const y2 = poly[1][1]
            addSegment(x1, y1, x2, y2, w)
        }
    }

    // if extraCircle defined, add ring (difference) so the loop keeps a hole
    if (extraCircle) {
        // determine a conservative inner radius based on maximum segment width
        const maxBranchRatio = branchDefs.reduce(
            (m, d) =>
                Math.max(
                    m,
                    Number.isFinite(d.thicknessRatio) ? d.thicknessRatio : 1
                ),
            1
        )
        const maxSegWidth =
            p.thickness *
            Math.max(
                Number.isFinite(p.stemThickness) ? p.stemThickness : 1,
                maxBranchRatio
            )
        const outerR = extraCircle.r
        const innerR = Math.max(0.5, outerR - maxSegWidth / 2 - 0.5)

        if (innerR > 0.01) {
            parts.push(
                `translate([${extraCircle.x.toFixed(
                    3
                )}, ${extraCircle.y.toFixed(
                    3
                )}, 0]) difference() { circle(r = ${outerR.toFixed(
                    3
                )}); translate([0, 0, 0]) circle(r = ${innerR.toFixed(3)}); }`
            )
        } else {
            parts.push(
                `translate([${extraCircle.x.toFixed(
                    3
                )}, ${extraCircle.y.toFixed(
                    3
                )}, 0]) circle(r = ${outerR.toFixed(3)});`
            )
        }
    }

    const scad = `// Generated by snowflake-3d-gen\nmodule snowflake2d() {\n  union() {\n${parts
        .map((s) => `    ${s}`)
        .join('\n')}\n  }\n}\n\nlinear_extrude(height = 2) snowflake2d();\n`

    return scad
}

function parseBranchSpec(spec, count) {
    if (!spec || typeof spec !== 'string') {
        return [
            {
                angleRad: (35 * Math.PI) / 180,
                lengthRatio: 0.35,
                distRatio: NaN,
                thicknessRatio: 1,
            },
        ]
    }

    const parts = spec
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    const defs = parts.map((p) => {
        const parts2 = p.split(':').map((x) => x.trim())
        const a = parts2[0]
        const l = parts2[1]
        const d = parts2[2]
        const t = parts2[3]
        const angle = parseFloat(a)
        const len = parseFloat(l)
        const dist = parseFloat(d)
        const thin = parseFloat(t)
        return {
            angleRad: Number.isFinite(angle)
                ? (angle * Math.PI) / 180
                : (35 * Math.PI) / 180,
            lengthRatio: Number.isFinite(len) ? len : 0.35,
            distRatio: Number.isFinite(dist) ? dist : NaN,
            thicknessRatio: Number.isFinite(thin) ? thin : 1,
        }
    })

    if (defs.length === 0)
        return [
            {
                angleRad: (35 * Math.PI) / 180,
                lengthRatio: 0.35,
                distRatio: NaN,
                thicknessRatio: 1,
            },
        ]
    return defs
}
