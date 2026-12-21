import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loopRing, snowflakeStrokes, grownStrokes, lsystemInfo } from '../src/core/geometry.js'
import { MAX_DEPTH, MAX_SEGMENTS, expand, lsystem, parseRules } from '../src/core/lsystem.js'
import { bounds, generatePolygons } from '../src/core/polygons.js'
import { lsystems, makeParams, systemOf } from '../src/core/presets.js'
import { parseModel, serialize } from '../src/core/share.js'
import { unionOutline } from '../src/core/union.js'

const run = (name, overrides = {}, radius = 50) => lsystem({ ...lsystems[name], ...overrides, radius })
const model = (overrides = {}, system = {}) => ({
    ...makeParams(),
    method: 'lsystem',
    loopEnabled: false,
    ...overrides,
    lsystem: { ...systemOf(lsystems.koch), ...system },
})
const outerLoops = (polygons) => {
    const inside = ([x, y], ring) => {
        let odd = false
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [ax, ay] = ring[i]
            const [bx, by] = ring[j]
            if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) odd = !odd
        }
        return odd
    }
    const loops = unionOutline(polygons)
    return loops.filter((loop) => loops.filter((other) => other !== loop && inside(loop[0], other)).length === 0)
}

test('rules are read from lines, with = or -> or :, and bad lines are reported', () => {
    const { rules, errors } = parseRules('F = F+F--F+F\nG->GG\nX: \n  ;Y=\u2192\nnonsense\n=F')
    assert.deepEqual([...rules], [['F', 'F+F--F+F'], ['G', 'GG'], ['X', ''], ['Y', '\u2192']])
    assert.deepEqual(errors, ['nonsense', '=F'])
    assert.equal(parseRules('F=' + 'F'.repeat(500)).errors.length, 1)
    assert.equal(parseRules('A=B\n'.repeat(100)).errors.length, 1)
})

test('the line counts of the classic curves', () => {
    const count = (name, depth) => run(name, { depth }).segments
    for (const depth of [1, 2, 3, 4]) assert.equal(count('koch', depth), 3 * 4 ** depth)
    assert.equal(count('dragon', 10), 2 ** 10)
    assert.equal(count('hilbert', 3), 4 ** 3 - 1)
    assert.equal(count('sierpinski', 5), 3 ** 5)
    assert.equal(count('gosper', 2), 7 ** 2)
})

test('the Hilbert curve visits every cell of a grid, one step at a time', () => {
    const { strokes } = run('hilbert', { depth: 3 }, 100)
    assert.equal(strokes.length, 1)
    const points = strokes[0].points
    const step = Math.hypot(points[1][0] - points[0][0], points[1][1] - points[0][1])
    points.slice(1).forEach(([x, y], i) =>
        assert.ok(Math.abs(Math.hypot(x - points[i][0], y - points[i][1]) - step) < 1e-9))
    const [x0, y0] = points[0]
    const key = ([x, y]) => `${Math.round((x - x0) / step)},${Math.round((y - y0) / step)}`
    assert.equal(new Set(points.map(key)).size, 64)
})

test('the drawing is fitted to the size and centred', () => {
    for (const name of Object.keys(lsystems)) {
        const result = run(name, {}, 40)
        assert.ok(Math.abs(result.reach - 40) < 1e-6, `${name}: ${result.reach}`)
        const points = result.strokes.flatMap((s) => s.points)
        const [minX, minY, maxX, maxY] = bounds([points])
        assert.ok(Math.abs(minX + maxX) < 40 * 1.5 && Math.abs(minY + maxY) < 40 * 1.5, name)
        assert.ok(result.top > 0 && Math.abs(result.topX) <= 40, name)
    }
})

test('a branch starts again at the place where it was opened', () => {
    const { strokes } = run('plant', { depth: 2 })
    assert.ok(strokes.length > 5)
    const points = strokes.flatMap((s) => s.points)
    for (const { points: line } of strokes.slice(1))
        assert.ok(points.some(([x, y]) => Math.hypot(x - line[0][0], y - line[0][1]) < 1e-9))
})

test('a closed curve goes over its first segment once more', () => {
    const [stroke] = snowflakeStrokes(model())
    assert.equal(stroke.points.length, 3 * 4 ** 3 + 2)
    assert.deepEqual(stroke.points[1], stroke.points.at(-1))
})

test('the limits keep a hostile system fast', () => {
    const started = Date.now()
    const bomb = { axiom: 'F', rules: 'F=FFFFFFFFFF', angle: 90, depth: 12 }
    const result = run('koch', bomb)
    assert.ok(result.limited)
    assert.ok(result.segments <= MAX_SEGMENTS)
    assert.ok(result.depth < 12)
    const many = lsystem({ axiom: 'X', rules: 'X=XXXXXX\nF=F', angle: 5, heading: 0, depth: 99, radius: 50 })
    assert.ok(Date.now() - started < 2000, 'took long')
    assert.equal(many.segments, 0)
    assert.equal(expand('F', new Map([['F', 'FF']]), 99).depth <= MAX_DEPTH + 99, true)
    // a rule that does nothing stops at once
    assert.equal(expand('F', new Map(), 12).limited, false)
})

test('nothing to draw or a broken system gives the first ready-made curve', () => {
    const classic = snowflakeStrokes(model())
    for (const system of [{ axiom: '', rules: '' }, { axiom: 'XY', rules: 'X=Y' }, { axiom: 'ff++-' }]) {
        const p = model({}, system)
        assert.equal(lsystemInfo(p).segments, 0, JSON.stringify(system))
        assert.deepEqual(snowflakeStrokes(p), classic)
    }
    assert.deepEqual(lsystemInfo(model({}, { rules: 'F=F+F\nbad line' })).errors, ['bad line'])
})

test('every ready-made curve with its loop is one solid piece', () => {
    for (const name of Object.keys(lsystems)) {
        const p = model({ loopEnabled: true, thickness: lsystems[name].thickness }, systemOf(lsystems[name]))
        assert.equal(outerLoops(generatePolygons(p)).length, 1, name)
        const [, minY] = bounds(generatePolygons(p))
        assert.ok(Math.abs(loopRing(p).y - loopRing(p).outerR - minY) < 0.2, name)
    }
})

test('it grows along the lines', () => {
    const p = model({ loopEnabled: true }, systemOf(lsystems.dragon))
    assert.deepEqual(grownStrokes(p, 1), snowflakeStrokes(p))
    const count = (strokes) => strokes.reduce((sum, s) => sum + s.points.length, 0)
    const half = grownStrokes(p, 0.5)
    assert.ok(Math.abs(count(half) / count(snowflakeStrokes(p)) - 0.5) < 0.01)
    assert.ok(half.every((s) => s.points.length > 1))
})

test('a model file keeps the L-system and checks it', () => {
    const p = model({}, systemOf(lsystems.hilbert))
    const back = parseModel(serialize(p))
    assert.equal(back.method, 'lsystem')
    assert.deepEqual(back.lsystem, systemOf(lsystems.hilbert))
    assert.deepEqual(snowflakeStrokes(back), snowflakeStrokes(p))
    const text = JSON.stringify({
        format: 'snowflake-lab', version: 1,
        params: { ...makeParams(), method: 'lsystem', lsystem: { axiom: 7, rules: 'F'.repeat(9999), angle: 'x', heading: 1e9, depth: 99 } },
    })
    const odd = parseModel(text).lsystem
    assert.equal(odd.axiom, lsystems.koch.axiom)
    assert.ok(odd.rules.length <= 24 * 204)
    assert.equal(odd.angle, lsystems.koch.angle)
    assert.equal(odd.heading, 360)
    assert.equal(odd.depth, MAX_DEPTH)
})
