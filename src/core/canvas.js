export const canvas = document.getElementById('c')
export const ctx = canvas.getContext('2d')

export function resize() {
  canvas.width = innerWidth
  canvas.height = innerHeight
}
resize()
addEventListener('resize', resize)

export function clear() {
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = '#0b1020'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.translate(canvas.width / 2, canvas.height / 2)
}
