// Ready-made formulas and shapes. Names are translated in i18n.js by their keys.
export const formulas = {
    wave: ['y=f(x)', 'Math.sin(x*0.2)*8'],
    arc: ['y=f(x)', 'Math.sin(x/blen*Math.PI)*15'],
    hook: ['y=f(x)', '(x/blen)**3*30'],
    zigzag: ['y=f(x)', 'Math.asin(Math.sin(x*0.25))*6'],
    curl: ['param', 'blen*(t - 0.2*Math.sin(t*2*Math.PI)), blen*0.2*(1 - Math.cos(t*2*Math.PI))'],
    leaf: ['param', 'blen*Math.sin(t*Math.PI), blen*0.25*Math.sin(2*t*Math.PI)'],
}

export function makeBranch([angle, len, dist], formula) {
    const [mode, text] = formula ? formulas[formula] : ['line', '']
    return { angle, len, dist, thickness: 1, mode, formula: text }
}

const shape = (thickness, branches, formula) => ({ thickness, branches, formula })

export const presets = {
    classic: shape(3, [[35, 0.35, 0.25], [35, 0.35, 0.5], [35, 0.35, 0.75]]),
    tree: shape(4, [[55, 0.42, 0.25], [55, 0.3, 0.5], [55, 0.18, 0.75]]),
    star: shape(6, [[30, 0.5, 0.45]]),
    lace: shape(2, [[60, 0.22, 0.2], [60, 0.3, 0.38], [45, 0.34, 0.56], [35, 0.26, 0.72], [25, 0.18, 0.86]]),
    crystal: shape(5, [[75, 0.28, 0.35], [40, 0.4, 0.62]]),
    needles: shape(2, [[20, 0.45, 0.15], [20, 0.4, 0.4], [20, 0.3, 0.65]]),
    waves: shape(3, [[45, 0.4, 0.3], [45, 0.3, 0.6]], 'wave'),
    leaves: shape(2, [[50, 0.45, 0.3], [40, 0.35, 0.65]], 'leaf'),
    hooks: shape(3, [[55, 0.35, 0.3], [55, 0.3, 0.55], [45, 0.22, 0.8]], 'hook'),
}

export function makeParams(name = 'classic') {
    const preset = presets[name]
    return {
        length: 220,
        thickness: preset.thickness,
        stemThickness: 1,
        rotationStep: 60,
        loopEnabled: true,
        loopRadius: 6,
        loopOffset: 6,
        color: '#ffffff',
        branches: preset.branches.map((b) => makeBranch(b, preset.formula)),
    }
}
