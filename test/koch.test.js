import { test } from 'node:test'
import assert from 'node:assert/strict'
import { grownStrokes, loopRing, snowflakeStrokes, toothError } from '../src/core/geometry.js'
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

const withTooth = (mode, formula, overrides) =>
    fractal({ kochTooth: { mode, formula }, ...overrides })

test('a tooth formula changes the line but keeps the size and the corners', () => {
    const classic = snowflakeStrokes(fractal({ kochDepth: 2 }))[0].points
    for (const formula of ['Math.sin(x*Math.PI)*0.3', '-Math.max(0, 0.5 - Math.abs(x - 0.5))*0.6', '(x*3 % 1)*0.2']) {
        const p = withTooth('y=f(x)', formula, { kochDepth: 2 })
        const points = snowflakeStrokes(p)[0].points
        assert.notDeepEqual(points, classic)
        const radius = Math.max(...points.map(([x, y]) => Math.hypot(x, y)))
        assert.ok(Math.abs(radius - 50) < 1e-6, `${formula}: ${radius}`)
        // the top corner of the triangle stays on the axis, near the edge
        assert.ok(points.some(([x, y]) => Math.abs(x) < 1e-6 && y < -40 && y > -50.001), formula)
    }
})

test('the classic bump written as a formula gives the classic line', () => {
    const formula = 'Math.max(0, Math.min(x - 1/3, 2/3 - x))*Math.sqrt(3)'
    const classic = snowflakeStrokes(fractal({ kochDepth: 2 }))[0].points
    const custom = snowflakeStrokes(withTooth('y=f(x)', formula, { kochDepth: 2 }))[0].points
    assert.equal(custom.length, classic.length)
    custom.forEach(([x, y], i) => assert.ok(Math.hypot(x - classic[i][0], y - classic[i][1]) < 1e-6, `${i}`))
})

test('a param tooth works and its ends are put on (0, 0) and (1, 0)', () => {
    const p = withTooth('param', 't + 0.2, Math.sin(t*Math.PI)*0.3', { kochDepth: 1 })
    const points = snowflakeStrokes(p)[0].points
    assert.ok(points.length > 3 * 10)
    assert.ok(Math.abs(Math.max(...points.map(([x, y]) => Math.hypot(x, y))) - 50) < 1e-6)
})

test('a deep line with a formula keeps a sensible number of segments', () => {
    for (const kochDepth of [1, 2, 3, 4]) {
        const points = snowflakeStrokes(withTooth('y=f(x)', 'Math.sin(x*Math.PI)*0.3', { kochDepth }))[0].points
        assert.ok(points.length < 4000, `depth ${kochDepth}: ${points.length}`)
    }
})

test('a broken formula draws the classic line and the editor reports it', () => {
    const classic = snowflakeStrokes(fractal())
    for (const formula of ['x +', 'nothing*2', '1/0', 'x, x']) {
        const p = withTooth('y=f(x)', formula)
        assert.deepEqual(snowflakeStrokes(p), classic, formula)
        assert.ok(toothError(p.kochTooth), formula)
    }
    assert.equal(toothError({ mode: 'y=f(x)', formula: 'Math.sin(x*3)*0.2' }), null)
    assert.equal(toothError({ mode: 'line', formula: '' }), null)
})

test('the loop neck of a custom tooth touches the line and the whole is one piece', () => {
    for (const formula of ['Math.sin(x*Math.PI)*0.3', '(x*3 % 1)*0.2', '-Math.sin(x*Math.PI)*0.25']) {
        const p = withTooth('y=f(x)', formula, { loopEnabled: true, thickness: 1.6, kochDepth: 2 })
        const loops = unionOutline(generatePolygons(p))
        const outer = loops.filter(
            (loop) => loops.filter((other) => other !== loop && inside(loop[0], other)).length === 0
        )
        assert.equal(outer.length, 1, formula)
    }
})

test('a model file keeps the tooth and drops the editor notes', () => {
    const p = withTooth('y=f(x)', 'Math.sin(x*Math.PI)*0.3', { method: 'koch' })
    p.kochTooth.drafts = { param: 'x' }
    const text = serialize(p)
    assert.doesNotMatch(text, /drafts/)
    const back = parseModel(text)
    assert.deepEqual(back.kochTooth, { mode: 'y=f(x)', formula: 'Math.sin(x*Math.PI)*0.3' })
    assert.deepEqual(snowflakeStrokes(back), snowflakeStrokes(p))
    const odd = parseModel(text.replace('"y=f(x)"', '"evil"').replace(/Math.sin\(x\*Math.PI\)\*0.3/, 'x'.repeat(900)))
    assert.equal(odd.kochTooth.mode, 'line')
    assert.ok(odd.kochTooth.formula.length <= 500)
})

const reachOf = (points) => Math.max(...points.map(([x, y]) => Math.hypot(x, y)))

test('copies inside are smaller by the scale and have one level less each', () => {
    const strokes = snowflakeStrokes(fractal({ kochRings: 3, kochScale: 0.6, kochDepth: 3 }))
    assert.equal(strokes.length, 3)
    strokes.forEach(({ points }, k) => {
        assert.ok(Math.abs(reachOf(points) - 50 * 0.6 ** k) < 1e-6, `ring ${k}`)
        assert.equal(points.length - 2, 3 * 4 ** (3 - k), `ring ${k}`)
    })
    // the deepest copy keeps at least one level
    const deep = snowflakeStrokes(fractal({ kochRings: 6, kochDepth: 2 }))
    assert.equal(deep.at(-1).points.length - 2, 3 * 4)
})

test('the twist turns each copy a bit more than the one outside, not the outer ring', () => {
    const plain = snowflakeStrokes(fractal({ kochRings: 3 }))
    const turned = snowflakeStrokes(fractal({ kochRings: 3, kochTwist: 30 }))
    assert.deepEqual(turned[0], plain[0])
    for (const k of [1, 2]) {
        assert.notDeepEqual(turned[k].points, plain[k].points)
        assert.ok(Math.abs(reachOf(turned[k].points) - reachOf(plain[k].points)) < 1e-9)
        const angle = (k * 30 * Math.PI) / 180
        const [x, y] = plain[k].points[0]
        const [u, v] = turned[k].points[0]
        assert.ok(Math.hypot(u - (x * Math.cos(angle) - y * Math.sin(angle)), v - (x * Math.sin(angle) + y * Math.cos(angle))) < 1e-9)
    }
})

test('three spokes through the centre come only with more than one ring', () => {
    assert.equal(snowflakeStrokes(fractal({ kochRings: 1, kochSpokes: true })).length, 1)
    const strokes = snowflakeStrokes(fractal({ kochRings: 3, kochSpokes: true }))
    assert.equal(strokes.length, 6)
    for (const { points } of strokes.slice(3)) {
        assert.equal(points.length, 2)
        assert.ok(Math.abs(points[0][0] + points[1][0]) < 1e-9 && Math.abs(points[0][1] + points[1][1]) < 1e-9)
        assert.ok(Math.abs(Math.hypot(...points[0]) - 50) < 1e-6)
    }
})

test('rings with spokes and the loop make one solid piece, for any tooth', () => {
    const base = { loopEnabled: true, thickness: 1.6, kochRings: 3, kochTwist: 20, kochSpokes: true }
    for (const formula of ['', 'Math.sin(x*Math.PI)*0.3']) {
        const p = fractal({ ...base, kochTooth: formula ? { mode: 'y=f(x)', formula } : undefined })
        const loops = unionOutline(generatePolygons(p))
        const outer = loops.filter((l) => loops.filter((o) => o !== l && inside(l[0], o)).length === 0)
        assert.equal(outer.length, 1, formula)
    }
})

test('a model file keeps the rings, the scale, the twist and the spokes, and checks them', () => {
    const p = fractal({ method: 'koch', kochRings: 4, kochScale: 0.5, kochTwist: -25, kochSpokes: true })
    const back = parseModel(serialize(p))
    for (const key of ['kochRings', 'kochScale', 'kochTwist', 'kochSpokes']) assert.equal(back[key], p[key], key)
    assert.deepEqual(snowflakeStrokes(back), snowflakeStrokes(p))
    const text = serialize(p)
        .replace('"kochRings": 4', '"kochRings": 99')
        .replace('"kochScale": 0.5', '"kochScale": 5')
        .replace('"kochTwist": -25', '"kochTwist": 1e9')
        .replace('"kochSpokes": true', '"kochSpokes": "yes"')
    const odd = parseModel(text)
    assert.deepEqual([odd.kochRings, odd.kochScale, odd.kochTwist, odd.kochSpokes], [6, 0.9, 180, false])
})

test('triangle fill: inscribed triangles, attached to the line, none for a custom tooth', async () => {
    const { snowflakeFills } = await import('../src/core/geometry.js')
    const { makeParams } = await import('../src/core/presets.js')
    const { kochTriangles, inscribed } = await import('../src/core/koch.js')
    const params = { ...makeParams(), method: 'koch', kochDepth: 3, kochFill: true }
    const fills = snowflakeFills(params)
    // 1 + 3 + 12 + 48 triangles, the smallest ones left out
    assert.ok(fills.length > 4 && fills.length <= 64)
    assert.equal(snowflakeFills({ ...params, kochFill: false }).length, 0)
    assert.equal(snowflakeFills({ ...params, kochTooth: { mode: 'y=f(x)', formula: '0.2*Math.sin(x*3)' } }).length, 0)
    const triangles = kochTriangles({ depth: 3, radius: 50 })
    assert.equal(triangles.length, 64)
    // the inscribed triangle has its vertices on the sides of the parent
    const [a, b] = triangles[0]
    const [p] = inscribed(triangles[0], 0.25)
    assert.ok(Math.abs(p[0] - (a[0] + (b[0] - a[0]) * 0.25)) < 1e-9)
})

test('the fill without the outline: no lines, only triangles; up to 50 percent', async () => {
    const { snowflakeFills, snowflakeStrokes } = await import('../src/core/geometry.js')
    const { makeParams } = await import('../src/core/presets.js')
    const params = { ...makeParams(), method: 'koch', kochDepth: 4, kochFill: true, kochFillShift: 50, kochOutline: false, loopEnabled: false }
    assert.equal(snowflakeStrokes(params).length, 0)
    assert.ok(snowflakeFills(params).length > 100)
    assert.ok(snowflakeStrokes({ ...params, kochOutline: true }).length > 0)
    // the outline stays when there is no fill, whatever the switch says
    assert.ok(snowflakeStrokes({ ...params, kochFill: false }).length > 0)
})

test('the nested fill adds triangles in the corners, inside the parent', async () => {
    const { snowflakeFills } = await import('../src/core/geometry.js')
    const { makeParams } = await import('../src/core/presets.js')
    const base = { ...makeParams(), method: 'koch', kochDepth: 2, kochFill: true, kochFillShift: 35, kochOutline: false }
    const plain = snowflakeFills(base).length
    const nested = snowflakeFills({ ...base, kochFillDepth: 2 })
    // 1 + 3 + 9 triangles for every triangle, if none is too small
    assert.ok(nested.length > plain * 5 && nested.length <= plain * 13)
    assert.ok(snowflakeFills({ ...base, kochFillDepth: 3, kochDepth: 4 }).length <= 5000)
})

test('solid fill: one polygon; inverted triangles: one polygon with holes inside it', async () => {
    const { snowflakeFills } = await import('../src/core/geometry.js')
    const { makeParams } = await import('../src/core/presets.js')
    const { generatePolygons } = await import('../src/core/polygons.js')
    const { generateSCAD } = await import('../src/core/openscad.js')
    const base = { ...makeParams(), method: 'koch', kochDepth: 3, kochFill: true, kochOutline: false, loopEnabled: false }
    const solid = snowflakeFills({ ...base, kochFillKind: 'solid' })
    assert.equal(solid.length, 1)
    assert.equal(solid[0].holes.length, 0)
    // a custom tooth: the solid fill still works, the triangles do not
    const own = { kochTooth: { mode: 'y=f(x)', formula: '0.2*Math.sin(x*3)' } }
    assert.equal(snowflakeFills({ ...base, ...own, kochFillKind: 'solid' }).length, 1)
    assert.equal(snowflakeFills({ ...base, ...own, kochFillKind: 'triangles' }).length, 0)
    const holes = snowflakeFills({ ...base, kochFillKind: 'triangles', kochInvert: true })
    assert.equal(holes.length, 1)
    assert.ok(holes[0].holes.length > 4)
    assert.equal(holes[0].holes.length, snowflakeFills({ ...base, kochFillKind: 'triangles' }).length)
    assert.match(generateSCAD({ ...base, kochFillKind: 'triangles', kochInvert: true }), /difference\(\) \{ polygon/)
    assert.ok(generatePolygons({ ...base, kochFillKind: 'solid' }).length === 1)
})
