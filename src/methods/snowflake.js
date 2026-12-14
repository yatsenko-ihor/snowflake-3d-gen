import { grownStrokes, loopRing } from '../core/geometry.js'
import { makeParams } from '../core/presets.js'
import { theme } from '../core/theme.js'

export default {
    name: 'Snowflake',
    params: makeParams(),

    // progress below 1 draws a moment of the growth, without the loop
    draw(ctx, params = this.params, progress = 1) {
        ctx.strokeStyle = params.color
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        for (const { points, width } of grownStrokes(params, progress)) {
            ctx.lineWidth = width
            ctx.beginPath()
            ctx.moveTo(...points[0])
            for (const point of points.slice(1)) ctx.lineTo(...point)
            ctx.stroke()
        }
        const ring = progress >= 1 && loopRing(params)
        if (ring) drawLoop(ctx, ring)
    },
}

function fillShape(ctx, points) {
    ctx.beginPath()
    ctx.moveTo(...points[0])
    for (const point of points.slice(1)) ctx.lineTo(...point)
    ctx.closePath()
    ctx.fill()
}

function drawLoop(ctx, { x, outer, inner }) {
    const top = Math.min(...outer.map(([, y]) => y))
    ctx.save()
    ctx.fillStyle = theme.loopColor
    fillShape(ctx, outer)
    // punch the hole through the ring and the stem
    ctx.globalCompositeOperation = 'destination-out'
    fillShape(ctx, inner)
    ctx.restore()

    // the thread is on screen only, it is not a part of the model
    ctx.save()
    ctx.strokeStyle = theme.loopColor
    ctx.lineWidth = 1.2 / (ctx.getTransform().a || 1) // the same on any zoom
    ctx.globalAlpha = 0.6
    ctx.beginPath()
    ctx.moveTo(x, top)
    ctx.lineTo(x, -4000)
    ctx.stroke()
    ctx.restore()
}
