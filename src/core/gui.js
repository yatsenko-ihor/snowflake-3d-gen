import GUI from 'lil-gui'
import { clear } from './canvas'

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
                    method.params.branchModes = branchObjs.map((b) => b.mode)
                }

                for (let i = 0; i < method.params.branchCount; i++) {
                    const d = defs[i % defs.length]
                    // ensure arrays exist on method.params
                    method.params.branchFormulas =
                        method.params.branchFormulas || []
                    method.params.branchModes = method.params.branchModes || []

                    const obj = {
                        angle: d.angleDeg,
                        len: d.lengthRatio,
                        dist: Number.isFinite(d.distRatio)
                            ? d.distRatio
                            : (i + 1) / (method.params.branchCount + 1),
                        thickness: Number.isFinite(d.thicknessRatio)
                            ? d.thicknessRatio
                            : 1,
                        mode: method.params.branchModes[i] || 'line',
                        formula: method.params.branchFormulas[i] || '',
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
                    const modeCtrl = bFolder
                        .add(obj, 'mode', ['line', 'param', 'y=f(x)'])
                        .name('Mode')

                    function onChange() {
                        updateSpec()
                        engine.setMethod(method)
                    }

                    angleCtrl.onChange(onChange)
                    lenCtrl.onChange(onChange)
                    distCtrl.onChange(onChange)
                    thicknessCtrl.onChange(onChange)
                    modeCtrl.onChange(onChange)

                    // add a textarea for formula input (for parametric/y=f(x) modes)
                    try {
                        const folderEl2 =
                            bFolder.domElement || bFolder._ul || null
                        if (folderEl2) {
                            const ta = document.createElement('textarea')
                            ta.style.width = '100%'
                            ta.style.height = '64px'
                            ta.style.marginTop = '6px'
                            ta.placeholder =
                                'parametric: expression as "exprX,exprY" using t; y=f(x): expression using x'
                            ta.value = obj.formula || ''
                            ta.addEventListener('input', () => {
                                obj.formula = ta.value
                                // persist formulas and modes to method.params
                                method.params.branchFormulas = branchObjs.map(
                                    (b) => b.formula || ''
                                )
                                method.params.branchModes = branchObjs.map(
                                    (b) => b.mode || 'line'
                                )
                                engine.setMethod(method)
                                try {
                                    clear()
                                } catch (e) {}
                                try {
                                    if (
                                        engine &&
                                        engine.method &&
                                        typeof engine.method.draw === 'function'
                                    ) {
                                        engine.method.draw(
                                            engine.state,
                                            engine.ctx
                                        )
                                    }
                                } catch (e) {}
                            })
                            folderEl2.appendChild(ta)
                        }
                    } catch (e) {
                        // ignore
                    }

                    // add move up/down buttons to reorder branch positions
                    try {
                        const folderEl =
                            bFolder.domElement || bFolder._ul || null
                        if (folderEl) {
                            const btnWrap = document.createElement('div')
                            btnWrap.style.display = 'flex'
                            btnWrap.style.gap = '6px'
                            btnWrap.style.marginTop = '6px'

                            const upBtn = document.createElement('button')
                            upBtn.type = 'button'
                            upBtn.textContent = '↑'
                            upBtn.title = 'Move branch up'
                            upBtn.style.width = '36px'
                            upBtn.style.background = '#e5e7eb'
                            upBtn.style.color = '#000'
                            upBtn.style.border = '1px solid #cbd5e1'
                            upBtn.style.borderRadius = '4px'
                            upBtn.style.padding = '4px 6px'

                            const downBtn = document.createElement('button')
                            downBtn.type = 'button'
                            downBtn.textContent = '↓'
                            downBtn.title = 'Move branch down'
                            downBtn.style.width = '36px'
                            downBtn.style.background = '#e5e7eb'
                            downBtn.style.color = '#000'
                            downBtn.style.border = '1px solid #cbd5e1'
                            downBtn.style.borderRadius = '4px'
                            downBtn.style.padding = '4px 6px'

                            btnWrap.appendChild(upBtn)
                            btnWrap.appendChild(downBtn)

                            // append to folder element
                            folderEl.appendChild(btnWrap)

                            function swap(a, b) {
                                if (
                                    a < 0 ||
                                    b < 0 ||
                                    a >= branchObjs.length ||
                                    b >= branchObjs.length
                                )
                                    return
                                // swap only positions (dist) so configs keep their other params
                                const da = branchObjs[a].dist
                                const db = branchObjs[b].dist
                                branchObjs[a].dist = db
                                branchObjs[b].dist = da

                                // if distances end up equal, nudge slightly to keep them distinct
                                if (
                                    Math.abs(
                                        branchObjs[a].dist - branchObjs[b].dist
                                    ) < 1e-4
                                ) {
                                    const eps = 0.02
                                    if (b > a) {
                                        branchObjs[a].dist = Math.max(
                                            0,
                                            branchObjs[a].dist - eps
                                        )
                                        branchObjs[b].dist = Math.min(
                                            1,
                                            branchObjs[b].dist + eps
                                        )
                                    } else {
                                        branchObjs[a].dist = Math.min(
                                            1,
                                            branchObjs[a].dist + eps
                                        )
                                        branchObjs[b].dist = Math.max(
                                            0,
                                            branchObjs[b].dist - eps
                                        )
                                    }
                                }

                                updateSpec()
                                engine.setMethod(method)
                                // redraw without changing GUI folder order
                                try {
                                    clear()
                                } catch (e) {}
                                try {
                                    if (
                                        engine &&
                                        engine.method &&
                                        typeof engine.method.draw === 'function'
                                    ) {
                                        engine.method.draw(
                                            engine.state,
                                            engine.ctx
                                        )
                                    }
                                } catch (e) {}
                            }

                            upBtn.addEventListener('click', () => {
                                swap(i, i - 1)
                            })
                            downBtn.addEventListener('click', () => {
                                swap(i, i + 1)
                            })
                        }
                    } catch (e) {
                        // ignore DOM errors
                    }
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
