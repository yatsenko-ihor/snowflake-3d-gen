export default {
    name: 'Snowflake',

    params: {
        length: 220,
        thickness: 3,
        // multiplier for trunk/stem thickness (relative to `thickness`)
        stemThickness: 1,
        // number of attachment points along the stem
        branchCount: 3,
        // branchSpec: comma-separated list of angle:lengthRatio pairs (degrees,lengthRatio)
        // example: "35:0.35,40:0.3,25:0.25"
        branchSpec: '35:0.35,35:0.35,35:0.35',
        rotationStep: 60, // degrees between duplicated arms
        // loop (hanger) for thread
        loopEnabled: true,
        loopRadius: 6,
        loopOffset: 6,
        color: '#ffffff',
    },

    init(state) {
        // no dynamic state for now
    },

    step(state, dt) {
        // static by default
    },

    draw(state, ctx) {
        const p = this.params
        const angleStepRad = (p.rotationStep * Math.PI) / 180

        // parse branchSpec into array of {angleRad, lengthRatio, distRatio}
        const branchDefs = parseBranchSpec(p.branchSpec, p.branchCount)

        ctx.strokeStyle = p.color
        const mainStemWidth =
            p.thickness *
            (Number.isFinite(p.stemThickness) ? p.stemThickness : 1)
        ctx.lineWidth = mainStemWidth
        ctx.lineCap = 'round'

        const rotations = Math.max(1, Math.round((Math.PI * 2) / angleStepRad))

        // find the rotation index closest to "up" ( -PI/2 ) to place the loop
        const targetAngle = -Math.PI / 2
        let topIndex = 0
        let bestDelta = Infinity
        for (let rr = 0; rr < rotations; rr++) {
            const a = rr * angleStepRad
            const d = Math.abs(
                Math.atan2(Math.sin(a - targetAngle), Math.cos(a - targetAngle))
            )
            if (d < bestDelta) {
                bestDelta = d
                topIndex = rr
            }
        }

        for (let r = 0; r < rotations; r++) {
            const baseAngle = r * angleStepRad

            // Compute end point of the main stem
            const ex = p.length * Math.cos(baseAngle)
            const ey = p.length * Math.sin(baseAngle)

            // draw main stem
            ctx.beginPath()
            ctx.moveTo(0, 0)
            ctx.lineTo(ex, ey)
            ctx.stroke()
            if (p.loopEnabled && r === topIndex) {
                const cx = ex + p.loopOffset * Math.cos(baseAngle)
                const cy = ey + p.loopOffset * Math.sin(baseAngle)

                // compute max segment width (consider stem and branch thickness multipliers)
                const maxBranchRatio = branchDefs.reduce(
                    (m, d) =>
                        Math.max(
                            m,
                            Number.isFinite(d.thicknessRatio)
                                ? d.thicknessRatio
                                : 1
                        ),
                    1
                )
                const stemRatio = Number.isFinite(p.stemThickness)
                    ? p.stemThickness
                    : 1
                const maxSegWidth =
                    p.thickness * Math.max(stemRatio, maxBranchRatio)

                const outerR = p.loopRadius
                const innerR = Math.max(0.5, outerR - maxSegWidth / 2 - 0.5)

                // draw outer filled circle, then punch hole using composite operation
                ctx.save()
                ctx.fillStyle = p.color
                ctx.beginPath()
                ctx.arc(cx, cy, outerR, 0, Math.PI * 2)
                ctx.fill()

                ctx.globalCompositeOperation = 'destination-out'
                ctx.beginPath()
                ctx.arc(cx, cy, innerR, 0, Math.PI * 2)
                ctx.fill()
                ctx.restore()
            }
            // place branches along the stem; allow per-branch distance if provided
            const count = Math.max(1, p.branchCount)
            for (let i = 0; i < count; i++) {
                const defaultT = (i + 1) / (count + 1)
                const def = branchDefs[i % branchDefs.length]
                const t = Number.isFinite(def.distRatio)
                    ? def.distRatio
                    : defaultT
                const sx = ex * t
                const sy = ey * t

                // choose branch definition for this position (cycle if fewer defs than count)
                const blen = p.length * def.lengthRatio

                // left branch
                const mode = (p.branchModes && p.branchModes[i]) || 'line'
                const formula = (p.branchFormulas && p.branchFormulas[i]) || ''

                // branch-specific thickness multiplier (fallback 1)
                const branchThin = Number.isFinite(def.thicknessRatio)
                    ? def.thicknessRatio
                    : 1
                ctx.lineWidth = p.thickness * branchThin

                if (mode === 'line' || !formula) {
                    // straight branch
                    const la = baseAngle - def.angleRad
                    const lx = sx + blen * Math.cos(la)
                    const ly = sy + blen * Math.sin(la)

                    ctx.beginPath()
                    ctx.moveTo(sx, sy)
                    ctx.lineTo(lx, ly)
                    ctx.stroke()

                    // mirrored right branch
                    const ra = baseAngle + def.angleRad
                    const rx = sx + blen * Math.cos(ra)
                    const ry = sy + blen * Math.sin(ra)

                    ctx.beginPath()
                    ctx.moveTo(sx, sy)
                    ctx.lineTo(rx, ry)
                    ctx.stroke()
                } else {
                    // parametric or y=f(x) formula
                    // sample points along t in [0,1]
                    const samples = 24
                    const ptsLeft = []
                    const ptsRight = []
                    try {
                        if (mode === 'param') {
                            // expect formula like "exprX,exprY" in terms of t, blen, L
                            const f = new Function(
                                't',
                                'L',
                                'blen',
                                `return [${formula}]`
                            )
                            for (let s = 0; s <= samples; s++) {
                                const t = s / samples
                                const [lxRel, lyRel] = f(t, p.length, blen)
                                // rotate by la and translate
                                const la = baseAngle - def.angleRad
                                const x =
                                    sx +
                                    lxRel * Math.cos(la) -
                                    lyRel * Math.sin(la)
                                const y =
                                    sy +
                                    lxRel * Math.sin(la) +
                                    lyRel * Math.cos(la)
                                ptsLeft.push([x, y])
                                // mirrored
                                const ra = baseAngle + def.angleRad
                                const x2 =
                                    sx +
                                    lxRel * Math.cos(ra) -
                                    lyRel * Math.sin(ra)
                                const y2 =
                                    sy +
                                    lxRel * Math.sin(ra) +
                                    lyRel * Math.cos(ra)
                                ptsRight.push([x2, y2])
                            }
                        } else if (mode === 'y=f(x)') {
                            // formula is expression in x; x runs from 0..blen
                            const g = new Function(
                                'x',
                                'L',
                                'blen',
                                `return (${formula})`
                            )
                            for (let s = 0; s <= samples; s++) {
                                const t = s / samples
                                const xLocal = t * blen
                                const yLocal = g(xLocal, p.length, blen)
                                const la = baseAngle - def.angleRad
                                const x =
                                    sx +
                                    xLocal * Math.cos(la) -
                                    yLocal * Math.sin(la)
                                const y =
                                    sy +
                                    xLocal * Math.sin(la) +
                                    yLocal * Math.cos(la)
                                ptsLeft.push([x, y])
                                const ra = baseAngle + def.angleRad
                                const x2 =
                                    sx +
                                    xLocal * Math.cos(ra) -
                                    yLocal * Math.sin(ra)
                                const y2 =
                                    sy +
                                    xLocal * Math.sin(ra) +
                                    yLocal * Math.cos(ra)
                                ptsRight.push([x2, y2])
                            }
                        }
                    } catch (e) {
                        // fallback to straight line if formula fails
                        const la = baseAngle - def.angleRad
                        const lx = sx + blen * Math.cos(la)
                        const ly = sy + blen * Math.sin(la)
                        ptsLeft.push([sx, sy])
                        ptsLeft.push([lx, ly])
                        const ra = baseAngle + def.angleRad
                        const rx = sx + blen * Math.cos(ra)
                        const ry = sy + blen * Math.sin(ra)
                        ptsRight.push([sx, sy])
                        ptsRight.push([rx, ry])
                    }

                    // draw sampled polylines
                    if (ptsLeft.length) {
                        ctx.beginPath()
                        ctx.moveTo(ptsLeft[0][0], ptsLeft[0][1])
                        for (let k = 1; k < ptsLeft.length; k++)
                            ctx.lineTo(ptsLeft[k][0], ptsLeft[k][1])
                        ctx.stroke()
                    }
                    if (ptsRight.length) {
                        ctx.beginPath()
                        ctx.moveTo(ptsRight[0][0], ptsRight[0][1])
                        for (let k = 1; k < ptsRight.length; k++)
                            ctx.lineTo(ptsRight[k][0], ptsRight[k][1])
                        ctx.stroke()
                    }
                }

                // restore main thickness for next stem/loop
                ctx.lineWidth = mainStemWidth
            }
        }
    },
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
