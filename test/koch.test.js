import { test } from 'node:test'
import assert from 'node:assert/strict'
import { grownStrokes, loopRing, snowflakeStrokes } from '../src/core/geometry.js'
import { koch } from '../src/core/koch.js'
import { bounds, generatePolygons } from '../src/core/polygons.js'
import { makeParams } from '../src/core/presets.js'
import { parseModel, serialize } from '../src/core/share.js'
import { unionOutline } from '../src/core/union.js'

const fractal = (overrides) => ({ ...makeParams(), method: 'koch', loopEnabled: false, ...overrides })
const perimeter = (points) =>
    points.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - points[i][0], y - points[i][1]), 0)

test('every level makes the line 4/3 as long, with 3 * 4^n segments', () => {
    const side = 50 * Math.sqrt(3)
    for (const depth of [1, 2, 3, 4]) {
        const { points } = koch({ depth, radius: 50 })
        assert.equal(points.length - 1, 3 * 4 ** depth)
        assert.ok(Math.abs(perimeter(points) - 3 * side * (4 / 3) ** depth) < 1e-6, `depth ${depth}`)
    }
})

function inside([x, y], polygon) {
    let odd = false
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const [ax, ay] = polygon[i]
        const [bx, by] = polygon[j]
        if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) odd = !odd
    }
    return odd
}

test('the line is closed, mirrored and has a corner at the top', () => {
    const { points, top, reach } = koch({ depth: 3, radius: 50 })
    assert.deepEqual(points[0].map((v) => +v.toFixed(9)), points.at(-1).map((v) => +v.toFixed(9)))
    for (const [x, y] of points)
        assert.ok(points.some(([u, v]) => Math.hypot(u + x, v - y) < 1e-6), `${x} ${y}`)
    assert.ok(Math.abs(top - 50) < 1e-9)
    assert.ok(reach > 49.9 && reach < 51, `reach ${reach}`)
})

test('the depth is kept between 1 and 4', () => {
    assert.equal(koch({ depth: 0, radius: 50 }), koch({ depth: 1, radius: 50 }))
    assert.equal(koch({ depth: 9, radius: 50 }), koch({ depth: 4, radius: 50 }))
    assert.equal(koch({ depth: 2.4, radius: 50 }), koch({ depth: 2, radius: 50 }))
})

test('the snowflake is about the chosen size and does not need the arms', () => {
    for (const length of [20, 50, 100]) {
        const strokes = snowflakeStrokes(fractal({ length, rotationStep: 30 }))
        assert.equal(strokes.length, 1)
        const radius = Math.max(...strokes[0].points.map(([x, y]) => Math.hypot(x, y)))
        assert.ok(radius > length * 0.99 && radius < length * 1.02, `${length}: ${radius}`)
    }
})

// one connected piece: a single outer loop, the rest are holes inside it
test('the snowflake with its loop is one solid piece', () => {
    for (const kochDepth of [1, 3, 4]) {
        const p = fractal({ kochDepth, loopEnabled: true, thickness: 1.6 })
        const loops = unionOutline(generatePolygons(p))
        const outer = loops.filter(
            (loop) => loops.filter((other) => other !== loop && inside(loop[0], other)).length === 0
        )
        assert.equal(outer.length, 1, `depth ${kochDepth}`)
        const [, minY] = bounds(generatePolygons(p))
        assert.ok(Math.abs(loopRing(p).y - loopRing(p).outerR - minY) < 0.2)
    }
})

test('it grows along the line, and the loop comes last', () => {
    const p = fractal({ loopEnabled: true })
    assert.deepEqual(grownStrokes(p, 1), snowflakeStrokes(p))
    const half = grownStrokes(p, 0.5)
    assert.equal(half.length, 1)
    assert.ok(Math.abs(perimeter(half[0].points) / perimeter(snowflakeStrokes(p)[0].points) - 0.5) < 0.01)
})

test('a model file keeps the method and limits the depth', () => {
    const back = parseModel(serialize({ ...makeParams(), method: 'koch', kochDepth: 2 }))
    assert.equal(back.method, 'koch')
    assert.equal(back.kochDepth, 2)
    for (const [given, expected] of [[99, 4], [0, 1], [2.6, 3], ['x', 3]]) {
        const text = serialize({ ...makeParams(), method: 'koch', kochDepth: given })
        assert.equal(parseModel(text).kochDepth, expected, `${given}`)
    }
})
