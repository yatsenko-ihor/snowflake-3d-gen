// Drag points on the snowflake: the gold one sets the angle and the length of
// the selected branch, the blue ones move branches along the arm.
import { canvas, view } from '../core/canvas.js'
import { dragBranch } from '../core/editor.js'
import { branchLength } from '../core/geometry.js'
import { theme } from '../core/theme.js'

const GRAB = 22 // px: large enough for a finger

export function createHandles(state) {
    let dragging = null

    function positions() {
        const { params, selected } = state
        const roots = params.branches.map((branch, index) => ({
            kind: 'root',
            index,
            x: 0,
            y: -params.length * branch.dist,
        }))
        const branch = params.branches[selected]
        const angle = (branch.angle * Math.PI) / 180
        const length = branchLength(params, branch)
        const tip = {
            kind: 'tip',
            index: selected,
            x: length * Math.sin(angle),
            y: roots[selected].y - length * Math.cos(angle),
        }
        return [tip, ...roots]
    }

    const toModel = (e) => [
        (e.clientX - view.x) / view.scale,
        (e.clientY - view.y) / view.scale,
    ]

    function hit(e) {
        const [x, y] = toModel(e)
        const near = positions()
            .map((h) => ({ ...h, distance: Math.hypot(h.x - x, h.y - y) * view.scale }))
            .filter((h) => h.distance <= GRAB)
        return near.sort((a, b) => a.distance - b.distance)[0]
    }

    canvas.addEventListener('pointerdown', (e) => {
        const handle = hit(e)
        if (!handle) return
        e.preventDefault()
        dragging = handle
        canvas.setPointerCapture(e.pointerId)
        state.selected = handle.index
        state.tab = 'branch'
        state.changed()
    })

    canvas.addEventListener('pointermove', (e) => {
        if (!dragging) {
            canvas.style.cursor = hit(e) ? 'grab' : ''
            return
        }
        const branch = state.params.branches[dragging.index]
        dragBranch(state.params, branch, dragging.kind, ...toModel(e))
        state.changed()
    })

    for (const type of ['pointerup', 'pointercancel'])
        canvas.addEventListener(type, () => (dragging = null))

    return function draw(ctx) {
        const points = positions()
        const tip = points[0]
        const root = points[1 + state.selected]
        ctx.save()
        ctx.strokeStyle = theme.loopColor
        ctx.lineWidth = 1.5 / view.scale
        ctx.setLineDash([6 / view.scale, 5 / view.scale])
        ctx.beginPath()
        ctx.moveTo(root.x, root.y)
        ctx.lineTo(tip.x, tip.y)
        ctx.stroke()
        for (const h of points) {
            const selected = h.index === state.selected
            ctx.fillStyle = h.kind === 'tip' ? theme.loopColor : '#6fc3ff'
            ctx.beginPath()
            ctx.arc(h.x, h.y, (selected ? 8 : 6) / view.scale, 0, Math.PI * 2)
            ctx.fill()
        }
        ctx.restore()
    }
}
