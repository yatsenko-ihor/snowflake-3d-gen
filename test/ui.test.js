import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dictionaries } from '../src/core/i18n.js'
import { fitView } from '../src/core/viewport.js'

test('both languages have the same keys', () => {
    assert.deepEqual(Object.keys(dictionaries.uk), Object.keys(dictionaries.en))
})

test('every key in index.html is translated', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
    for (const [, key] of html.matchAll(/data-i18n(?:-label)?="(\w+)"/g))
        assert.ok(key in dictionaries.en, key)
})

test('the snowflake shrinks to the free area and never grows', () => {
    const phone = { left: 0, top: 100, right: 375, bottom: 600 }
    assert.deepEqual(fitView(phone, 250), { x: 187.5, y: 350, scale: 0.75 })
    const desktop = { left: 0, top: 0, right: 1600, bottom: 1000 }
    assert.equal(fitView(desktop, 250).scale, 1)
    assert.equal(fitView(desktop, 50).scale, 5) // a small model is not drawn small
})
