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
            // draw loop on topIndex arm
            if (p.loopEnabled && r === topIndex) {
                const cx = ex + p.loopOffset * Math.cos(baseAngle)
                const cy = ey + p.loopOffset * Math.sin(baseAngle)
                ctx.beginPath()
                ctx.arc(cx, cy, p.loopRadius, 0, Math.PI * 2)
                ctx.stroke()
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
                const la = baseAngle - def.angleRad
                const lx = sx + blen * Math.cos(la)
                const ly = sy + blen * Math.sin(la)

                // branch-specific thickness multiplier (fallback 1)
                const branchThin = Number.isFinite(def.thicknessRatio)
                    ? def.thicknessRatio
                    : 1

                ctx.lineWidth = p.thickness * branchThin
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
