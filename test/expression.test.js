import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compileExpression } from '../src/core/expression.js'
import { formulas, helpExamples } from '../src/core/presets.js'

const names = ['x', 't', 'L', 'blen']
const scope = { x: 7.5, t: 0.3, L: 50, blen: 25 }
const run = (text) => compileExpression(text, names)(scope)

test('formulas give the same numbers as JavaScript', () => {
    const texts = [
        ...Object.values(formulas).map(([, text]) => text),
        ...helpExamples.map(([, , text]) => text),
        '1 + 2*3 - 4/5 % 3',
        '2**3**2, -(x**2), 2**-1',
        'x < blen/2 ? x : blen - x',
        'x > 1 && x < 9 || t == 0 ? 1 : 0',
        'Math.max(x, t, 3) + Math.PI + 1e-3 + .5',
    ]
    for (const text of texts) {
        const javascript = new Function(...names, `return [${text.replace('-(x**2)', '(-(x**2))')}]`)
        assert.deepEqual(run(text), javascript(...names.map((n) => scope[n])).map((v) => v), text)
    }
})

test('nothing but maths can be reached', () => {
    for (const text of [
        'alert(1)', 'window', 'globalThis.x', 'this', 'constructor', 'toString()',
        'x.constructor', 'Math.constructor("return 1")()', 'Math.__proto__',
        'Math.sin.constructor("x")', '(()=>1)()', 'fetch`x`', 'x; 1', 'x = 2', '"a"', '[1]',
        'import("x")', 'new Function()',
    ])
        assert.throws(() => run(text), (e) => e instanceof SyntaxError || e instanceof ReferenceError, text)
})

test('unfinished text is a syntax error', () => {
    for (const text of ['', 'x +', '(x', 'Math.sin(x', 'x ? 1', '1 2'])
        assert.throws(() => run(text), SyntaxError, text)
})
