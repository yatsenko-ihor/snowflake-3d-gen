// L-systems: a short text is rewritten by rules again and again, and a "turtle"
// reads the result as drawing commands. No DOM here.
//
//   F or G   draw a line forward        f        move forward without a line
//   + and -  turn left / right          |        turn around
//   [ and ]  start / end a side branch  others   only take part in the rules
//
// Rules and axioms come from files of other people, so the work is limited: the
// text, the number of lines and the depth have limits, and they are never
// run as code.

export const MAX_DEPTH = 12
export const MAX_SEGMENTS = 6000 // lines of the drawing
const MAX_CHARS = 150000 // length of the text during the rewriting
export const MAX_RULES = 24
export const MAX_TEXT = 200 // the axiom and the right side of a rule

const cache = new Map()

// "F=F+F--F+F" per line (also "F->..." and "F:..."). { rules: Map, errors: [line] }
export function parseRules(text) {
    const rules = new Map()
    const errors = []
    const lines = String(text ?? '').split(/[\n;]/).map((line) => line.trim()).filter(Boolean)
    for (const line of lines.slice(0, MAX_RULES)) {
        const match = line.match(/^(\S)\s*(?:=>|->|\u2192|=|:)\s*(.*)$/u)
        const right = match?.[2].replace(/\s+/g, '')
        if (!match || right.length > MAX_TEXT) errors.push(line.slice(0, 40))
        else rules.set(match[1], right)
    }
    if (lines.length > MAX_RULES) errors.push(lines[MAX_RULES].slice(0, 40))
    return { rules, errors }
}

const drawn = (text) => text.replace(/[^FG]/g, '').length

// The text after `depth` rewritings, or after as many as the limits allow.
// { text, depth: how many were done, limited }
export function expand(axiom, rules, depth) {
    let text = axiom.replace(/\s+/g, '').slice(0, MAX_TEXT)
    for (let done = 0; done < depth; done++) {
        let next = ''
        for (const char of text) {
            next += rules.get(char) ?? char
            if (next.length > MAX_CHARS) return { text, depth: done, limited: true }
        }
        if (next === text) return { text, depth: depth, limited: false } // nothing changes any more
        if (drawn(next) > MAX_SEGMENTS) return { text, depth: done, limited: true }
        text = next
    }
    return { text, depth, limited: false }
}

// the lines the turtle draws: [{ points }], one unit long each. '+' turns to
// the left on the screen (y grows downwards), so the angle grows to the right.
function trace(text, angle, heading) {
    const turn = (angle * Math.PI) / 180
    let direction = (heading * Math.PI) / 180
    let x = 0
    let y = 0
    const stack = []
    const lines = []
    let line = null
    for (const char of text) {
        if (char === 'F' || char === 'G' || char === 'f') {
            if (char === 'f') line = null
            else if (!line) lines.push((line = { points: [[x, y]] }))
            x += Math.cos(direction)
            y += Math.sin(direction)
            line?.points.push([x, y])
        } else if (char === '+') direction -= turn
        else if (char === '-') direction += turn
        else if (char === '|') direction += Math.PI
        else if (char === '[') {
            if (stack.length < MAX_TEXT) stack.push([x, y, direction])
            line = null
        } else if (char === ']') {
            ;[x, y, direction] = stack.pop() ?? [x, y, direction]
            line = null
        }
    }
    return lines
}

const lengthOf = (points) =>
    points.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - points[i][0], y - points[i][1]), 0)

// The drawing for an L-system in a circle of `radius` around the centre of its box.
// { strokes: [{ points, start }], segments, length, top, topX, reach, depth, limited, errors }
// `top` is how high the drawing reaches, `topX` where; a stroke begins `start` away
// from the beginning of the drawing along the lines.
export function lsystem({ axiom, rules, angle, heading, depth, radius }) {
    const key = JSON.stringify([axiom, rules, angle, heading, depth, radius])
    if (!cache.has(key)) {
        const parsed = parseRules(rules)
        const levels = Math.min(MAX_DEPTH, Math.max(0, Math.round(depth)))
        const result = expand(String(axiom ?? ''), parsed.rules, levels)
        const lines = trace(result.text, angle, heading)
        const all = lines.flatMap((l) => l.points)
        const segments = lines.reduce((sum, l) => sum + l.points.length - 1, 0)
        let strokes = []
        let top = 0
        let topX = 0
        let reach = 0
        let length = 0
        if (segments) {
            const xs = all.map(([x]) => x)
            const ys = all.map(([, y]) => y)
            const centre = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
            const far = Math.max(...all.map(([x, y]) => Math.hypot(x - centre[0], y - centre[1])))
            const k = radius / far
            for (const { points } of lines) {
                const fitted = points.map(([x, y]) => [(x - centre[0]) * k, (y - centre[1]) * k])
                // a closed line goes once more over its first segment, so the ends
                // do not leave a notch where they meet
                const [first, last] = [fitted[0], fitted[fitted.length - 1]]
                if (fitted.length > 3 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-6 * radius)
                    fitted.push(fitted[1])
                strokes.push({ points: fitted, start: length })
                length += lengthOf(fitted)
            }
            const flat = strokes.flatMap((s) => s.points)
            top = Math.max(...flat.map(([, y]) => -y))
            // the highest point, the one nearest to the middle if there are several
            topX = flat
                .filter(([, y]) => -y > top - 1e-6 * radius)
                .map(([x]) => x)
                .sort((a, b) => Math.abs(a) - Math.abs(b))[0]
            reach = Math.max(...flat.map(([x, y]) => Math.hypot(x, y)))
        }
        cache.set(key, { strokes, segments, length, top, topX, reach, depth: result.depth, limited: result.limited, errors: parsed.errors })
        if (cache.size > 24) cache.delete(cache.keys().next().value)
    }
    return cache.get(key)
}
