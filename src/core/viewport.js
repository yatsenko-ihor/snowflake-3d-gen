// Where the snowflake goes: the middle of the free area, shrunk to fit it
export function fitView(area, radius) {
    const width = area.right - area.left
    const height = area.bottom - area.top
    // at most 500 px across, whatever the size in millimetres
    const scale = Math.min(250, Math.min(width, height) / 2) / radius
    return {
        x: area.left + width / 2,
        y: area.top + height / 2,
        scale: Math.max(0.1, scale),
    }
}
