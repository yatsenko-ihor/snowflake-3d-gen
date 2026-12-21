import { test } from 'node:test'
import assert from 'node:assert/strict'
import { expand, parseRules } from '../src/core/lsystem.js'
import { lsystems } from '../src/core/presets.js'
import { lsystemInfoTabs } from '../src/ui/lsystem-info.js'

test('every tab of the L-system popup has pictures and no missing texts', () => {
    for (const [id, make] of Object.entries(lsystemInfoTabs)) {
        const html = make()
        assert.ok((html.match(/<svg/g) ?? []).length >= 3, id)
        assert.doesNotMatch(html, /undefined|NaN|lsi[A-Z]|lsystemInfo/, id)
    }
})

test('the strings of the dragon example are the ones the turtle really reads', () => {
    const { rules } = parseRules(lsystems.dragon.rules)
    assert.equal(expand('FX', rules, 1).text, 'FX+YF+')
    assert.equal(expand('FX', rules, 2).text, 'FX+YF++-FX-YF+')
})

test('the ready-made crystals set a seed and a stickiness', async () => {
    const { crystals } = await import('../src/core/presets.js')
    assert.deepEqual(crystals.starry, { seed: 3, stickiness: 0.6 })
    assert.deepEqual(crystals.lacy, { seed: 6, stickiness: 0.2 })
})

test('every Koch example sets the same numbers', async () => {
    const { kochExamples } = await import('../src/core/presets.js')
    const keys = Object.keys(kochExamples.threeRings).sort()
    for (const own of Object.values(kochExamples)) assert.deepEqual(Object.keys(own).sort(), keys)
    assert.equal(kochExamples.triangles.kochFill, true)
})
