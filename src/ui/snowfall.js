// Decorative snow behind the snowflake. Each layer is one picture that CSS
// moves down, so the browser repaints nothing while it falls.
const TILE = 600 // px, the same as the distance in the CSS animation

function tile(count, size) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = TILE
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'
    for (let i = 0; i < count; i++) {
        const r = size * (0.6 + Math.random() * 0.8)
        // away from the edges, so no flake is cut where the tiles meet
        const x = 4 + Math.random() * (TILE - 8)
        const y = 4 + Math.random() * (TILE - 8)
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
    }
    return canvas.toDataURL()
}

export function startSnowfall(element) {
    // [flakes in a tile, radius]: near flakes are larger, fewer and faster
    for (const [count, size] of [[26, 0.8], [14, 1.4], [6, 2.2]]) {
        const layer = document.createElement('i')
        layer.style.backgroundImage = `url(${tile(count, size)})`
        element.append(layer)
    }
}
