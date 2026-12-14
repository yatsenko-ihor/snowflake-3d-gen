import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crystal } from '../src/core/dla.js'
import { grownStrokes, loopRing, snowflakeStrokes } from '../src/core/geometry.js'
import { bounds, generatePolygons } from '../src/core/polygons.js'
import { makeParams } from '../src/core/presets.js'
import { unionOutline } from '../src/core/union.js'

const dla = (overrides) => ({ ...makeParams(), method: 'dla', ...overrides })

test('the same seed gives the same crystal, another seed another one', () => {
    const options = { radius: 45, step: 2.8, stickiness: 1, arms: 6 }
    const first = crystal({ ...options, seed: 7 })
    assert.equal(crystal({ ...options, seed: 7 }), first)
    assert.notDeepEqual(crystal({ ...options, seed: 8 }).lines, first.lines)
})

test('a crystal is about the chosen size and mirrored', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
        const p = dla({ seed, loopEnabled: false })
        const points = snowflakeStrokes(p).flatMap((s) => s.points)
        const radius = Math.max(...points.map(([x, y]) => Math.hypot(x, y)))
        assert.ok(radius > 40 && radius < 53, `seed ${seed}: radius ${radius}`)
        for (const [x, y] of points)
            assert.ok(points.some(([u, v]) => Math.hypot(u + x, v - y) < 0.01), `seed ${seed}`)
    }
})

// one connected piece: a single outer loop, all the others are holes inside it
test('the crystal with its loop is one solid piece', () => {
    const inside = ([x, y], ring) => {
        let odd = false
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [ax, ay] = ring[i]
            const [bx, by] = ring[j]
            if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) odd = !odd
        }
        return odd
    }
    for (const seed of [1, 2, 3, 4, 5])
        for (const stickiness of [1, 0.1]) {
            const loops = unionOutline(generatePolygons(dla({ seed, stickiness })))
            const outer = loops.filter(
                (loop) => loops.filter((other) => other !== loop && inside(loop[0], other)).length === 0
            )
            assert.equal(outer.length, 1, `seed ${seed}, stickiness ${stickiness}`)
        }
})

test('the loop sits on top and the growth ends with the whole crystal', () => {
    const p = dla({ seed: 3 })
    const [, minY] = bounds(generatePolygons(p))
    assert.ok(Math.abs(loopRing(p).y - loopRing(p).outerR - minY) < 0.2)
    assert.deepEqual(grownStrokes(p, 1), snowflakeStrokes(p))
    assert.ok(grownStrokes(p, 0.3).length < snowflakeStrokes(p).length)
})

test('the chosen diameter is reached at every size', () => {
    for (const length of [20, 50, 100, 150])
        for (const stickiness of [1, 0.05]) {
            const p = dla({ length, stickiness, thickness: 1.2, loopEnabled: false })
            const radius = Math.max(
                ...snowflakeStrokes(p).flatMap((s) => s.points.map(([x, y]) => Math.hypot(x, y)))
            )
            assert.ok(radius > length * 0.8 && radius < length * 1.1, `${length}/${stickiness}: ${radius}`)
        }
})
