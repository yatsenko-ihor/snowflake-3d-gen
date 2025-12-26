export default {
  name: 'DLA',

  params: {
    particles: 5,
    radius: 300,
    stickDist: 16,
  },

  init(state) {
    state.points = [{ x: 0, y: 0 }]
  },

  step(state) {
    for (let i = 0; i < this.params.particles; i++) {
      let a = Math.random() * Math.PI * 2
      let x = Math.cos(a) * this.params.radius
      let y = Math.sin(a) * this.params.radius

      for (let s = 0; s < 500; s++) {
        x += Math.random() * 4 - 2
        y += Math.random() * 4 - 2
        for (const p of state.points) {
          if ((x - p.x) ** 2 + (y - p.y) ** 2 < this.params.stickDist) {
            state.points.push({ x, y })
            return
          }
        }
      }
    }
  },

  draw(state, ctx) {
    ctx.fillStyle = '#fff'
    state.points.forEach((p) => ctx.fillRect(p.x, p.y, 2, 2))
  },
}
