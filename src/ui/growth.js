// The "grow" button: plays the growth of the snowflake, on the screen only
import { icon } from '../core/icons.js'
import { t } from '../core/i18n.js'

const DURATION = 3500 // ms

export function createGrowth(button, canvas) {
    let started = null

    function show(running) {
        const key = running ? 'stopGrowth' : 'grow'
        button.innerHTML = `${icon(running ? 'stop' : 'play')}<span data-i18n="${key}">${t(key)}</span>`
    }

    function stop() {
        started = null
        show(false)
    }

    button.addEventListener('click', () => {
        if (started !== null) return stop()
        started = performance.now()
        show(true)
    })
    // editing by hand needs the whole snowflake
    canvas.addEventListener('pointerdown', stop)
    show(false)

    // 0..1 while growing, 1 the rest of the time
    return () => {
        if (started === null) return 1
        const progress = (performance.now() - started) / DURATION
        if (progress < 1) return Math.max(0, progress)
        stop()
        return 1
    }
}
