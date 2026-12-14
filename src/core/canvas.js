import { fitView } from './viewport.js'

export const canvas = document.getElementById('c')
export const ctx = canvas.getContext('2d')

// the parameters panel is a bottom sheet on phones and upright tablets
export const sheetQuery = matchMedia(
  '(max-width: 900px) and (orientation: portrait), (max-width: 600px)'
)

export function resize() {
  const ratio = window.devicePixelRatio || 1
  canvas.width = innerWidth * ratio
  canvas.height = innerHeight * ratio
}
resize()
addEventListener('resize', resize)

// the part of the screen that neither the header nor the panel covers
function freeArea() {
  const header = document.querySelector('.topbar').getBoundingClientRect()
  const panel = document.querySelector('.lil-gui.lil-root')?.getBoundingClientRect()
  const area = { left: 0, top: header.bottom, right: innerWidth, bottom: innerHeight }
  if (panel && sheetQuery.matches) area.bottom = panel.top
  else if (panel) area.right = panel.left
  return area
}

// radius: how far the drawing reaches from its centre
export function clear(radius) {
  const ratio = window.devicePixelRatio || 1
  const view = fitView(freeArea(), radius)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.setTransform(
    ratio * view.scale, 0, 0, ratio * view.scale,
    ratio * view.x, ratio * view.y
  )
}
