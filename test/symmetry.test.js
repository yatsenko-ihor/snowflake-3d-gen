import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateSCADForCustom } from '../src/core/openscad.js'
import { generatePolygonsForCustom } from '../src/core/polygons.js'
import snowflake from '../src/methods/snowflake.js'

const base = {
    length: 100,
    thickness: 4,
    stemThickness: 1,
    branchCount: 1,
    branchSpec: '45:0.5:0.5:1',
    rotationStep: 360, // a single vertical arm: the mirror axis is x = 0
    loopEnabled: false,
}

const formulas = {
    param: 't*blen, Math.sin(t*3)*10',
    'y=f(x)': 'Math.sin(x*0.1)*10',
}

// every point must have a twin reflected across x = 0
function assertMirrored(points) {
    for (const [x, y] of points) {
        const twin = points.some(
            ([u, v]) => Math.abs(u + x) < 0.01 && Math.abs(v - y) < 0.01
        )
        assert.ok(twin, `no mirror for (${x.toFixed(3)}, ${y.toFixed(3)})`)
    }
}

for (const [mode, formula] of Object.entries(formulas)) {
    const params = { ...base, branchModes: [mode], branchFormulas: [formula] }

    test(`${mode}: preview and STL branches are mirrored`, () => {
        assertMirrored(generatePolygonsForCustom(params).flat())
    })

    test(`${mode}: SCAD branches are mirrored`, () => {
        const re = /translate\(\[(\S+), (\S+), 0\]\)/g
        const scad = generateSCADForCustom(params)
        assertMirrored([...scad.matchAll(re)].map((m) => [+m[1], +m[2]]))
    })

    test(`${mode}: canvas branches are mirrored`, () => {
        const points = []
        const record = (x, y) => points.push([x, y])
        const noop = () => {}
        const ctx = {
            moveTo: record,
            lineTo: record,
            beginPath: noop,
            stroke: noop,
        }
        snowflake.draw.call({ params }, {}, ctx)
        assertMirrored(points)
    })
}
