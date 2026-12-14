import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { iconNames } from '../src/core/icons.js'

const root = new URL('../', import.meta.url)
const files = [
    'index.html',
    ...readdirSync(new URL('src', root), { recursive: true })
        .filter((f) => /\.(js|css)$/.test(f))
        .map((f) => `src/${f}`),
]
const read = (file) => readFileSync(new URL(file, root), 'utf8')

test('the interface uses no emoji or symbol characters as icons', () => {
    for (const file of files) {
        const found = read(file).match(/[\p{Extended_Pictographic}←-⯿＋]/u)
        assert.equal(found, null, `${file}: ${found?.[0]}`)
    }
})

test('every icon that the markup asks for exists', () => {
    for (const file of files)
        for (const [, name] of read(file).matchAll(/data-icon="(\w+)"|icon\('(\w+)'\)/g))
            if (name) assert.ok(iconNames.includes(name), `${file}: ${name}`)
})
