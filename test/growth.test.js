import { test } from 'node:test'
import assert from 'node:assert/strict'
import { grownStrokes, snowflakeStrokes } from '../src/core/geometry.js'
import { growthPieces } from '../src/core/polygons.js'
import { makeParams, presets } from '../src/core/presets.js'
import { params } from './helpers.js'

const lengths = (strokes) =>
    strokes.map((s) =>
        s.points.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - s.points[i][0], y - s.points[i][1]), 0)
    )

test('nothing at the start, the whole snowflake at the end', () => {
    for (const name of Object.keys(presets)) {
        const p = makeParams(name)
        assert.equal(grownStrokes(p, 0).length, 0, name)
        assert.deepEqual(grownStrokes(p, 1), snowflakeStrokes(p), name)
    }
})

test('a branch starts when the stem reaches it', () => {
    // stem 100, one branch in the middle 50 long: the growth ends at 100
    const p = params({}, { len: 0.5, dist: 0.5 })
    assert.deepEqual(lengths(grownStrokes(p, 0.4)).map(Math.round), [40])
    assert.deepEqual(lengths(grownStrokes(p, 0.7)).map(Math.round), [70, 20, 20])
})

test('3D growth: short pieces in the order in which they appear', () => {
    const p = params({}, { len: 0.5, dist: 0.5 })
    const pieces = growthPieces(p, 10)
    assert.equal(pieces.length, 20) // stem 100 and two branches of 50
    assert.deepEqual(pieces.map((q) => q.at), pieces.map((q) => q.at).sort((a, b) => a - b))
    assert.equal(pieces.filter((q) => q.at <= 40).length, 4)
    assert.equal(pieces.at(-1).at, 100)
    for (const name of Object.keys(presets))
        assert.ok(growthPieces(makeParams(name)).every((q) => Number.isFinite(q.at)), name)
})
