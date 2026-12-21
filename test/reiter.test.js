import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateSCAD } from '../src/core/openscad.js'
import { bounds, generatePolygons, growthPieces } from '../src/core/polygons.js'
import { armReach, loopRing, snowflakeFills } from '../src/core/geometry.js'
import { makeParams, reiters } from '../src/core/presets.js'
import { grow, reiter } from '../src/core/reiter.js'
import { generateSVG } from '../src/core/svg.js'
import { parseModel, serialize } from '../src/core/share.js'
import { polygonsToStl } from '../src/core/model3d.js'

const model = (extra = {}) => ({ ...makeParams(), method: 'reiter', reiterGrid: 24, ...extra })
const area = (ring) =>
    Math.abs(ring.reduce((sum, [x, y], i) => sum + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0) / 2)

test('the crystal starts from one cell and has the six-fold symmetry of the grid', () => {
    const { cells } = grow({ alpha: 1, beta: 0.5, gamma: 0.0005, grid: 24 })
    const set = new Set(cells.map(([q, r]) => `${q},${r}`))
    assert.ok(set.has('0,0') && cells.length > 50)
    // the cell (q, r) turned by 60 degrees is (-r, q + r)
    for (const [q, r] of cells) assert.ok(set.has(`${-r},${q + r}`), `${q},${r}`)
})

test('the same numbers give the same crystal, other numbers give another one', () => {
    const a = grow({ alpha: 1, beta: 0.5, gamma: 0.0005, grid: 20 })
    assert.deepEqual(a, grow({ alpha: 1, beta: 0.5, gamma: 0.0005, grid: 20 }))
    assert.notEqual(a.cells.length, grow({ alpha: 1, beta: 0.7, gamma: 0.0001, grid: 20 }).cells.length)
})

test('every ready-made crystal grows and stays inside the grid', () => {
    for (const [name, own] of Object.entries(reiters)) {
        const { cells, steps } = grow({ ...own, grid: 24 })
        assert.ok(cells.length > 20, name)
        assert.ok(steps < 3000, name)
    }
})

test('the outline covers exactly the cells, and its farthest point is at the radius', () => {
    const result = reiter({ alpha: 1, beta: 0.5, gamma: 0.0005, grid: 24, radius: 50 })
    const cell = area(result.cells[0].polygon)
    const covered = result.outlines.reduce((sum, o) => sum + area(o) - o.holes.reduce((s, h) => s + area(h), 0), 0)
    assert.ok(Math.abs(covered - cell * result.cells.length) < 1e-6 * covered)
    const far = Math.max(...result.outlines.flat().map(([x, y]) => Math.hypot(x, y)))
    assert.ok(Math.abs(far - 50) < 1e-6)
})

test('the first arm points up', () => {
    const result = reiter({ alpha: 1, beta: 0.5, gamma: 0.0005, grid: 24, radius: 50 })
    assert.ok(result.top > 49.9)
    const tip = result.outlines.flat().reduce((best, p) => (p[1] < best[1] ? p : best))
    assert.ok(Math.abs(tip[0]) < 1)
})

test('the model has fills, polygons, a loop, a growth, SCAD, SVG and STL', () => {
    const params = model()
    assert.ok(snowflakeFills(params).length >= 1)
    assert.equal(armReach(params), params.length)
    const polygons = generatePolygons(params)
    assert.ok(polygons.length >= 2)
    assert.ok(loopRing(params))
    const [minX, minY, maxX, maxY] = bounds(polygons)
    assert.ok(maxX - minX > 80 && maxY - minY > 90)
    assert.match(generateSCAD(params), /polygon\(\[\[/)
    assert.match(generateSVG(params), /<path/)
    assert.match(polygonsToStl(polygons, 3), /^solid/)
    const pieces = growthPieces(params)
    assert.ok(pieces.length > 50)
    assert.ok(pieces.every((p, i) => !i || pieces[i - 1].at <= p.at))
})

test('holes become a difference in the SCAD code', () => {
    const params = model({ reiterBeta: 0.7, reiterGamma: 0.0001, loopEnabled: false })
    const holes = snowflakeFills(params).flatMap((f) => f.holes)
    if (holes.length) assert.match(generateSCAD(params), /difference\(\) \{ polygon/)
})

test('a file with the Reiter method is read back, and a bad number is limited', () => {
    const params = model({ reiterBeta: 0.7 })
    assert.equal(parseModel(serialize(params)).method, 'reiter')
    assert.equal(parseModel(serialize(params)).reiterBeta, 0.7)
    const text = JSON.parse(serialize(params))
    text.params.reiterGrid = 1e9
    text.params.reiterGamma = -5
    const read = parseModel(JSON.stringify(text))
    assert.equal(read.reiterGrid, 60)
    assert.equal(read.reiterGamma, 0)
})

test('the Packard rules grow six equal arms and a file keeps the rule', () => {
    for (const rule of ['one', 'odd']) {
        const { cells } = grow({ grid: 20, rule })
        const set = new Set(cells.map(([q, r]) => `${q},${r}`))
        assert.ok(cells.length > 20, rule)
        for (const [q, r] of cells) assert.ok(set.has(`${-r},${q + r}`), `${rule} ${q},${r}`)
        const params = model({ reiterRule: rule })
        assert.equal(parseModel(serialize(params)).reiterRule, rule)
        assert.ok(generatePolygons(params).length >= 2)
    }
    const text = JSON.parse(serialize(model()))
    text.params.reiterRule = 'nonsense'
    assert.equal(parseModel(JSON.stringify(text)).reiterRule, 'water')
})

test('the ray count of a crystal: one arm, copied, and the arm still points up', () => {
    for (const rays of [3, 5, 8, 12]) {
        const params = model({ rotationStep: 360 / rays })
        const fills = snowflakeFills(params)
        assert.equal(fills.length % rays, 0, `${rays}`)
        const result = reiter({ alpha: 1, beta: 0.5, gamma: 0.0005, grid: 24, radius: 50, rays })
        assert.ok(result.top > 49.9, `${rays}`)
        // every copy is the first one turned: the farthest point is the same
        const far = Math.max(...fills.flat().map(([x, y]) => Math.hypot(x, y)))
        assert.ok(Math.abs(far - 50) < 1e-6, `${rays}`)
    }
})
