// Colouring of the generated OpenSCAD code. Returns safe HTML.
const tokens =
    /(?<comment>\/\/.*|\/\*[\s\S]*?\*\/)|(?<keyword>\b(?:module|function|for|if|else|let|true|false)\b)|(?<call>\b[A-Za-z_]\w*(?=\s*\())|(?<number>-?\b\d+(?:\.\d+)?\b)|(?<special>\$\w+)/g

const escape = (text) =>
    text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])

export function highlightSCAD(code) {
    let html = ''
    let end = 0
    for (const match of code.matchAll(tokens)) {
        const kind = Object.keys(match.groups).find((k) => match.groups[k] !== undefined)
        html += escape(code.slice(end, match.index))
        html += `<span class="scad-${kind}">${escape(match[0])}</span>`
        end = match.index + match[0].length
    }
    return html + escape(code.slice(end))
}
