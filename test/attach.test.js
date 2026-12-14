import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateSCADForCustom } from '../src/core/openscad.js'
import { generatePolygonsForCustom } from '../src/core/polygons.js'
import snowflake from '../src/methods/snowflake.js'

const base = {
    length: 100,
    thickness: 3,
    stemThickness: 1,
    branchCount: 1,
    branchSpec: '45:0.3:0.5:1',
    rotationStep: 60,
    loopEnabled: true,
    loopRadius: 6,
}

// With thickness 3 the ring wall spans radii 4..6 around (0, -100 - offset).
// The first arm points up, and its stem must end inside that wall.
function assertInWall(tipY, offset) {
    const distance = tipY - (-100 - offset)
    assert.ok(distance > 4 && distance < 6, `stem ends ${distance} from centre`)
}

for (const loopOffset of [6, 15]) {
    const params = { ...base, loopOffset }

    test(`offset ${loopOffset}: preview and STL loop is attached`, () => {
        const stem = generatePolygonsForCustom(params)[0]
        assertInWall(Math.min(...stem.map((p) => p[1])), loopOffset)
    })

    test(`offset ${loopOffset}: SCAD loop is attached`, () => {
        const m = generateSCADForCustom(params).match(
            /translate\(\[\S+, (\S+), 0\]\) rotate\(\S+\) square\(\[(\S+),/
        )
        assertInWall(Number(m[1]) - Number(m[2]) / 2, loopOffset)
    })

    test(`offset ${loopOffset}: canvas loop is attached`, () => {
        const ends = []
        const noop = () => {}
        const ctx = new Proxy(
            { lineTo: (x, y) => ends.push(y) },
            { get: (t, k) => t[k] ?? noop, set: () => true }
        )
        snowflake.draw.call({ params }, {}, ctx)
        assertInWall(ends[0], loopOffset)
    })
}

test('angle 0 stays 0 in preview and STL', () => {
    const polygons = generatePolygonsForCustom({
        ...base,
        rotationStep: 360,
        loopEnabled: false,
        branchSpec: '0:0.3:0.5:1',
    })
    for (const [x] of polygons.flat()) assert.ok(Math.abs(x) <= 1.5 + 1e-9)
})
