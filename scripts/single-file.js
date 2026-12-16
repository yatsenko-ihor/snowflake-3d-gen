// npm run single [-- folder]: the whole app as one HTML file that works without
// a server, to hand over to someone
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { inline } from './inline.js'

const NAME = 'snowflakes-3d-gen.html'
const root = fileURLToPath(new URL('..', import.meta.url))
const folder = resolve(process.argv[2] ?? join(root, 'release'))
const temporary = mkdtempSync(join(tmpdir(), 'snowflake-'))

try {
    await build({
        root,
        base: './',
        logLevel: 'warn',
        build: { outDir: temporary, emptyOutDir: true, sourcemap: false, chunkSizeWarningLimit: 2000 },
    })
    const read = (path) => readFileSync(join(temporary, path))
    // the MIT licence of three.js asks to ship its text with every copy
    const licence = readFileSync(join(root, 'node_modules/three/LICENSE'), 'utf8')
    const html = inline(read('index.html').toString('utf8'), read).replace(
        /<!doctype html>/i,
        (doctype) => `${doctype}\n<!--\nThis file includes three.js, https://threejs.org\n\n${licence}-->`
    )
    // a file that still asks for another one would arrive broken
    const left = html.match(/(?:src|href)="\.\/[^"]+"/)
    if (left) throw new Error(`not inlined: ${left[0]}`)
    mkdirSync(folder, { recursive: true })
    writeFileSync(join(folder, NAME), html)
    console.log(`${join(folder, NAME)} (${Math.round(html.length / 1024)} KB)`)
} finally {
    rmSync(temporary, { recursive: true, force: true })
}
