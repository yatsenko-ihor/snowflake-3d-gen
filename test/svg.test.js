import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generatePolygons, joinPolygons } from '../src/core/polygons.js'
import { makeParams, presets } from '../src/core/presets.js'
import { generateSVG } from '../src/core/svg.js'
import { unionOutline } from '../src/core/union.js'

function inRing([x, y], ring) {
    let inside = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, ay] = ring[i]
        const [bx, by] = ring[j]
        if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside
    }
    return inside
}

const square = (x, y) => [[x, y], [x + 10, y], [x + 10, y + 10], [x, y + 10]]

test('overlapping squares get one outline', () => {
    const loops = unionOutline([square(0, 0), square(5, 5)])
    assert.equal(loops.length, 1)
    assert.equal(loops[0].length, 8)
})

test('squares that share a side get one outline', () => {
    assert.equal(unionOutline([square(0, 0), square(10, 0)]).length, 1)
})

test('the outline covers the same area as the shapes of every preset', () => {
    for (const name of Object.keys(presets)) {
        const polygons = generatePolygons(makeParams(name))
        const loops = unionOutline(polygons)
        let wrong = 0
        // a grid that avoids the exact edges
        for (let x = -60.013; x < 60; x += 1.7)
            for (let y = -62.007; y < 55; y += 1.7) {
                const solid = polygons.some(
                    (p) => inRing([x, y], p) && !(p.hole && inRing([x, y], p.hole))
                )
                const cut = loops.filter((loop) => inRing([x, y], loop)).length % 2 === 1
                if (solid !== cut) wrong++
            }
        assert.equal(wrong, 0, name)
    }
})

test('SVG is sized in millimetres', () => {
    assert.match(generateSVG(makeParams()), /width="(99|100)\.\d\dmm" height="109\.\d\dmm"/)
})

test('a bend gets a triangle on its outer side, a straight line none', () => {
    assert.equal(joinPolygons([[0, 0], [10, 0], [20, 0]], 2).length, 0)
    assert.deepEqual(joinPolygons([[0, 0], [10, 0], [10, 10]], 2), [[[10, 0], [10, -1], [11, 0]]])
})
