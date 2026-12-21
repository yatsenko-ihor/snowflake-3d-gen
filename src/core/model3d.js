import * as THREE from 'three'
import { holesOf } from './holes.js'
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js'

export function toShape(polygon) {
    const vectors = (points) => points.map(([x, y]) => new THREE.Vector2(x, y))
    const shape = new THREE.Shape(vectors(polygon))
    for (const hole of holesOf(polygon)) shape.holes.push(new THREE.Path(vectors(hole)))
    return shape
}

// The printed model: true size, no bevel, independent of what the preview shows
export function polygonsToStl(polygons, height) {
    const group = new THREE.Group()
    for (const polygon of polygons)
        group.add(
            new THREE.Mesh(
                new THREE.ExtrudeGeometry(toShape(polygon), {
                    depth: height,
                    bevelEnabled: false,
                })
            )
        )
    group.updateMatrixWorld(true)
    const stl = new STLExporter().parse(group, { binary: false })
    for (const mesh of group.children) mesh.geometry.dispose()
    return stl
}
