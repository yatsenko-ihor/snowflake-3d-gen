import { test } from 'node:test'
import assert from 'node:assert/strict'
import { polygonsToStl } from '../src/core/model3d.js'

test('STL keeps the true size of the model', () => {
    const square = [[0, 0], [40, 0], [40, 10], [0, 10]]
    const vertices = [...polygonsToStl([square], 2).matchAll(/vertex (\S+) (\S+) (\S+)/g)]
    const axis = (i) => vertices.map((v) => Number(v[i]))
    assert.deepEqual(
        [1, 2, 3].map((i) => Math.max(...axis(i)) - Math.min(...axis(i))),
        [40, 10, 2]
    )
})
