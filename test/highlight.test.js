import { test } from 'node:test'
import assert from 'node:assert/strict'
import { highlightSCAD } from '../src/core/highlight.js'
import { generateSCAD } from '../src/core/openscad.js'
import { makeParams } from '../src/core/presets.js'

test('each kind of token gets its class', () => {
    const html = highlightSCAD('// 1 <b>\nmodule a() { $fn = 2; translate([-1.5, 0]) }')
    assert.ok(html.startsWith('<span class="scad-comment">// 1 &lt;b&gt;</span>\n'))
    assert.ok(html.includes('<span class="scad-keyword">module</span> <span class="scad-call">a</span>()'))
    assert.ok(html.includes('<span class="scad-special">$fn</span> = <span class="scad-number">2</span>'))
    assert.ok(html.includes('<span class="scad-number">-1.5</span>'))
})

test('highlighting does not change the text of the code', () => {
    const code = generateSCAD(makeParams('hooks'))
    const text = highlightSCAD(code)
        .replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
    assert.equal(text, code)
})
