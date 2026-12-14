import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generatePolygonsForCustom } from '../src/core/polygons.js'

test('the loop in preview and STL has a hole', () => {
    const polygons = generatePolygonsForCustom({
        length: 100,
        thickness: 4,
        stemThickness: 1,
        branchCount: 1,
        branchSpec: '45:0.5:0.5:1',
        rotationStep: 60,
        loopEnabled: true,
        loopRadius: 6,
        loopOffset: 6,
    })
    const loops = polygons.filter((p) => p.hole)
    assert.equal(loops.length, 1)
    // same inner radius as the SCAD export: 6 - 4 / 2 - 0.5
    const [x, y] = loops[0].hole[0]
    assert.ok(Math.abs(Math.hypot(x, y + 106) - 3.5) < 1e-6)
})
