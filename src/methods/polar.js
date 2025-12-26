export default {
  name: 'Polar',

  params: {
    radius: 220,
    k1: 0.6,
    k2: 0.18,
    steps: 3000,
  },

  init(state) {
    state.t = 0
  },

  step(state, dt) {
    state.t += dt
  },

  draw(state, ctx) {
    ctx.strokeStyle = '#9fd3ff'
    ctx.beginPath()

    for (let i = 0; i <= this.params.steps; i++) {
      const a = (i / this.params.steps) * Math.PI * 2
      const r =
        this.params.radius *
        (1 +
          this.params.k1 * Math.cos(6 * a) +
          this.params.k2 * Math.cos(12 * a))

      const x = r * Math.cos(a)
      const y = r * Math.sin(a)
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
    }
    ctx.stroke()
  },
}
