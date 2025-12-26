import GUI from 'lil-gui'

export function buildGUI(engine, methods) {
    const gui = new GUI()
    const cfg = { method: Object.keys(methods)[0] }

    let paramsFolder

    gui.add(cfg, 'method', Object.keys(methods)).onChange((name) => {
        engine.setMethod(methods[name])
        rebuildParams(methods[name])
    })

    function rebuildParams(method) {
        if (paramsFolder) paramsFolder.destroy()
        paramsFolder = gui.addFolder('Parameters')

        Object.entries(method.params).forEach(([k, v]) => {
            // special handling for branch specs: show per-branch sliders
            if (k === 'branchSpec' && method.params.branchCount !== undefined) {
                const branchesFolder = paramsFolder.addFolder('Branches')

                const defs = parseBranchSpecString(
                    method.params.branchSpec,
                    method.params.branchCount
                )
                const branchObjs = []

                function updateSpec() {
                    const spec = branchObjs
                        .map(
                            (b) =>
                                `${b.angle}:${b.len}:${b.dist}:${b.thickness}`
                        )
                        .join(',')
                    method.params.branchSpec = spec
                }

                for (let i = 0; i < method.params.branchCount; i++) {
                    const d = defs[i % defs.length]
                    const obj = {
                        angle: d.angleDeg,
                        len: d.lengthRatio,
                        dist: Number.isFinite(d.distRatio)
                            ? d.distRatio
                            : (i + 1) / (method.params.branchCount + 1),
                        thickness: Number.isFinite(d.thicknessRatio)
                            ? d.thicknessRatio
                            : 1,
                    }
                    branchObjs.push(obj)

                    // create a folder per branch so controls stack vertically
                    const bFolder = branchesFolder.addFolder(`Branch ${i + 1}`)
                    const angleCtrl = bFolder
                        .add(obj, 'angle', 0, 90)
                        .name('Angle')
                    const lenCtrl = bFolder
                        .add(obj, 'len', 0.05, 1)
                        .name('Length')
                    const distCtrl = bFolder
                        .add(obj, 'dist', 0, 1)
                        .name('Offset')
                    const thicknessCtrl = bFolder
                        .add(obj, 'thickness', 0.1, 3)
                        .name('Thickness')

                    function onChange() {
                        updateSpec()
                        engine.setMethod(method)
                    }

                    angleCtrl.onChange(onChange)
                    lenCtrl.onChange(onChange)
                    distCtrl.onChange(onChange)
                    thicknessCtrl.onChange(onChange)
                }

                return
            }

            if (k === 'branchCount') {
                paramsFolder
                    .add(method.params, k, 1, 12, 1)
                    .onChange(() => rebuildParams(method))
                return
            }

            paramsFolder
                .add(method.params, k)
                .onChange(() => engine.setMethod(method))
        })
    }

    function parseBranchSpecString(spec, count) {
        if (!spec || typeof spec !== 'string') {
            // default repeated spec
            const res = []
            for (let i = 0; i < count; i++)
                res.push({
                    angleDeg: 35,
                    lengthRatio: 0.35,
                    distRatio: NaN,
                    thicknessRatio: 1,
                })
            return res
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
                angleDeg: Number.isFinite(angle) ? angle : 35,
                lengthRatio: Number.isFinite(len) ? len : 0.35,
                distRatio: Number.isFinite(dist) ? dist : NaN,
                thicknessRatio: Number.isFinite(thin) ? thin : 1,
            }
        })
        if (defs.length === 0)
            return Array.from({ length: count }, () => ({
                angleDeg: 35,
                lengthRatio: 0.35,
                distRatio: NaN,
                thicknessRatio: 1,
            }))
        return defs
    }

    engine.setMethod(methods[cfg.method])
    rebuildParams(methods[cfg.method])
}
