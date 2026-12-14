import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setFormula, setMode } from '../src/core/editor.js'
import { snowflakeStrokes } from '../src/core/geometry.js'
import { makeParams, presets } from '../src/core/presets.js'
import { parseModel, serialize } from '../src/core/share.js'

test('a saved model opens with the same shape', () => {
    const models = Object.keys(presets).map((name) => makeParams(name))
    const mine = { ...makeParams(), length: 75, color: '#ff8800', loopEnabled: false }
    setFormula(mine.stem, 'Math.sin(t*3)*blen*0.1')
    setMode(mine.branches[0], 'param')
    models.push(mine, { ...makeParams(), method: 'dla', seed: 123456, stickiness: 0.3 })
    for (const model of models) {
        const opened = parseModel(serialize(model))
        assert.deepEqual(snowflakeStrokes(opened), snowflakeStrokes(model))
        for (const key of ['length', 'color', 'loopEnabled', 'method', 'seed', 'stickiness'])
            assert.equal(opened[key], model[key], key)
    }
})

test('editor drafts are not saved', () => {
    const p = makeParams()
    setMode(p.branches[0], 'param')
    setMode(p.branches[0], 'line')
    assert.doesNotMatch(serialize(p), /drafts|auto/)
})

test('a file that is not a model is refused', () => {
    for (const text of ['', 'module a() {}', '{}', '[1]', '{"format":"snowflake-lab","params":{"branches":[]}}'])
        assert.throws(() => parseModel(text), undefined, text)
})

test('bad values are replaced or limited', () => {
    const p = parseModel(JSON.stringify({
        format: 'snowflake-lab',
        params: {
            length: 1e9, thickness: 0, rotationStep: 'x', method: 'evil', color: '"><img src=x>',
            branches: Array(99).fill({ angle: 999, mode: 'eval', formula: 'x'.repeat(9999) }),
        },
    }))
    assert.deepEqual(
        [p.length, p.thickness, p.rotationStep, p.method, p.color],
        [1000, 1.2, 60, 'branches', '#ffffff']
    )
    assert.equal(p.branches.length, 12)
    assert.deepEqual([p.branches[0].angle, p.branches[0].mode, p.branches[0].formula.length], [90, 'line', 500])
})
