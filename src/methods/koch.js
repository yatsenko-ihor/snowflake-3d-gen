// src/methods/koch.js

export default {
  name: 'Koch',

  // 👉 автоматично підхоплюються GUI
  params: {
    depth: 4,
    length: 220,
    branches: 6,
    animate: false,
  },

  // 👉 ініціалізація стану
  init(state) {
    state.currentDepth = this.params.animate ? 0 : this.params.depth
    state.timer = 0
  },

  // 👉 крок симуляції
  step(state, dt) {
    if (!this.params.animate) return

    state.timer += dt
    if (state.timer > 600) {
      state.timer = 0
      state.currentDepth = Math.min(state.currentDepth + 1, this.params.depth)
    }
  },

  // 👉 рендер
  draw(state, ctx) {
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 1

    for (let i = 0; i < this.params.branches; i++) {
      const angle = (i * Math.PI * 2) / this.params.branches
      const A = { x: 0, y: 0 }
      const E = {
        x: this.params.length * Math.cos(angle),
        y: this.params.length * Math.sin(angle),
      }

      const pts = generateKochPoints(A, E, state.currentDepth)

      ctx.beginPath()
      ctx.moveTo(pts[0].x, pts[0].y)
      for (let p = 1; p < pts.length; p++) ctx.lineTo(pts[p].x, pts[p].y)
      ctx.stroke()
    }
  },
}

/* ===== robust point generator for Koch curve between A and E ===== */
function generateKochPoints(A, E, depth) {
  if (depth === 0) return [A, E]

  const vx = (E.x - A.x) / 3
  const vy = (E.y - A.y) / 3

  const B = { x: A.x + vx, y: A.y + vy }
  const D = { x: A.x + 2 * vx, y: A.y + 2 * vy }

  const dx = D.x - B.x
  const dy = D.y - B.y
  const cos60 = Math.cos(Math.PI / 3)
  const sin60 = Math.sin(Math.PI / 3)

  const C = {
    x: B.x + dx * cos60 - dy * sin60,
    y: B.y + dx * sin60 + dy * cos60,
  }

  const p1 = generateKochPoints(A, B, depth - 1)
  const p2 = generateKochPoints(B, C, depth - 1)
  const p3 = generateKochPoints(C, D, depth - 1)
  const p4 = generateKochPoints(D, E, depth - 1)

  return [...p1.slice(0, -1), ...p2.slice(0, -1), ...p3.slice(0, -1), ...p4]
}
