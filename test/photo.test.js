import { test } from 'node:test'
import assert from 'node:assert/strict'
import { armReach, isGenerated, loopRing, photoWidth, snowflakeStrokes } from '../src/core/geometry.js'
import { photo, photoCrystals, photoSetOf, photoSets } from '../src/core/photo.js'
import { crystals } from '../src/core/photo-data.js'
import { bounds, generatePolygons } from '../src/core/polygons.js'
import { makeParams } from '../src/core/presets.js'
import { parseModel, serialize } from '../src/core/share.js'
import { generateSVG } from '../src/core/svg.js'

const traced = (overrides) => ({ ...makeParams(), method: 'photo', thickness: 1.2, loopEnabled: false, ...overrides })
const radiusOf = (points) => Math.max(...points.map(([x, y]) => Math.hypot(x, y)))
// + 0 turns -0 into 0
const key = (point) => point.map((v) => +v.toFixed(4) + 0).join(' ')

test('every traced crystal has an outline, ridges and the series of its outline', () => {
    assert.equal(Object.keys(photoSets).length, 9)
    assert.equal(photoCrystals.length, 63)
    assert.equal(new Set(photoCrystals).size, 63)
    for (const [set, names] of Object.entries(photoSets)) {
        assert.equal(names.length, 7, set)
        for (const name of names) {
            assert.equal(photoSetOf(name), set)
            const { a, rings, segs } = crystals[name]
            assert.equal(a.length, 40, name)
            assert.ok(rings.length >= 1 && rings.every((ring) => ring.length >= 3), name)
            assert.ok(segs.length >= 5, name)
            // everything lies in the wedge between the axes at 0° and 30°
            for (const [x, y] of [...rings.flat(), ...segs.flatMap(([x1, y1, x2, y2]) => [[x1, y1], [x2, y2]])]) {
                assert.ok(y > -1e-3 && x * 0.5 - y * Math.sqrt(0.75) > -1e-3, `${name} ${x} ${y}`)
            }
        }
    }
    // the names of the first sheet are older than the sheets: saved models use them
    assert.deepEqual(photoSets.plate, ['big', 'small1', 'small2', 'small3', 'small4', 'small5', 'small6'])
    assert.equal(photoSetOf('nothing'), 'plate')
})

test('the outline fits the radius and has the symmetry of the rays', () => {
    for (const name of photoCrystals)
        for (const rays of [6, 8]) {
            const { outline: lines, top, reach } = photo({ crystal: name, radius: 40, rays })
            const outline = lines.flat()
            assert.ok(Math.abs(radiusOf(outline) - 40) < 1e-9, name)
            assert.equal(reach, 40)
            assert.ok(top > 28 && top <= 40 + 1e-9, `${name} top ${top}`)
            const angle = (2 * Math.PI) / rays
            // the data is rounded, so the images are within a hair
            const has = ([x, y]) => outline.some(([u, v]) => Math.hypot(u - x, v - y) < 0.02)
            for (const [x, y] of outline) {
                // a turn by one ray and the mirror across the vertical axis give the same outline
                assert.ok(has([x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)]), name)
                assert.ok(has([-x, y]), name)
            }
        }
})

test('the upper arm lies on the vertical axis, where the loop hangs', () => {
    const params = traced({ loopEnabled: true })
    const { top } = photo({ crystal: 'big', radius: params.length })
    const ring = loopRing(params)
    assert.equal(ring.x, 0)
    assert.ok(-ring.y > top)
    for (const name of photoCrystals)
        for (const outline of ['sharp', 'fourier']) {
            // the outline really passes through the point the loop hangs on
            const { outline: lines, top: axis } = photo({ crystal: name, radius: 50, outline })
            const points = lines.flat()
            assert.ok(points.some(([x, y]) => Math.hypot(x, y + axis) < 0.05), `${name} ${outline}`)
        }
    // the arm of the big crystal ends in a notch, below the radius
    assert.ok(top < params.length - 2)
    // the neck starts inside the outline and ends in the wall of the ring, however far the ring hangs
    for (const loopOffset of [3, 12]) {
        const own = traced({ loopEnabled: true, loopOffset })
        const hung = loopRing(own)
        const [from, to] = snowflakeStrokes(own).at(-1).points
        assert.equal(from[0], 0)
        assert.ok(-from[1] < top, `offset ${loopOffset}`)
        // below the hole, above the lowest point of the ring
        assert.ok(-to[1] > -hung.y - hung.outerR && -to[1] < -hung.y - hung.innerR, `offset ${loopOffset}`)
    }
    // a ring that sits on the outline itself needs no neck, and none goes into its hole
    const sunk = snowflakeStrokes(traced({ loopEnabled: true, loopOffset: 0 }))
    assert.equal(sunk.length, snowflakeStrokes(traced()).length)
})

// how many pieces the lines fall into when they are `width` wide
function pieces(strokes, width) {
    const segments = strokes.flatMap(({ points }) => points.slice(1).map((point, i) => [points[i], point]))
    const parent = segments.map((_, i) => i)
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])))
    const near = (p, [a, b]) => {
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
        const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
        return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t)
    }
    const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    const touch = (s, u) =>
        (side(...s, u[0]) * side(...s, u[1]) < 0 && side(...u, s[0]) * side(...u, s[1]) < 0) ||
        Math.min(near(s[0], u), near(s[1], u), near(u[0], s), near(u[1], s)) < width
    for (let i = 0; i < segments.length; i++)
        for (let j = 0; j < i; j++) if (touch(segments[i], segments[j])) parent[find(i)] = find(j)
    return new Set(segments.map((_, i) => find(i))).size
}

test('a crystal for printing is one piece, and the raw one is not', () => {
    for (const name of photoCrystals) {
        const whole = snowflakeStrokes(traced({ photoCrystal: name }))
        assert.equal(pieces(whole, 1.2), 1, name)
    }
    assert.ok(pieces(snowflakeStrokes(traced({ photoJoin: false })), 1.2) > 1)
    // other sizes, widths and numbers of rays stay whole too
    assert.equal(pieces(snowflakeStrokes(traced({ length: 100, thickness: 2 })), 2), 1)
    assert.equal(pieces(snowflakeStrokes(traced({ length: 25, thickness: 3 })), 3), 1)
    assert.equal(pieces(snowflakeStrokes(traced({ rotationStep: 45, photoCrystal: 'small4' })), 1.2), 1)
})

test('the outline is closed lines: the rim of the crystal and the rims of its holes', () => {
    const closed = (line) => Math.hypot(line.at(-2)[0] - line[0][0], line.at(-2)[1] - line[0][1]) < 1e-6 && line.at(-1).join() === line[1].join()
    for (const name of photoCrystals) {
        const { outline } = photo({ crystal: name, radius: 50, join: false })
        assert.ok(outline.length >= 1 && outline.every(closed), name)
    }
    // a plate with a hole in the middle keeps the rim of the hole when it is joined for a print
    for (const name of photoSets.ring) assert.ok(photo({ crystal: name, radius: 50 }).outline.length >= 2, name)
    assert.equal(photo({ crystal: 'big', radius: 50 }).outline.length, 1)
})

test('joining leaves out short ridges and adds bridges', () => {
    const raw = photo({ crystal: 'big', radius: 50, join: false })
    const whole = photo({ crystal: 'big', radius: 50, join: true })
    assert.equal(raw.bridges, 0)
    assert.ok(whole.bridges > 0)
    for (const [a, b] of whole.lines) assert.ok(Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.5)
    // fewer ridges from the photo leave fewer lines
    assert.ok(photo({ crystal: 'big', radius: 50, join: false, detail: 30 }).lines.length < raw.lines.length)
})

test('the Fourier outline comes close to the sharp one, and fewer terms make it smoother', () => {
    const sharp = photo({ crystal: 'big', radius: 50, join: false }).outline.flat()
    const near = (point) => Math.min(...sharp.map(([x, y]) => Math.hypot(point[0] - x, point[1] - y)))
    // a closed line goes once more over its first segment: leave that out
    const smooth = (terms) => photo({ crystal: 'big', radius: 50, join: false, outline: 'fourier', terms }).outline[0].slice(0, -2)
    const full = smooth(40)
    // the sharp outline is compared by its corners only, so the tolerance is the longest side
    assert.ok(Math.max(...full.map(near)) < 6)
    const length = (ring) => ring.reduce((sum, [x, y], i) => sum + Math.hypot(x - ring.at(i - 1)[0], y - ring.at(i - 1)[1]), 0)
    const few = smooth(3)
    assert.ok(length(few) < length(full))
    assert.ok(Math.abs(radiusOf(few) - 50) < 1e-9)
})

test('the ridges stay inside the outline', () => {
    const inside = ([x, y], ring) => {
        let odd = false
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [ax, ay] = ring[i]
            const [bx, by] = ring[j]
            if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) odd = !odd
        }
        return odd
    }
    const { outline, lines } = photo({ crystal: 'small3', radius: 50, join: false, outline: 'fourier', terms: 5 })
    assert.equal(outline.length, 1)
    for (const [a, b] of lines) assert.ok(inside([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], outline[0].slice(0, -2)))
})

test('the method works with the previews, the exports and the model file', () => {
    const params = traced({ loopEnabled: true, photoCrystal: 'small2', photoOutline: 'fourier', photoTerms: 12, photoDetail: 60, photoJoin: false })
    assert.ok(isGenerated(params))
    assert.equal(armReach(params), params.length)
    const [minX, minY, maxX] = bounds(generatePolygons(params))
    assert.ok(maxX - minX > params.length * 1.5 && minY < -params.length)
    assert.match(generateSVG(traced()), /^<svg /)
    const back = parseModel(serialize(params))
    for (const name of ['method', 'photoCrystal', 'photoOutline', 'photoTerms', 'photoDetail', 'photoJoin'])
        assert.equal(back[name], params[name], name)
})

test('a fixed pattern is the big crystal made smaller, lines and all', () => {
    const big = snowflakeStrokes(traced({ length: 150 }))
    const small = snowflakeStrokes(traced({ length: 50, photoFixed: true, photoPattern: 300 }))
    assert.equal(small.length, big.length)
    assert.ok(small.length > snowflakeStrokes(traced({ length: 50 })).length)
    for (let i = 0; i < big.length; i++) {
        assert.ok(Math.abs(small[i].width - big[i].width / 3) < 1e-9)
        // a ridge whose ends are equally far from the centre may be drawn from either end
        const near = ([x, y]) => small[i].points.some(([u, v]) => Math.hypot(u - x / 3, v - y / 3) < 1e-9)
        assert.ok(big[i].points.every(near))
    }
    assert.ok(Math.abs(photoWidth(traced({ length: 50, photoFixed: true, photoPattern: 300 })) - 0.4) < 1e-9)
    assert.equal(pieces(small, 0.4), 1)
    // the same diameter changes nothing, and the neck to the loop stays printable
    assert.deepEqual(snowflakeStrokes(traced({ photoFixed: true, photoPattern: 100 })), snowflakeStrokes(traced()))
    const neck = snowflakeStrokes(traced({ length: 50, photoFixed: true, photoPattern: 300, loopEnabled: true })).at(-1)
    assert.equal(neck.width, 1.2)
    const back = parseModel(serialize(traced({ photoFixed: true, photoPattern: 250 })))
    assert.equal(back.photoFixed, true)
    assert.equal(back.photoPattern, 250)
})

test('a model file cannot bring values the method does not know', () => {
    const text = serialize(traced()).replace('"photoCrystal": "big"', '"photoCrystal": "constructor"').replace('"photoTerms": 40', '"photoTerms": 9000')
    const back = parseModel(text)
    assert.equal(back.photoCrystal, 'big')
    assert.equal(back.photoTerms, 40)
    // an unknown name falls back to the first crystal in the geometry too
    assert.deepEqual(photo({ crystal: 'constructor', radius: 50 }).outline, photo({ crystal: 'big', radius: 50 }).outline)
})
