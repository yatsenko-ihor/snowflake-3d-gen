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
