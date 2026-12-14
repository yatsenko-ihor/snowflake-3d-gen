// Decorative snow behind the snowflake
export function startSnowfall(canvas) {
    const ctx = canvas.getContext('2d')
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const flakes = Array.from({ length: 110 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: Math.random() * 2.2 + 0.6,
        speed: Math.random() * 0.0006 + 0.0002,
        phase: Math.random() * 7,
    }))

    function frame(t) {
        if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
            canvas.width = innerWidth
            canvas.height = innerHeight
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'
        for (const f of flakes) {
            if (!still) f.y = (f.y + f.speed) % 1
            const sway = still ? 0 : Math.sin(t / 1400 + f.phase) * 14
            ctx.beginPath()
            ctx.arc(f.x * canvas.width + sway, f.y * canvas.height, f.r, 0, Math.PI * 2)
            ctx.fill()
        }
        requestAnimationFrame(frame)
    }
    frame(0)
}
