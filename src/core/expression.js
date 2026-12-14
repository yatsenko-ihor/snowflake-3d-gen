// A formula interpreter. Formulas come from files of other people, so they are
// never run as JavaScript: only numbers, operators, the given variables and Math.

const TOKEN = /\s*(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?|[A-Za-z_]\w*|\*\*|<=|>=|===?|!==?|&&|\|\||[-+*/%()<>?:,.!]|\S)/y

// from the weakest to the strongest
const LEVELS = [
    { '||': (a, b) => a || b },
    { '&&': (a, b) => a && b },
    { '==': (a, b) => a === b, '===': (a, b) => a === b, '!=': (a, b) => a !== b, '!==': (a, b) => a !== b },
    { '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b },
    { '+': (a, b) => a + b, '-': (a, b) => a - b },
    { '*': (a, b) => a * b, '/': (a, b) => a / b, '%': (a, b) => a % b },
]

const PREFIX = { '-': (a) => -a, '+': (a) => +a, '!': (a) => !a }

const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key)

function tokenize(text) {
    const tokens = []
    TOKEN.lastIndex = 0
    for (let match; (match = TOKEN.exec(text)); ) tokens.push(match[1])
    return tokens
}

// "a, b" -> a function of the variables that returns [a, b]. Unknown names and
// bad syntax are reported when compiling, with the errors JavaScript would use.
export function compileExpression(text, variables) {
    const tokens = tokenize(text)
    let position = 0

    const peek = () => tokens[position]
    const take = (expected) => {
        const token = tokens[position++]
        if (expected && token !== expected)
            throw new SyntaxError(`expected "${expected}"${token ? ` before "${token}"` : ''}`)
        return token
    }

    function ternary() {
        const condition = binary(0)
        if (peek() !== '?') return condition
        take()
        const yes = ternary()
        take(':')
        const no = ternary()
        return (scope) => (condition(scope) ? yes(scope) : no(scope))
    }

    function binary(level) {
        if (level === LEVELS.length) return unary()
        let left = binary(level + 1)
        while (own(LEVELS[level], peek() ?? '')) {
            const operator = LEVELS[level][take()]
            const a = left
            const b = binary(level + 1)
            left = (scope) => operator(a(scope), b(scope))
        }
        return left
    }

    function unary() {
        if (own(PREFIX, peek() ?? '')) {
            const operator = PREFIX[take()]
            const value = unary()
            return (scope) => operator(value(scope))
        }
        const base = primary()
        if (peek() !== '**') return base
        take()
        const exponent = unary()
        return (scope) => base(scope) ** exponent(scope)
    }

    function primary() {
        const token = take()
        if (token === undefined) throw new SyntaxError('the formula is not finished')
        if (/^\.?\d/.test(token)) {
            const value = Number(token)
            return () => value
        }
        if (token === '(') {
            const inside = ternary()
            take(')')
            return inside
        }
        if (token === 'Math') return math()
        if (!/^[A-Za-z_]/.test(token)) throw new SyntaxError(`unexpected "${token}"`)
        if (!variables.includes(token)) throw new ReferenceError(`${token} is not defined`)
        return (scope) => scope[token]
    }

    function math() {
        take('.')
        const name = take()
        if (!name || !own(Math, name)) throw new ReferenceError(`Math.${name} is not defined`)
        const member = Math[name]
        if (typeof member !== 'function') return () => member
        take('(')
        const args = []
        while (peek() !== ')') {
            args.push(ternary())
            if (peek() !== ')') take(',')
        }
        take(')')
        return (scope) => member(...args.map((argument) => argument(scope)))
    }

    const parts = []
    do {
        parts.push(ternary())
        if (peek() === undefined) break
        take(',')
    } while (peek() !== undefined)

    return (scope) => parts.map((part) => part(scope))
}
