import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inline } from '../scripts/inline.js'

const files = {
    'assets/a.js': 'const s = "</script><!--", money = "$&"',
    'assets/a.css': 'body { color: red }',
    'favicon.svg': '<svg/>',
}
const read = (path) => Buffer.from(files[path])

test('scripts, styles and icons move inside the page', () => {
    const html = inline(
        '<link rel="icon" href="./favicon.svg" type="image/svg+xml">' +
            '<script type="module" crossorigin src="./assets/a.js"></script>' +
            '<link rel="stylesheet" crossorigin href="./assets/a.css">',
        read
    )
    assert.doesNotMatch(html, /\.\//)
    assert.ok(html.includes('href="data:image/svg+xml;base64,PHN2Zy8+" type='))
    assert.ok(html.includes('<style>body { color: red }</style>'))
    assert.ok(html.includes('<script type="module">const s = "<\\/script><\\!--", money = "$&"</script>'))
})
