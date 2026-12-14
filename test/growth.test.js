import { test } from 'node:test'
import assert from 'node:assert/strict'
import { grownStrokes, snowflakeStrokes } from '../src/core/geometry.js'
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
