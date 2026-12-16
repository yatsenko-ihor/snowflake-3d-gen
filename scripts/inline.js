// Puts the files that a built page refers to inside the page itself
const types = { svg: 'image/svg+xml', ico: 'image/x-icon', png: 'image/png' }

// read(path) returns the content of a built file as a Buffer
export function inline(html, read) {
    const text = (path) => read(path).toString('utf8')
    return html
        .replace(/<script type="module" crossorigin src="\.\/([^"]+)"><\/script>/g, (_, path) => {
            // these would end the tag early; both are valid escapes in JavaScript strings
            const code = text(path).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')
            return `<script type="module">${code}</script>`
        })
        .replace(/<link rel="stylesheet" crossorigin href="\.\/([^"]+)">/g, (_, path) => `<style>${text(path)}</style>`)
        .replace(/(<link rel="(?:icon|apple-touch-icon)" href=")\.\/([^"]+)"/g, (_, start, path) => {
            const type = types[path.split('.').pop()]
            return `${start}data:${type};base64,${read(path).toString('base64')}"`
        })
}
