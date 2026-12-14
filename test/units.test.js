import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MIN_WIDTH, snowflakeStrokes } from '../src/core/geometry.js'
import { generateSCAD } from '../src/core/openscad.js'
import { modelSize } from '../src/core/polygons.js'
import { makeParams, presets } from '../src/core/presets.js'
import { params } from './helpers.js'

test('every preset is an ornament about 10 cm across with printable lines', () => {
    for (const name of Object.keys(presets)) {
        const p = makeParams(name)
        const [width, height] = modelSize(p)
        assert.ok(width > 80 && width < 125, `${name}: ${width} mm wide`)
        assert.ok(height > 90 && height < 135, `${name}: ${height} mm high`)
        for (const stroke of snowflakeStrokes(p)) assert.ok(stroke.width >= MIN_WIDTH, name)
    }
})

test('a thin line is widened to the printable minimum', () => {
    const strokes = snowflakeStrokes(params({ thickness: 1.2 }, { thickness: 0.1 }))
    assert.equal(strokes[1].width, MIN_WIDTH)
})

test('SCAD uses the print height', () => {
    assert.match(generateSCAD(params({ height: 4 })), /linear_extrude\(height = 4\)/)
})
