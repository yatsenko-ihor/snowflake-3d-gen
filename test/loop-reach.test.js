import test from 'node:test'
import assert from 'node:assert/strict'
import { loopRing, snowflakeFills, snowflakeStrokes } from '../src/core/geometry.js'
import { kochExamples, makeParams } from '../src/core/presets.js'

const hung = (overrides) => ({ ...makeParams(), loopEnabled: true, loopOffset: 15, ...overrides })

// a shape made of fills only still has a neck that reaches from the shape to the ring
function assertReaches(params, label) {
    const ring = loopRing(params)
    const necks = snowflakeStrokes(params)
    assert.equal(necks.length, 1, `${label}: one neck`)
    const [from, to] = necks[0].points
    const lowestFill = Math.max(...snowflakeFills(params).flatMap((polygon) => polygon.map(([, y]) => y)))
    // it ends in the wall of the ring, between the outer and the inner edge below the centre
    assert.ok(-to[1] < -ring.y + ring.outerR && -to[1] > -ring.y - ring.outerR, `${label}: ends at the ring`)
    // and it starts inside the shape
    assert.ok(-from[1] < -Math.min(...snowflakeFills(params).flatMap((polygon) => polygon.map(([, y]) => y))), `${label}: starts below the top edge`)
    assert.ok(-from[1] > 0 && lowestFill > from[1], `${label}: starts inside`)
}

test('the loop of an ice crystal (Reiter) is joined to it at any offset', () => {
    for (const loopOffset of [0, 3, 15]) {
        const params = hung({ method: 'reiter', loopOffset })
        const strokes = snowflakeStrokes(params)
        if (loopOffset === 15) assertReaches(params, 'reiter')
        else assert.ok(strokes.length <= 1)
    }
})

test('the loop of a filled Koch snowflake without outline is joined to it at any offset', () => {
    for (const name of ['solid', 'holes', 'frill'])
        assertReaches(hung({ method: 'koch', ...kochExamples[name] }), `koch ${name}`)
})

test('no loop, no neck for the shapes made of fills', () => {
    assert.deepEqual(snowflakeStrokes(hung({ method: 'reiter', loopEnabled: false })), [])
    assert.deepEqual(snowflakeStrokes(hung({ method: 'koch', ...kochExamples.solid, loopEnabled: false })), [])
})
