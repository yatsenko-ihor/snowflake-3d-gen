import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generatePolygons } from '../src/core/polygons.js'
import { params } from './helpers.js'

for (const loopOffset of [6, 15]) {
    test(`offset ${loopOffset}: the loop has a hole and touches the stem`, () => {
        const polygons = generatePolygons(
            params({ thickness: 3, loopEnabled: true, loopOffset })
        )
        const [loop, ...rest] = polygons.filter((p) => p.hole)
        assert.equal(rest.length, 0)
        // thickness 3: the ring wall spans radii 4..6 around (0, -100 - offset)
        const [x, y] = loop.hole[0]
        assert.ok(Math.abs(Math.hypot(x, y + 100 + loopOffset) - 4) < 1e-6)
        const tip = Math.min(...polygons[0].map((point) => point[1]))
        const distance = tip + 100 + loopOffset
        assert.ok(distance > 4 && distance < 6, `stem ends ${distance} away`)
    })
}
