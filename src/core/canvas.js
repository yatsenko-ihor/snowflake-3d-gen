import { fitView } from './viewport.js'

export const canvas = document.getElementById('c')
export const ctx = canvas.getContext('2d')

// the parameters panel is a bottom sheet on phones and upright tablets
export const sheetQuery = matchMedia(
  '(max-width: 900px) and (orientation: portrait), (max-width: 600px)'
)

// a resize wipes the canvas, so the drawing has to be repeated
let resizes = 0

export function resize() {
  resizes++
  const ratio = window.devicePixelRatio || 1
  canvas.width = innerWidth * ratio
  canvas.height = innerHeight * ratio
}
resize()
addEventListener('resize', resize)

// the part of the screen that neither the header nor the panel covers
function freeArea() {
  const header = document.querySelector('.topbar').getBoundingClientRect()
  const panel = document.querySelector('#panel')?.getBoundingClientRect()
  const area = { left: 0, top: header.bottom, right: innerWidth, bottom: innerHeight }
  if (panel && sheetQuery.matches) area.bottom = panel.top
  else if (panel && !document.querySelector('#panel.collapsed')) area.right = panel.left
  return area
}

// where the last frame put the centre of the snowflake, in CSS pixels
export const view = { x: 0, y: 0, scale: 1 }

// Everything outside the model that changes the picture: the free area and the size
export function layout() {
  const area = freeArea()
  return { area, key: `${resizes} ${Object.values(area)}` }
}

// radius: how far the drawing reaches from its centre
export function clear(area, radius) {
  const ratio = window.devicePixelRatio || 1
  Object.assign(view, fitView(area, radius))
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.setTransform(
    ratio * view.scale, 0, 0, ratio * view.scale,
    ratio * view.x, ratio * view.y
  )
}
