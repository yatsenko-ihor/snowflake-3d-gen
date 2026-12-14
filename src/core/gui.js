import GUI from 'lil-gui'
import { t } from './i18n'

export function buildGUI(engine, methods) {
    const gui = new GUI({ title: t('controls') })
    const cfg = { method: Object.keys(methods)[0] }

    let paramsFolder

    const methodCtrl = gui.add(cfg, 'method', Object.keys(methods))
    methodCtrl.name(t('method')).onChange((name) => {
        engine.setMethod(methods[name])
        rebuildParams(methods[name])
    })

    function rebuildParams(method) {
        if (paramsFolder) paramsFolder.destroy()
        paramsFolder = gui.addFolder(t('parameters'))

        Object.entries(method.params).forEach(([k, v]) => {
            // branchModes and branchFormulas are edited inside the branch folders
            if (Array.isArray(v)) return

            // special handling for branch specs: show per-branch sliders
            if (k === 'branchSpec' && method.params.branchCount !== undefined) {
                const branchesFolder = paramsFolder.addFolder(t('branches'))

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
                    const bFolder = branchesFolder.addFolder(`${t('branch')} ${i + 1}`)
                    const angleCtrl = bFolder
                        .add(obj, 'angle', 0, 90)
                        .name(t('angle'))
                    const lenCtrl = bFolder
                        .add(obj, 'len', 0.05, 1)
                        .name(t('len'))
                    const distCtrl = bFolder
                        .add(obj, 'dist', 0, 1)
                        .name(t('dist'))
                    const thicknessCtrl = bFolder
                        .add(obj, 'thickness', 0.1, 3)
                        .name(t('branchThickness'))
                    const modeCtrl = bFolder
                        .add(obj, 'mode', {
                            [t('line')]: 'line',
                            param: 'param',
                            'y=f(x)': 'y=f(x)',
                        })
                        .name(t('mode'))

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
                            ta.placeholder =
                                t('formulaHint')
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
                            btnWrap.className = 'branch-order'

                            const upBtn = document.createElement('button')
                            upBtn.type = 'button'
                            upBtn.textContent = '↑'
                            upBtn.title = t('moveUp')

                            const downBtn = document.createElement('button')
                            downBtn.type = 'button'
                            downBtn.textContent = '↓'
                            downBtn.title = t('moveDown')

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
                    .name(t(k))
                    .onChange(() => rebuildParams(method))
                return
            }

            paramsFolder
                .add(method.params, k)
                .name(t(k))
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

    document.addEventListener('languagechange', () => {
        gui.title(t('controls'))
        methodCtrl.name(t('method'))
        rebuildParams(methods[cfg.method])
    })
    return gui
}
