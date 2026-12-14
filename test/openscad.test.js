import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateSCADForCustom } from '../src/core/openscad.js'

const params = {
    length: 100,
    thickness: 4,
    stemThickness: 1,
    branchCount: 1,
    branchSpec: '45:0.5:0.5:1',
    rotationStep: 60,
    loopEnabled: false,
}

function segments(scad) {
    const re = /translate\(\[(\S+), (\S+), 0\]\) rotate\((\S+)\) square\(\[(\S+), (\S+)\]/g
    return [...scad.matchAll(re)].map((m) => {
        const [x, y, angle, len, width] = m.slice(1).map(Number)
        return { x, y, angle, len, width }
    })
}

test('SCAD stem is centred on its axis', () => {
    // first arm points to -90 degrees: from (0, 0) to (0, -100)
    const stem = segments(generateSCADForCustom(params))[0]
    assert.ok(Math.abs(stem.x) < 1e-3, `x = ${stem.x}`)
    assert.ok(Math.abs(stem.y + 50) < 1e-3, `y = ${stem.y}`)
    assert.ok(Math.abs(stem.len - 100) < 1e-3)
})
