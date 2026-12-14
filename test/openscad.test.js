import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateSCAD } from '../src/core/openscad.js'
import { params } from './helpers.js'

test('SCAD stem is centred on its axis', () => {
    const [x, y, length] = generateSCAD(params())
        .match(/translate\(\[(\S+), (\S+), 0\]\) rotate\(\S+\) square\(\[(\S+),/)
        .slice(1)
        .map(Number)
    assert.deepEqual([x, y, length], [0, -50, 100])
})
