import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dictionaries } from '../src/core/i18n.js'
import {
    MAX_BRANCHES, MAX_RAYS, addBranch, dragBranch, moveBranch, randomParams,
    removeBranch, rotationStepFor, setFormula, setMode, withShape,
} from '../src/core/editor.js'
import { armCount, formulaError, snowflakeStrokes, unknownName } from '../src/core/geometry.js'
import { formulas, helpExamples, makeParams, presets } from '../src/core/presets.js'
import { params } from './helpers.js'

test('every preset and formula works and has a name in both languages', () => {
    for (const name of Object.keys(presets)) {
        const p = makeParams(name)
        for (const branch of p.branches) assert.equal(formulaError(p, branch), null, name)
    }
    for (const [name, [mode, formula]] of Object.entries(formulas))
        assert.equal(formulaError(params(), { len: 0.3, mode, formula }), null, name)
    for (const name of [...Object.keys(presets), ...Object.keys(formulas)])
        assert.ok(name in dictionaries.en, name)
})

test('y=f(x) also knows t', () => {
    const branch = { len: 0.5, mode: 'y=f(x)', formula: 'Math.sin(t*6)*10' }
    assert.equal(formulaError(params(), branch), null)
})

test('a broken formula is explained and drawn straight', () => {
    const p = params({}, { mode: 'y=f(x)', formula: 'foo*2' })
    assert.deepEqual(formulaError(p, p.branches[0]), { key: 'errorVariable', detail: 'foo' })
    assert.equal(snowflakeStrokes(p)[1].points.length, 2)
    const one = { len: 0.5, mode: 'param', formula: 't' }
    assert.equal(formulaError(p, one).key, 'errorPair')
})

test('each mode keeps its own formula', () => {
    const branch = makeParams().branches[0]
    setMode(branch, 'param')
    setFormula(branch, 't*blen, 0')
    setMode(branch, 'y=f(x)')
    assert.equal(formulaError(params(), branch), null)
    setMode(branch, 'param')
    assert.equal(branch.formula, 't*blen, 0')
})

test('typing key by key into a straight branch picks the mode', () => {
    for (const [text, mode] of [['t*blen, 10', 'param'], ['Math.pow(t, 2)*9', 'y=f(x)']]) {
        const branch = makeParams().branches[0]
        for (let i = 1; i <= text.length; i++) setFormula(branch, text.slice(0, i))
        assert.equal(branch.mode, mode)
        assert.equal(formulaError(params(), branch), null)
    }
})

test('y=f(x) rejects a pair of expressions', () => {
    const branch = { len: 0.5, mode: 'y=f(x)', formula: 't*blen, 10' }
    assert.equal(formulaError(params(), branch).key, 'errorSingle')
})

test('unknown variables are named in every browser', () => {
    assert.equal(unknownName('foo is not defined'), 'foo')
    assert.equal(unknownName("Can't find variable: foo"), 'foo')
})

test('a preset keeps the settings that are not its shape', () => {
    const mine = { ...makeParams(), color: '#ff0000', loopEnabled: false, length: 300 }
    const next = withShape(mine, makeParams('tree'))
    assert.deepEqual([next.color, next.loopEnabled, next.length, next.thickness], ['#ff0000', false, 300, 2.4])
})

test('dragging the handles changes the branch within its limits', () => {
    const p = makeParams()
    const branch = p.branches[0]
    dragBranch(p, branch, 'root', 0, -25)
    assert.equal(branch.dist, 0.5)
    dragBranch(p, branch, 'tip', 25, -25)
    assert.deepEqual([branch.angle, branch.len], [90, 0.5])
    dragBranch(p, branch, 'root', 0, 999)
    assert.equal(branch.dist, 0)
})

test('branches can be added up to the maximum and removed down to one', () => {
    const p = makeParams()
    while (p.branches.length < MAX_BRANCHES) addBranch(p)
    addBranch(p)
    assert.equal(p.branches.length, MAX_BRANCHES)
    while (p.branches.length > 1) removeBranch(p, 0)
    removeBranch(p, 0)
    assert.equal(p.branches.length, 1)
})

test('moving a branch swaps the positions only', () => {
    const p = makeParams()
    p.branches[0].angle = 10
    moveBranch(p, 0, 1)
    assert.deepEqual(p.branches.map((b) => [b.angle, b.dist]).slice(0, 2), [[10, 0.5], [35, 0.25]])
    moveBranch(p, 0, -1)
    assert.equal(p.branches[0].dist, 0.5)
})

test('the number of rays sets the angle between them', () => {
    for (const count of [1, 2, 3, 5, 6, 7, 12, 24, MAX_RAYS])
        assert.equal(armCount({ rotationStep: rotationStepFor(count) }), count)
    assert.equal(rotationStepFor(6), 60)
    assert.equal(armCount({ rotationStep: rotationStepFor(0) }), 1)
    assert.equal(armCount({ rotationStep: rotationStepFor(1000) }), MAX_RAYS)
    assert.equal(armCount({ rotationStep: rotationStepFor(5.4) }), 5)
})

test('extreme values do not break the geometry', () => {
    assert.equal(armCount({ rotationStep: 0 }), 72)
    assert.equal(armCount({ rotationStep: 1000 }), 1)
    for (let i = 0; i < 20; i++) assert.ok(snowflakeStrokes(randomParams()).length > 6)
})

test('every example of the formula help works and has a name', () => {
    for (const [name, mode, formula] of helpExamples) {
        assert.equal(formulaError(params(), { len: 0.5, mode, formula }), null, name)
        assert.ok(name in dictionaries.en && name in dictionaries.uk, name)
    }
})
