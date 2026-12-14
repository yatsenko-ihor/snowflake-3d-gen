// A flat black shape in millimetres, ready for cutting
import { bounds, generatePolygons } from './polygons.js'
import { unionOutline } from './union.js'

export function generateSVG(params) {
    const polygons = generatePolygons(params)
    const [minX, minY, maxX, maxY] = bounds(polygons)
    const [width, height] = [maxX - minX, maxY - minY].map((v) => v.toFixed(2))
    const path = unionOutline(polygons)
        .map((loop) => `M${loop.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join('L')}Z`)
        .join('')
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="${minX.toFixed(3)} ${minY.toFixed(3)} ${width} ${height}">
<path fill="#000" fill-rule="evenodd" d="${path}"/>
</svg>
`
}
