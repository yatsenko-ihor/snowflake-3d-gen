import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateSCAD } from '../src/core/openscad.js'
import { generatePolygons } from '../src/core/polygons.js'
import snowflake from '../src/methods/snowflake.js'
import { params } from './helpers.js'

const formulas = {
    param: 't*blen, Math.sin(t*3)*10',
    'y=f(x)': 'Math.sin(x*0.1)*10',
}

// every point must have a twin reflected across x = 0
function assertMirrored(points) {
    assert.ok(points.length > 20)
    for (const [x, y] of points) {
        const twin = points.some(
            ([u, v]) => Math.abs(u + x) < 0.01 && Math.abs(v - y) < 0.01
        )
        assert.ok(twin, `no mirror for (${x.toFixed(3)}, ${y.toFixed(3)})`)
    }
}

for (const [mode, formula] of Object.entries(formulas)) {
    const p = params({}, { mode, formula })

    test(`${mode}: preview and STL branches are mirrored`, () => {
        assertMirrored(generatePolygons(p).flat())
    })

    test(`${mode}: SCAD branches are mirrored`, () => {
        const centres = generateSCAD(p).matchAll(/translate\(\[(\S+), (\S+), 0\]\)/g)
        assertMirrored([...centres].map((m) => [+m[1], +m[2]]))
    })

    test(`${mode}: canvas branches are mirrored`, () => {
        const points = []
        const record = (x, y) => points.push([x, y])
        const noop = () => {}
        const ctx = { moveTo: record, lineTo: record, beginPath: noop, stroke: noop }
        snowflake.draw(ctx, p)
        assertMirrored(points)
    })
}
