import * as THREE from 'three'
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js'

export const DEPTH = 2 // same height as linear_extrude in the SCAD export

export function toShape(polygon) {
    const vectors = (points) => points.map(([x, y]) => new THREE.Vector2(x, y))
    const shape = new THREE.Shape(vectors(polygon))
    if (polygon.hole) shape.holes.push(new THREE.Path(vectors(polygon.hole)))
    return shape
}

// The printed model: true size, no bevel, independent of what the preview shows
export function polygonsToStl(polygons) {
    const group = new THREE.Group()
    for (const polygon of polygons)
        group.add(
            new THREE.Mesh(
                new THREE.ExtrudeGeometry(toShape(polygon), {
                    depth: DEPTH,
                    bevelEnabled: false,
                })
            )
        )
    group.updateMatrixWorld(true)
    const stl = new STLExporter().parse(group, { binary: false })
    for (const mesh of group.children) mesh.geometry.dispose()
    return stl
}
