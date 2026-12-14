import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dragBranch, setMode, stemDefaults } from '../src/core/editor.js'
import { formulaError, loopRing, snowflakeStrokes, stemAt, stemPoints, toArm } from '../src/core/geometry.js'
import { params } from './helpers.js'

const curved = (overrides) =>
    params({ stem: { len: 1, mode: 'y=f(x)', formula: 'x*x/200' }, ...overrides })

const close = (a, b) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6, `${a} != ${b}`)

test('a curved stem carries the branches and the loop', () => {
    const p = curved({ loopEnabled: true, loopOffset: 5 })
    const [stem, left, right] = snowflakeStrokes(p)
    const root = stemAt(stemPoints(p), 0.5)
    close(left.points[0], toArm(-Math.PI / 2, root.x, root.y))
    close(right.points[0], left.points[0])
    const ring = loopRing(p)
    // 5 mm from the end of the curve; the stem itself may reach into the ring
    const end = stemAt(stemPoints(p), 1)
    const [ex, ey] = toArm(-Math.PI / 2, end.x, end.y)
    assert.ok(Math.abs(Math.hypot(ring.x - ex, ring.y - ey) - 5) < 1e-6)
    const [tx, ty] = stem.points.at(-1)
    const gap = Math.hypot(ring.x - tx, ring.y - ty)
    assert.ok(gap > 3.5 && gap < 6, `stem ends ${gap} from the ring centre`)
    assert.ok(ring.x > 30, 'the loop follows the bend to the right')
})

test('every arm is the same curve, turned', () => {
    const p = curved({ rotationStep: 120 })
    const stems = snowflakeStrokes(p).filter((s) => s.points.length > 2)
    assert.equal(stems.length, 3)
    stems[0].points.forEach(([x, y], i) => close(stems[1].points[i], toArm((2 * Math.PI) / 3, x, y)))
})

test('the stem always starts in the centre, a broken formula leaves it straight', () => {
    const shifted = params({ stem: { len: 1, mode: 'param', formula: '10 + t*blen, 5' } })
    close(stemPoints(shifted)[0], [0, 0])
    const broken = params({ stem: { len: 1, mode: 'y=f(x)', formula: 'foo' } })
    assert.deepEqual(stemPoints(broken), [[0, 0], [100, 0]])
    assert.equal(formulaError(broken, broken.stem).key, 'errorVariable')
})

test('dragging a branch follows the curved stem', () => {
    const p = curved({})
    const branch = p.branches[0]
    const target = stemAt(stemPoints(p), 0.8)
    dragBranch(p, branch, 'root', ...toArm(-Math.PI / 2, target.x, target.y))
    assert.ok(Math.abs(branch.dist - 0.8) < 0.011)
    const root = stemAt(stemPoints(p), branch.dist)
    const tip = [root.x + 40 * Math.cos(root.angle + 0.5), root.y + 40 * Math.sin(root.angle + 0.5)]
    dragBranch(p, branch, 'tip', ...toArm(-Math.PI / 2, ...tip))
    assert.deepEqual([branch.angle, branch.len], [29, 0.4])
})

test('the stem has its own starting formulas', () => {
    for (const mode of ['param', 'y=f(x)']) {
        const stem = { len: 1, mode: 'line', formula: '' }
        setMode(stem, mode, stemDefaults)
        assert.equal(formulaError(params(), stem), null)
        assert.ok(stemPoints(params({ stem })).at(-1)[0] > 90, mode)
    }
})
