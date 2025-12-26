export class Engine {
  constructor(ctx) {
    this.ctx = ctx
    this.method = null
    this.state = {}
    this.last = 0
  }

  setMethod(method) {
    this.method = method
    this.state = {}
    method.init(this.state)
  }

  update(t = 0) {
    const dt = t - this.last || 16
    this.last = t

    this.method?.step?.(this.state, dt)
    this.method?.draw(this.state, this.ctx)

    requestAnimationFrame((t) => this.update(t))
  }
}
