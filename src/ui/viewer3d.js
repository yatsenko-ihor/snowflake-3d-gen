import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { toShape } from '../core/model3d.js'

const SIZE = 300 // the ornament is scaled to this size on screen

const views = {
    front: [0, 0, 1],
    angle: [-0.6, -0.35, 0.72],
    side: [1, 0, 0.001],
}

const materials = {
    snow: { color: 0xf4f8ff, metalness: 0.05, roughness: 0.45, envMapIntensity: 0.55, emissive: 0x20252e },
    gold: { color: 0xffcc66, metalness: 0.75, roughness: 0.28, envMapIntensity: 1.2, emissive: 0x4a2f05 },
    ice: { color: 0x9fd4ff, metalness: 0.6, roughness: 0.12, envMapIntensity: 1.3, emissive: 0x0d3554 },
}

// a soft round dot for the snow and the lights in the background
function dotTexture() {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const ctx = canvas.getContext('2d')
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, 'rgba(255,255,255,1)')
    gradient.addColorStop(0.45, 'rgba(255,255,255,0.7)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(canvas)
}

function points(count, map, options, place) {
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) positions.set(place(i), i * 3)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return new THREE.Points(
        geometry,
        new THREE.PointsMaterial({ map, transparent: true, depthWrite: false, ...options })
    )
}

const between = (min, max) => min + Math.random() * (max - min)

export function createViewer(container, canvas) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    // the lights and the ornament stand still, only the camera moves
    renderer.shadowMap.autoUpdate = false

    const scene = new THREE.Scene()
    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()

    const camera = new THREE.PerspectiveCamera(40, 1, 1, 5000)
    const controls = new OrbitControls(camera, canvas)
    controls.enableDamping = true
    controls.zoomToCursor = true
    controls.minDistance = 80
    controls.maxDistance = 2500
    controls.autoRotateSpeed = 2

    scene.add(new THREE.HemisphereLight(0xdbe8ff, 0x2a2035, 0.6))
    const key = new THREE.DirectionalLight(0xfff2dc, 1.6)
    key.position.set(-180, 260, 320)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    Object.assign(key.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, far: 1200 })
    key.shadow.radius = 4
    scene.add(key)
    // lights the lower arms, which the key light from above leaves dim
    const fill = new THREE.DirectionalLight(0xdfe9ff, 0.9)
    fill.position.set(120, -220, 300)
    scene.add(fill)
    const rim = new THREE.DirectionalLight(0x7fb4ff, 1.2)
    rim.position.set(260, -80, -200)
    scene.add(rim)

    // a wall behind the ornament that shows nothing but its shadow
    const wall = new THREE.Mesh(
        new THREE.PlaneGeometry(2000, 2000),
        new THREE.ShadowMaterial({ opacity: 0.16 })
    )
    wall.position.z = -130
    wall.receiveShadow = true
    scene.add(wall)

    const dot = dotTexture()
    const winter = new THREE.Group()
    const snow = points(500, dot, { size: 5, opacity: 0.85 }, () => [
        between(-500, 500),
        between(-400, 400),
        between(-400, 250),
    ])
    winter.add(snow)
    for (const color of [0xffc66b, 0xff6b6b, 0x7fd8ff])
        winter.add(
            points(14, dot, { size: 55, opacity: 0.35, color }, () => [
                between(-600, 600),
                between(-400, 400),
                between(-700, -350),
            ])
        )
    scene.add(winter)

    const material = new THREE.MeshStandardMaterial(materials.snow)
    const ornament = new THREE.Group()
    scene.add(ornament)

    // the model on display, and its copy in pieces while it grows
    let shown = null
    let growing = null

    // short plain pieces in one mesh: a part of it is the snowflake half grown
    function buildGrowth(pieces) {
        const { center, height } = shown
        const ends = []
        let count = 0
        const parts = pieces.map(({ polygon }) => {
            const geometry = new THREE.ExtrudeGeometry(toShape(polygon), {
                depth: height,
                bevelEnabled: false,
            })
            geometry.translate(-center.x, -center.y, -height / 2)
            geometry.rotateX(Math.PI)
            ends.push((count += geometry.attributes.position.count))
            return geometry
        })
        const mesh = new THREE.Mesh(mergeGeometries(parts), material)
        for (const part of parts) part.dispose()
        mesh.castShadow = true
        ornament.add(mesh)
        return { mesh, ends, pieces }
    }

    // progress 0..1; `makePieces` is called once per shown model
    function grow(progress, makePieces) {
        if (!shown) return
        const running = progress < 1
        if (!running && !growing) return
        if (running) growing ??= buildGrowth(makePieces())
        // the finished mesh has the bevel, the loop and the thread
        for (const child of ornament.children) child.visible = !running
        renderer.shadowMap.needsUpdate = true
        if (!growing) return
        growing.mesh.visible = running
        if (!running) return
        const { pieces, ends, mesh } = growing
        const reached = progress * pieces[pieces.length - 1].at
        let done = 0
        while (done < pieces.length && pieces[done].at <= reached) done++
        mesh.geometry.setDrawRange(0, done ? ends[done - 1] : 0)
    }

    function clear() {
        growing = shown = null
        for (const child of [...ornament.children]) {
            ornament.remove(child)
            child.geometry.dispose()
            if (child.material !== material) child.material.dispose()
        }
    }

    function show(polygons, height) {
        clear()
        const box = new THREE.Box2()
        for (const polygon of polygons)
            for (const [x, y] of polygon) box.expandByPoint(new THREE.Vector2(x, y))
        if (box.isEmpty()) return
        const center = box.getCenter(new THREE.Vector2())
        const size = box.getSize(new THREE.Vector2())
        const scale = SIZE / (Math.max(size.x, size.y) || 1)

        // one mesh: a draw call for every short line was slow
        const parts = polygons.map((polygon) => {
            // the bevel is cosmetic and stays inside the outline; the STL has none
            const bevel = 0.15
            const geometry = new THREE.ExtrudeGeometry(toShape(polygon), {
                depth: height,
                bevelThickness: bevel,
                bevelSize: bevel,
                bevelOffset: -bevel,
                bevelSegments: 3,
            })
            geometry.translate(-center.x, -center.y, -height / 2)
            // screen coordinates grow downwards, 3D ones grow upwards
            geometry.rotateX(Math.PI)
            return geometry
        })
        const mesh = new THREE.Mesh(mergeGeometries(parts), material)
        for (const part of parts) part.dispose()
        mesh.castShadow = true
        ornament.add(mesh)
        ornament.scale.setScalar(scale)
        renderer.shadowMap.needsUpdate = true
        shown = { center, height, mesh }

        const loop = polygons.find((polygon) => polygon.hole)
        if (loop) {
            const top = Math.min(...loop.map((p) => p[1]))
            const x = loop.reduce((sum, p) => sum + p[0], 0) / loop.length
            const thread = new THREE.Mesh(
                new THREE.CylinderGeometry(0.1, 0.1, 1000, 6),
                new THREE.MeshStandardMaterial({ color: 0xe9c46a, roughness: 0.5 })
            )
            thread.position.set(x - center.x, center.y - top + 500, 0)
            ornament.add(thread)
        }
    }

    // distance at which the whole ornament is visible
    function fitDistance() {
        const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
        return (SIZE * 0.68) / half / Math.min(1, camera.aspect)
    }

    let flight = null
    function flyTo(position, target = new THREE.Vector3()) {
        if (still) {
            camera.position.copy(position)
            controls.target.copy(target)
            return
        }
        flight = {
            start: performance.now(),
            from: camera.position.clone(),
            fromTarget: controls.target.clone(),
            to: position,
            target,
        }
    }

    function view(name) {
        const direction = new THREE.Vector3(...views[name]).normalize()
        flyTo(direction.multiplyScalar(fitDistance()))
    }

    // the same direction as now, from the fitting distance
    function fit() {
        const direction = camera.position.clone().sub(controls.target).normalize()
        flyTo(direction.multiplyScalar(fitDistance()))
    }

    function zoom(factor) {
        const offset = camera.position.clone().sub(controls.target)
        const distance = THREE.MathUtils.clamp(
            offset.length() / factor,
            controls.minDistance,
            controls.maxDistance
        )
        flyTo(offset.setLength(distance).add(controls.target), controls.target.clone())
    }

    function resize() {
        const { clientWidth: width, clientHeight: height } = container
        if (!width || !height) return
        renderer.setSize(width, height, false)
        camera.aspect = width / height
        camera.updateProjectionMatrix()
    }
    new ResizeObserver(resize).observe(container)
    resize()
    camera.position.set(...views.angle).setLength(fitDistance())

    controls.addEventListener('start', () => (flight = null))
    canvas.addEventListener('dblclick', () => view('front'))

    renderer.setAnimationLoop((now) => {
        if (!container.clientWidth) return // the panel is closed
        if (flight) {
            const k = Math.min(1, (now - flight.start) / 350)
            const eased = k * (2 - k)
            controls.target.lerpVectors(flight.fromTarget, flight.target, eased)
            camera.position.lerpVectors(flight.from, flight.to, eased)
            if (k === 1) flight = null
        }
        if (winter.visible && !still) {
            const position = snow.geometry.attributes.position
            for (let i = 0; i < position.count; i++) {
                const y = position.getY(i) - 0.35
                position.setY(i, y < -400 ? 400 : y)
            }
            position.needsUpdate = true
        }
        controls.update()
        renderer.render(scene, camera)
    })

    return {
        show,
        grow,
        view,
        fit,
        zoom,
        setMaterial: (name) => material.setValues(materials[name]),
        setScene: (name) => (winter.visible = name === 'winter'),
        toggleRotation: () => (controls.autoRotate = !controls.autoRotate),
    }
}
