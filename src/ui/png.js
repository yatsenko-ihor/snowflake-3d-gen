// A picture of the ornament on the theme background
import { bounds, generatePolygons } from '../core/polygons.js'
import { theme } from '../core/theme.js'
import snowflake from '../methods/snowflake.js'

const SIZE = 2000

function canvas() {
    const element = document.createElement('canvas')
    element.width = element.height = SIZE
    return element
}

export function renderPNG(params) {
    const [minX, minY, maxX, maxY] = bounds(generatePolygons(params))
    const scale = (SIZE * 0.86) / Math.max(maxX - minX, maxY - minY)

    // the loop punches a hole, so the flake needs a layer of its own
    const layer = canvas()
    const flake = layer.getContext('2d')
    flake.setTransform(
        scale, 0, 0, scale,
        SIZE / 2 - ((minX + maxX) / 2) * scale,
        SIZE / 2 - ((minY + maxY) / 2) * scale
    )
    snowflake.draw(flake, params)

    const picture = canvas()
    const ctx = picture.getContext('2d')
    const gradient = ctx.createRadialGradient(SIZE / 2, SIZE / 2, 0, SIZE / 2, SIZE / 2, SIZE * 0.75)
    theme.background.forEach((color, i) => gradient.addColorStop(i, color))
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, SIZE, SIZE)
    ctx.drawImage(layer, 0, 0)
    return new Promise((resolve) => picture.toBlob(resolve, 'image/png'))
}
