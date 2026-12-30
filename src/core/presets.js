// Ready-made formulas and shapes. Names are translated in i18n.js by their keys.
export const formulas = {
    wave: ['y=f(x)', 'Math.sin(t*Math.PI*6)*blen*0.09'],
    arc: ['y=f(x)', 'Math.sin(t*Math.PI)*blen*0.17'],
    hook: ['y=f(x)', 't**3*blen*0.35'],
    zigzag: ['y=f(x)', 'Math.asin(Math.sin(t*22))*blen*0.07'],
    curl: ['param', 'blen*(t - 0.2*Math.sin(t*2*Math.PI)), blen*0.2*(1 - Math.cos(t*2*Math.PI))'],
    leaf: ['param', 'blen*Math.sin(t*Math.PI), blen*0.25*Math.sin(2*t*Math.PI)'],
}

// Ready-made L-systems (the method 'lsystem'). Rules: one "symbol=text" per line.
// F and G draw, + and - turn by the angle, [ and ] make a branch; see lsystem.js.
// heading is the direction of the first line in degrees: 0 right, 90 down.
// thickness is the line width that suits the preset: a dense curve needs thin lines.
export const lsystems = {
    koch: { axiom: 'F--F--F', rules: 'F=F+F--F+F', angle: 60, heading: 60, depth: 3, thickness: 2 },
    dragon: { axiom: 'FX', rules: 'X=X+YF+\nY=-FX-Y', angle: 90, heading: 0, depth: 8, thickness: 1.4 },
    hilbert: { axiom: 'A', rules: 'A=+BF-AFA-FB+\nB=-AF+BFB+FA-', angle: 90, heading: 0, depth: 4, thickness: 1.6 },
    sierpinski: { axiom: 'F', rules: 'F=G-F-G\nG=F+G+F', angle: 60, heading: 0, depth: 5, thickness: 1.4 },
    gosper: { axiom: 'F', rules: 'F=F-G--G+F++FF+G-\nG=+F-GG--G-F++F+G', angle: 60, heading: 0, depth: 3, thickness: 1.4 },
    antikoch: { axiom: 'F--F--F', rules: 'F=F-F++F-F', angle: 60, heading: 60, depth: 3, thickness: 2 },
    cesaro: { axiom: 'F--F--F', rules: 'F=F+F--F+F', angle: 85, heading: 60, depth: 3, thickness: 1.6 },
    penta: { axiom: 'F-F-F-F-F', rules: 'F=F-F++F+F-F-F', angle: 72, heading: 0, depth: 3, thickness: 1.4 },
    plant: { axiom: 'X', rules: 'X=F+[[X]-X]-F[-FX]+X\nF=FF', angle: 25, heading: -90, depth: 4, thickness: 1.6 },
}

// the L-system of a model without the line width, which is a setting of its own
export const systemOf = ({ thickness, ...system }) => system

// Ready-made Koch snowflakes with copies inside, held together by spokes
// Every example sets all the numbers, so that it does not depend on the last one.
const kochExample = (own) => ({
    kochDepth: 3, kochRings: 1, kochScale: 0.6, kochTwist: 0, kochSpokes: false, kochFill: false, kochFillShift: 25, kochOutline: true, kochFillDepth: 0, kochFillKind: 'triangles', kochInvert: false, ...own,
})
export const kochExamples = {
    threeRings: kochExample({ kochRings: 3, kochTwist: 20, kochSpokes: true }),
    twoRings: kochExample({ kochRings: 2, kochScale: 0.55, kochSpokes: true }),
    triangles: kochExample({ kochFill: true, kochFillShift: 25 }),
    solid: kochExample({ kochFill: true, kochFillKind: 'solid', kochOutline: false }),
    holes: kochExample({ kochDepth: 4, kochFill: true, kochFillShift: 40, kochFillDepth: 1, kochInvert: true, kochOutline: false }),
    frill: kochExample({ kochDepth: 4, kochFill: true, kochFillShift: 50, kochFillDepth: 2, kochOutline: false }),
}

// Ready-made crystals of the DLA method: the number that picks the crystal, and its stickiness
export const crystals = {
    starry: { seed: 3, stickiness: 0.6 },
    lacy: { seed: 6, stickiness: 0.2 },
    bulbs: { seed: 2, stickiness: 0.8 },
}

// Ready-made snow crystals of the Reiter method: the water the air holds (beta)
// and how much of it freezes at once (gamma) decide how the crystal looks
export const reiters = {
    fern: { alpha: 1, beta: 0.5, gamma: 0.0005 },
    star: { alpha: 1, beta: 0.4, gamma: 0.0001 },
    ribs: { alpha: 1, beta: 0.6, gamma: 0.0001 },
    lace: { alpha: 1, beta: 0.7, gamma: 0.0001 },
    plate: { alpha: 1, beta: 0.8, gamma: 0.0001 },
    frost: { alpha: 2, beta: 0.5, gamma: 0.0005 },
}

// Teeth of the Koch method: x goes from 0 to 1 along a segment, y is the height
// out of it as a part of the segment (blen is 1). [mode, formula]
export const toothFormulas = {
    toothSpike: ['y=f(x)', 'Math.max(0, 0.5 - Math.abs(x - 0.5))'],
    toothRound: ['y=f(x)', 'Math.sin(x*Math.PI)*0.3'],
    toothWave: ['y=f(x)', 'Math.sin(x*Math.PI*2)*0.15'],
    toothDent: ['y=f(x)', '-Math.max(0, 0.5 - Math.abs(x - 0.5))*0.6'],
    toothSaw: ['y=f(x)', '(x*3 % 1)*0.2'],
    toothCurl: ['param', 't - 0.15*Math.sin(t*2*Math.PI), 0.2*(1 - Math.cos(t*2*Math.PI))'],
}

// what a mode of the tooth shows before the user types
export const toothDefaults = { 'y=f(x)': toothFormulas.toothRound[1], param: 't, Math.sin(t*Math.PI)*0.3' }

// examples of the formula help: [name key, mode, formula]
export const helpExamples = [
    ['helpSlope', 'y=f(x)', 'x*0.4'],
    ['helpBend', 'y=f(x)', 'x*x/blen*0.5'],
    ['helpBump', 'y=f(x)', 'Math.sin(t*Math.PI)*blen*0.25'],
    ['helpWaves', 'y=f(x)', 'Math.sin(t*Math.PI*4)*blen*0.12'],
    ['helpScallops', 'y=f(x)', 'Math.abs(Math.sin(t*Math.PI*3))*blen*0.18'],
    ['helpSShape', 'param', 'blen*t, blen*0.2*Math.sin(t*Math.PI*2)'],
    ['helpRing', 'param', 'blen/2*(1 - Math.cos(t*2*Math.PI)), blen/3*Math.sin(t*2*Math.PI)'],
    ['helpSpiral', 'param', 'blen*t*Math.cos(t*5), blen*t*0.6*Math.sin(t*5)'],
]

export function makeBranch([angle, len, dist], formula) {
    const [mode, text] = formula ? formulas[formula] : ['line', '']
    return { angle, len, dist, thickness: 1, mode, formula: text }
}

const shape = (thickness, branches, formula) => ({ thickness, branches, formula })

export const presets = {
    classic: shape(2, [[35, 0.35, 0.25], [35, 0.35, 0.5], [35, 0.35, 0.75]]),
    tree: shape(2.4, [[55, 0.42, 0.25], [55, 0.3, 0.5], [55, 0.18, 0.75]]),
    star: shape(3, [[30, 0.5, 0.45]]),
    lace: shape(1.4, [[60, 0.22, 0.2], [60, 0.3, 0.38], [45, 0.34, 0.56], [35, 0.26, 0.72], [25, 0.18, 0.86]]),
    crystal: shape(2.8, [[75, 0.28, 0.35], [40, 0.4, 0.62]]),
    needles: shape(1.4, [[20, 0.45, 0.15], [20, 0.4, 0.4], [20, 0.3, 0.65]]),
    waves: shape(2, [[45, 0.4, 0.3], [45, 0.3, 0.6]], 'wave'),
    leaves: shape(1.4, [[50, 0.45, 0.3], [40, 0.35, 0.65]], 'leaf'),
    hooks: shape(2, [[55, 0.35, 0.3], [55, 0.3, 0.55], [45, 0.22, 0.8]], 'hook'),
    // after the types of real snow crystals
    dendrite: shape(1.6, [[55, 0.13, 0.22], [55, 0.19, 0.36], [55, 0.2, 0.5], [55, 0.17, 0.64], [55, 0.12, 0.78]]),
    plate: shape(3.2, [[60, 0.3, 0.55], [60, 0.22, 0.78], [30, 0.2, 0.3]]),
    sector: shape(2.2, [[90, 0.16, 0.38], [65, 0.3, 0.6], [35, 0.2, 0.86]]),
    feather: shape(1.4, [[40, 0.16, 0.2], [40, 0.22, 0.34], [40, 0.24, 0.48], [40, 0.2, 0.62], [40, 0.15, 0.76], [40, 0.1, 0.9]]),
    fan: shape(2.4, [[25, 0.3, 0.5], [50, 0.26, 0.68], [75, 0.2, 0.86]]),
    curls: shape(2, [[50, 0.3, 0.4], [50, 0.28, 0.7]], 'curl'),
}

export function makeParams(name = 'classic') {
    const preset = presets[name]
    return {
        method: 'branches', // or 'dla': a random crystal, 'koch': the Koch snowflake, 'lsystem', 'reiter', 'photo'
        seed: 1, // which crystal
        stickiness: 1, // 0.05..1: the higher, the more airy the crystal
        kochDepth: 3, // 1..4: how many times the sides of the Koch snowflake grow bumps
        kochTooth: { mode: 'line', formula: '' }, // 'line': the classic bump, else a formula
        kochRings: 1, // 1..6: copies of the snowflake inside, each smaller by kochScale
        kochScale: 0.6, // 0.3..0.9
        kochTwist: 0, // degrees: every copy is turned by this much more than the one outside
        reiterAlpha: 1, // 0.5..2.5: how fast the water spreads
        reiterBeta: 0.5, // 0.2..0.95: the water in the air
        reiterGamma: 5, // 0..100 (in 0.0001): the water that freezes at once
        reiterRule: 'water', // 'water': the Reiter model; 'one', 'odd': the Packard rules
        reiterGrid: 36, // 12..60: cells from the centre to the edge
        kochFill: false, // inscribed triangles in every triangle of the snowflake
        kochFillShift: 25, // 10..50: where their vertices lie on the sides, in percent
        kochFillDepth: 0, // 0..3: how many times a triangle is inscribed again in the corners that are left
        kochFillKind: 'triangles', // or 'solid': the whole snowflake, filled
        kochInvert: false, // triangles as holes in the solid snowflake
        kochOutline: true, // the line of the snowflake; with a fill it can be left out
        kochSpokes: false, // three lines through the centre that hold the rings together
        lsystem: systemOf(lsystems.koch), // axiom, rules, angle, heading, depth
        photoCrystal: 'big', // which traced crystal: a key of photo-data.js
        photoOutline: 'sharp', // or 'fourier': the outline as a series of harmonics
        photoTerms: 40, // 3..40: harmonics of the series
        photoDetail: 100, // 10..100: how many of the ridges inside are drawn, percent
        photoJoin: true, // keep only what prints as one piece, with bridges over the gaps
        photoFixed: false, // work the pattern out for the diameter photoPattern, then scale it to the real one
        photoPattern: 300, // mm
        length: 50, // arm, mm: half of the diameter
        height: 3, // printed height, mm
        thickness: preset.thickness,
        stemThickness: 1,
        stem: { len: 1, mode: 'line', formula: '' }, // len: the whole arm
        rotationStep: 60,
        loopEnabled: true,
        loopShape: 'circle', // see loopShapes in loop.js
        loopRadius: 4,
        loopOffset: 3,
        color: '#ffffff',
        branches: preset.branches.map((b) => makeBranch(b, preset.formula)),
    }
}
