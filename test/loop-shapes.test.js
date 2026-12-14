import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loopRing } from '../src/core/geometry.js'
import { loopShapes } from '../src/core/loop.js'
import { generateSCAD } from '../src/core/openscad.js'
import { generatePolygons } from '../src/core/polygons.js'
import { makeParams } from '../src/core/presets.js'
import { parseModel, serialize } from '../src/core/share.js'
import { unionOutline } from '../src/core/union.js'

const inside = ([x, y], ring) => {
    let odd = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, ay] = ring[i]
        const [bx, by] = ring[j]
        if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) odd = !odd
    }
    return odd
}

for (const loopShape of loopShapes)
    for (const method of ['branches', 'dla']) {
        const p = { ...makeParams(), loopShape, method }

        test(`${loopShape}, ${method}: one solid piece with an open hole`, () => {
            const ring = loopRing(p)
            const loops = unionOutline(generatePolygons(p))
            const outer = loops.filter(
                (loop) => !loops.some((other) => other !== loop && inside(loop[0], other))
            )
            assert.equal(outer.length, 1)
            // the thread has a free circle in the middle of the loop
            for (let a = 0; a < 6.3; a += 0.3) {
                const point = [ring.x + 0.9 * ring.innerR * Math.cos(a), ring.y + 0.9 * ring.innerR * Math.sin(a)]
                assert.ok(inside(point, ring.inner), 'the hole holds its circle')
                assert.equal(loops.filter((loop) => inside(point, loop)).length % 2, 0, 'free of material')
            }
        })
    }

test('the shape is saved in the file and used in SCAD', () => {
    const p = { ...makeParams(), loopShape: 'diamond' }
    assert.equal(parseModel(serialize(p)).loopShape, 'diamond')
    assert.match(generateSCAD(p), /difference\(\) \{ polygon\(/)
    assert.match(generateSCAD(makeParams()), /difference\(\) \{ circle\(/)
})
