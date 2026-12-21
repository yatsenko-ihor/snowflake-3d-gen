import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reiterInfoTabs } from '../src/ui/reiter-info.js'
import { reiters } from '../src/core/presets.js'

test('every tab of the Reiter popup has pictures and no missing texts', () => {
    for (const [id, make] of Object.entries(reiterInfoTabs)) {
        const html = make()
        assert.ok((html.match(/<svg/g) ?? []).length >= 2, id)
        assert.doesNotMatch(html, /undefined|NaN|rei[A-Z]|reiterInfo/, id)
    }
})

test('there are five ready-made ice crystals, and the plate is one of them', () => {
    assert.equal(Object.keys(reiters).length, 5)
    assert.deepEqual(reiters.plate, { alpha: 1, beta: 0.8, gamma: 0.0001 })
})
