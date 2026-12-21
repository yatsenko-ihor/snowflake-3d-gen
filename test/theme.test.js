import { test } from 'node:test'
import assert from 'node:assert/strict'
import { iconPath } from '../src/core/icons.js'
import { faviconSvg, themes } from '../src/core/theme.js'

test('every theme has its own tab icon in its colours', () => {
    const icons = Object.values(themes).map((theme) => faviconSvg(theme.favicon))
    assert.equal(new Set(icons).size, Object.keys(themes).length)
    for (const [name, { favicon }] of Object.entries(themes)) {
        const svg = faviconSvg(favicon)
        assert.ok(svg.includes(`fill="${favicon.background}"`) && svg.includes(`stroke="${favicon.stroke}"`), name)
        assert.ok(svg.includes(iconPath('logo')), name)
        assert.match(favicon.background, /^#[0-9a-f]{6}$/i)
    }
})

test('the first tab icon of the page is the one of the first theme', () => {
    const file = new URL('../public/favicon.svg', import.meta.url)
    const normal = (text) => text.replace(/\s+/g, ' ').replace(/> </g, '><').trim()
    return import('node:fs').then(({ readFileSync }) => {
        assert.equal(normal(readFileSync(file, 'utf8')), normal(faviconSvg(themes.winter.favicon)))
    })
})
