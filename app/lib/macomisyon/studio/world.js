import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const stations = [
  { id: 'spots', x: -3.92, y: 2.78, z: -2.7, focus: [-3.92, 1.7, -2.6] },
  { id: 'reviews', x: 3.4, y: 3.28, z: -1.35, focus: [3.3, 1.98, -1.4] },
  { id: 'accounts', x: 4.12, y: 1.86, z: 1.42, focus: [3.55, 1.23, 1.7] },
  { id: 'camera', x: -2.63, y: 2.76, z: 2.48 },
]
const white = 0xfff1db, wood = 0xa9764f, teak = 0x784e3e
const dark = 0x2c4247, coral = 0xc95b45, yellow = 0xf2bd4b, teal = 0x44877e
const brown = 0x7b6353, bill = 0xe39a52

const photoWidth = 1024, photoHeight = 683
const print = { width: 1.57, height: 1.26 }
const line = { left: -5.05, right: 5.05, y: .53, z: 3.62, slots: 6 }

// The model never holds still. Each pose is one more ruined portrait.
const poses = [
  { x: 0, body: -.35, head: [0, 0], wings: 0 },
  { x: -.1, body: .5, head: [0, 2.3], wings: 0 },
  { x: .1, body: -.2, head: [-.75, 0], wings: 1 },
  { x: 1.55, body: 1.15, head: [.1, .35], wings: .25 },
  { x: 0, body: 2.9, head: [0, .2], wings: 0 },
  { x: -.05, body: -.3, head: [.5, -.5], wings: 0 },
]

// Every batch merges its shapes into a single vertex-coloured draw call.
function createBuilder(shared) {
  const cube = new THREE.BoxGeometry(1, 1, 1)
  const sources = {
    box: cube.toNonIndexed(),
    round: new THREE.CylinderGeometry(.5, .5, 1, 14).toNonIndexed(),
    cone: new THREE.CylinderGeometry(.5, .2, 1, 8).toNonIndexed(),
    ball: new THREE.SphereGeometry(.5, 12, 8).toNonIndexed(),
  }
  cube.dispose()
  const transform = new THREE.Object3D()
  let parts = []
  function add(source, size, position, color, rotation = [0, 0, 0]) {
    transform.position.set(...position)
    transform.scale.set(...size)
    transform.rotation.set(...rotation)
    transform.updateMatrix()
    const geometry = source.clone().applyMatrix4(transform.matrix)
    const tint = new THREE.Color(color)
    const count = geometry.attributes.position.count
    const colors = new THREE.BufferAttribute(new Float32Array(count * 3), 3)
    for (let i = 0; i < count; i++) colors.setXYZ(i, tint.r, tint.g, tint.b)
    geometry.setAttribute('color', colors)
    parts.push(geometry)
  }
  const from = new THREE.Vector3(), to = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
  return {
    box: (...args) => add(sources.box, ...args),
    round: (...args) => add(sources.round, ...args),
    ball: (...args) => add(sources.ball, ...args),
    cone: (...args) => add(sources.cone, ...args),
    // A straight rod between two points: tripod legs, cables, strings.
    rod(a, b, thickness, color) {
      from.set(...a); to.set(...b)
      const length = from.distanceTo(to)
      const turn = new THREE.Quaternion().setFromUnitVectors(up, to.clone().sub(from).normalize())
      const angle = new THREE.Euler().setFromQuaternion(turn)
      add(sources.round, [thickness, length, thickness], from.lerp(to, .5).toArray(), color, [angle.x, angle.y, angle.z])
    },
    finish(name, parent, station = null) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), shared)
      parts.forEach(part => part.dispose())
      parts = []
      mesh.name = name
      mesh.userData.station = station
      mesh.castShadow = mesh.receiveShadow = true
      parent.add(mesh)
      return mesh
    },
    dispose() { Object.values(sources).forEach(source => source.dispose()) },
  }
}

// Brown pelican facing +z, feet at the origin. The head pivots at the neck.
function pelicanBody(b, at = [0, 0, 0]) {
  const [x, y, z] = at
  for (const side of [-1, 1]) {
    b.round([.06, .24, .06], [x + side * .13, y + .13, z], bill)
    b.ball([.2, .06, .27], [x + side * .13, y + .03, z + .07], bill)
  }
  b.ball([.62, .66, .86], [x, y + .54, z - .04], brown, [-.35, 0, 0])
  b.ball([.44, .5, .4], [x, y + .6, z + .2], 0x9c8370)
  b.box([.3, .07, .36], [x, y + .36, z - .48], 0x584739, [.3, 0, 0])
  b.round([.19, .5, .19], [x, y + .96, z + .17], white, [.12, 0, 0])
}
function pelicanHead(b, at = [0, 0, 0]) {
  const [x, y, z] = at
  b.ball([.32, .32, .36], [x, y + .08, z + .03], white)
  b.ball([.2, .12, .26], [x, y + .23, z - .01], yellow)
  b.box([.13, .055, .74], [x, y + .06, z + .53], bill, [.2, 0, 0])
  b.ball([.17, .24, .56], [x, y - .06, z + .4], 0xc97a43, [.2, 0, 0])
  for (const side of [-1, 1]) {
    b.ball([.035, .085, .085], [x + side * .15, y + .12, z + .1], 0xfffdf0)
    b.ball([.03, .05, .05], [x + side * .166, y + .12, z + .115], 0x15191c)
  }
}

function furnish(scene, shared) {
  const b = createBuilder(shared)
  const batches = {}

  // Cut through the timber floor, concrete slab and recessed foot.
  b.box([10.32, .21, 6], [0, -1.085, .1], 0x856456)
  b.box([10.62, .81, 6.24], [0, -.575, .1], 0xd7bfa2)
  b.box([10.7, .16, 6.3], [0, -.09, .1], 0x7c5641)
  for (let i = 0; i < 26; i++) {
    b.box([.385, .07, 6.36], [-5.15 + i * .412, .025, .1], [0xd5a878, 0xc9996b, 0xdcb287][(i * 7) % 3])
  }

  // Back wall: plain boards on the left, garden window on the right.
  b.box([7.95, 3.3, .16], [-1.37, 1.7, -3], 0x93c2b6)
  for (let i = 0; i < 11; i++) b.box([7.95, .025, .04], [-1.37, .3 + i * .28, -2.9], 0x7dafa3)
  b.box([.14, 2.3, 2.2], [-5.28, 1.2, -1.95], 0x7fb0a4)
  b.box([2.75, .7, .16], [3.97, .4, -3], 0x93c2b6)
  b.box([2.9, .1, .34], [3.97, .8, -2.94], white)
  b.box([2.75, .3, .16], [3.97, 3.2, -3], 0x93c2b6)
  for (const x of [2.66, 3.97, 5.28]) b.box([.12, 2.4, .13], [x, 1.95, -2.98], white)
  b.box([2.7, .07, .1], [3.97, 1.95, -2.98], white)
  b.ball([2.35, 1.6, 1.1], [3.8, .83, -3.49], 0x7ca66b)
  for (const [x, angle, color] of [[3.1, .63, teal], [3.37, .1, 0x629556], [3.7, -.63, 0x92b85b], [4.52, .78, 0x467c53], [4.95, .25, 0x89b451]]) {
    b.ball([.46, 1.65, .34], [x, 1.6, -3.35], color, [0, 0, angle])
  }
  // A strip of corrugated roof keeps the front open.
  b.box([11.2, .14, 1.15], [0, 3.52, -2.78], coral, [-.2, 0, 0])
  for (let i = 0; i < 32; i++) b.box([.07, .05, 1.17], [-5.5 + i * .355, 3.61, -2.78], 0xdf7a60, [-.2, 0, 0])
  b.box([11.24, .16, .12], [0, 3.6, -2.2], white)
  for (const x of [-5.28, 5.28]) b.box([.14, 3.5, .14], [x, 1.75, -2.2], white)

  // Stand, roll and seamless sweep of the paper backdrop.
  for (const x of [-2.5, 2.5]) {
    b.round([.08, 3.32, .08], [x, 1.72, -2.12], dark)
    for (const z of [-.3, .3]) b.rod([x, .5, -2.12], [x, .08, -2.12 + z], .05, dark)
  }
  b.round([.26, 5.2, .26], [0, 3.32, -2.15], white, [0, 0, Math.PI / 2])
  b.finish('room', scene)
  // The paper glows a little: it stays white in its own shade and in evening light.
  const sheet = 0xfafafa
  b.box([4.5, 2.5, .025], [0, 2, -2.15], sheet)
  for (let i = 0; i < 12; i++) {
    const angle = (i + .5) * Math.PI / 24
    b.box([4.5, .09, .025], [0, .75 - Math.sin(angle) * .64, -1.48 - Math.cos(angle) * .67], sheet, [-angle, 0, 0])
  }
  b.box([4.5, .025, 1.52], [0, .11, -.72], sheet)
  const paper = b.finish('paper', scene)
  paper.material = shared.clone()
  paper.material.emissive.setHex(0xfffdf8)
  paper.material.emissiveIntensity = .2
  paper.castShadow = false

  // Apple box: the pelican's pedestal.
  b.box([1.05, .32, .8], [0, .28, -.95], wood)
  b.box([.36, .1, .03], [0, .3, -.54], teak)
  b.finish('pedestal', scene)

  // Wall of location ideas. The map of the islands is always there.
  b.box([2.2, 1.66, .08], [-3.92, 1.76, -2.86], teak)
  b.box([2.04, 1.5, .05], [-3.92, 1.76, -2.81], 0xdba96c)
  b.box([1.36, .98, .02], [-3.92, 1.8, -2.775], 0xf5edd3)
  b.ball([.42, .68, .03], [-4.14, 1.76, -2.76], 0x74a883, [0, 0, .14])
  b.ball([.62, .36, .03], [-3.7, 1.96, -2.76], 0x8dbb8c, [0, 0, -.32])
  b.ball([.13, .13, .03], [-3.66, 1.5, -2.76], 0x74a883)
  b.ball([.1, .1, .08], [-4.16, 1.92, -2.73], coral)

  batches.map = b.finish('map', scene, 'spots')
  // Spare rolls in a low rack.
  for (const [i, color] of [teal, white, coral].entries()) {
    const x = -4.85 + .34 * i, h = 1.72 - .24 * i
    b.round([.31, h, .31], [x, .06 + h / 2, -.56], color)
    b.round([.16, .02, .16], [x, .06 + h, -.56], teak)
  }
  b.box([1.18, .52, .55], [-4.51, .32, -.56], wood)
  // Brackets hold the prints clear of the front of the slab.
  for (const x of [line.left, line.right]) {
    b.round([.13, .86, .13], [x, .24, line.z], teak)
    b.box([.5, .08, .08], [x, line.y + .04, line.z], teak)
    b.rod([x, -.05, 3.2], [x, -.05, line.z], .1, teak)
  }
  b.rod([line.left, line.y, line.z], [line.right, line.y, line.z], .035, 0xf9edcf)
  for (let i = 0; i < line.slots; i++) {
    for (const side of [-.5, .5]) b.box([.07, .2, .08], [slotX(i) + side, line.y + .01, line.z + .04], i % 2 ? yellow : coral)
  }
  b.finish('shell', scene)

  // View camera, big enough to read as the thing to press.
  const eye = [-2.63, 1.34, 2.48]
  for (const [x, z] of [[-.62, .45], [.62, .5], [0, -.66]]) b.rod(eye, [eye[0] + x, .06, eye[2] + z], .1, wood)
  b.ball([.26, .2, .26], [eye[0], eye[1] + .02, eye[2]], dark)
  batches.tripod = b.finish('tripod', scene)
  const gear = new THREE.Group()
  gear.position.set(eye[0], eye[1] + .42, eye[2])
  gear.scale.setScalar(1.24)
  gear.rotation.y = Math.PI - .66
  scene.add(gear)
  b.box([1.02, .72, .5], [0, 0, 0], dark)
  b.box([1.05, .2, .52], [0, .3, 0], 0xb9c3bd)
  b.box([.46, .2, .42], [0, .46, 0], dark)
  b.round([.6, .42, .6], [0, -.05, .42], 0x1a292d, [Math.PI / 2, 0, 0])
  b.round([.64, .12, .64], [0, -.05, .6], yellow, [Math.PI / 2, 0, 0])
  b.ball([.46, .46, .12], [0, -.05, .64], 0x8fd0d4)
  b.round([.36, .07, .36], [.36, .43, 0], dark)
  b.round([.3, .15, .3], [.36, .52, 0], 0xff3022)
  b.box([.78, .5, .02], [0, -.06, -.26], 0x9ed3cb)
  batches.camera = b.finish('camera', gear)

  // Lights: a grey softbox and dead bulbs, or the same ones switched on.
  b.rod([3.4, .1, -1.35], [3.4, 2, -1.35], .08, dark)
  for (const [x, z] of [[-.5, .25], [.5, .3], [0, -.5]]) b.rod([3.4, .5, -1.35], [3.4 + x, .08, -1.35 + z], .055, dark)
  batches.stand = b.finish('stand', scene, 'reviews')
  function lamps(name, face, bulb) {
    const box = new THREE.Group()
    box.position.set(3.4, 2.38, -1.35)
    box.rotation.set(0, -.5, 0)
    scene.add(box)
    b.box([1.5, 1.2, .3], [0, 0, -.05], dark)
    b.box([1.36, 1.06, .05], [0, 0, .12], face)
    const lit = b.finish(name, box, 'reviews')
    for (let i = 0; i < 15; i++) {
      const x = -5.1 + i * .729
      const y = 3.36 - .16 * Math.abs(Math.sin(i * Math.PI / 3.5))
      b.round([.07, .1, .07], [x, y + .1, -2.05], dark)
      b.ball([.17, .2, .17], [x, y, -2.05], bulb)
    }
    const string = b.finish(name + '-bulbs', scene, 'reviews')
    return [lit, string]
  }
  batches.lampsOff = lamps('lamps-off', 0x8fa2a0, 0x9fb1a7)
  batches.lampsOn = lamps('lamps-on', 0xfff3c4, 0xffdf74)
  const glow = shared.clone()
  glow.emissive.setHex(0xffd98a)
  glow.emissiveIntensity = .75
  for (const mesh of batches.lampsOn) mesh.material = glow

  // Filled wall: cards, pins and the inevitable red thread.
  const cards = [[-4.72, 2.28, .1], [-4.7, 1.32, -.08], [-3.14, 2.3, -.12], [-3.12, 1.34, .1], [-3.95, 2.36, .02], [-3.9, 1.18, -.04]]
  for (const [i, [x, y, tilt]] of cards.entries()) {
    b.box([.46, .37, .02], [x, y, -2.75], 0xfffaf0, [0, 0, tilt])
    b.box([.38, .25, .02], [x, y + .03, -2.74], [0x4b98a5, 0xe8996a, 0x5f9b66, 0xd9b45b, 0x7e6da5, 0xd06a63][i], [0, 0, tilt])
    b.ball([.09, .09, .08], [x, y + .17, -2.72], coral)
  }
  for (const [a, c] of [[0, 4], [4, 2], [2, 3], [3, 5], [5, 1]]) {
    b.rod([cards[a][0], cards[a][1] + .17, -2.71], [cards[c][0], cards[c][1] + .17, -2.71], .022, 0xd6402f)
  }
  for (const [x, y] of [[-4.3, 1.62], [-3.8, 1.95], [-3.5, 1.88]]) b.ball([.1, .1, .08], [x, y, -2.72], coral)
  batches.wall = b.finish('wall', scene, 'spots')

  // The crew's chairs wait empty until enough people have joined.
  function chair() {
    for (const side of [-1, 1]) {
      const x = side * .36
      b.rod([x, .08, -.34], [x, .56, .26], .06, teak)
      b.rod([x, .08, .26], [x, .56, -.34], .06, teak)
      b.rod([x, .54, -.34], [x, 1.21, -.54], .06, teak)
      b.box([.07, .05, .72], [x, .8, -.07], teak)
    }
    b.box([.74, .05, .62], [0, .56, -.04], teal)
    b.box([.74, .29, .05], [0, 1.06, -.5], teal, [-.29, 0, 0])
  }
  batches.chairs = []
  batches.crew = []
  for (const [x, z, director] of [[2.85, 2.26, true], [4.46, 1.81, false]]) {
    const seat = new THREE.Group()
    seat.position.set(x, 0, z)
    seat.rotation.y = Math.atan2(-x, -.95 - z)
    scene.add(seat)
    chair()
    batches.chairs.push(b.finish('chair', seat, 'accounts'))
    pelicanBody(b, [0, .52, .03])
    pelicanHead(b, [0, 1.72, .25])
    for (const side of [-1, 1]) b.ball([.16, .5, .68], [side * .29, 1, -.02], 0x654f42, [-.3, 0, 0])
    if (director) {
      b.ball([.4, .22, .42], [0, 1.95, .25], coral)
      b.box([.34, .04, .27], [0, 1.92, .48], coral)
      b.box([.62, .39, .06], [.38, 1.08, .53], dark, [0, -.6, 0])
      b.box([.62, .1, .07], [.38, 1.34, .53], white, [0, -.6, .2])
      for (const i of [-1, 0, 1]) b.box([.08, .11, .08], [.38 + .15 * i, 1.34 + .036 * i, .53 + .103 * i], dark, [0, -.6, -.25])
    } else {
      b.ball([.43, .12, .14], [0, 2, .26], dark)
      for (const side of [-1, 1]) {
        b.rod([side * .16, 2, .26], [side * .19, 1.82, .26], .06, dark)
        b.round([.2, .1, .2], [side * .19, 1.82, .26], yellow, [0, 0, Math.PI / 2])
      }
    }
    batches.crew.push(b.finish('crew', seat, 'accounts'))
  }
  b.rod([4.6, .86, 2.16], [.84, 2.88, -.55], .055, dark)
  b.round([.24, .5, .24], [.84, 2.69, -.55], 0x6d7f7c)
  batches.crew.push(b.finish('boom', scene, 'accounts'))

  // The star. Head and wings move separately.
  const model = new THREE.Group()
  model.position.set(0, .44, -.95)
  model.scale.setScalar(1.28)
  scene.add(model)
  pelicanBody(b)
  b.finish('pelican', model)
  const head = new THREE.Group()
  head.position.set(0, 1.2, .22)
  model.add(head)
  pelicanHead(b)
  b.finish('pelican-head', head)
  const wings = [-1, 1].map(side => {
    const wing = new THREE.Group()
    wing.position.set(side * .27, .7, -.02)
    model.add(wing)
    b.ball([.12, .5, .72], [side * .05, -.16, -.1], 0x654f42, [-.3, 0, 0])
    b.ball([.1, .22, .4], [side * .06, -.32, -.32], 0x4b3b32, [-.3, 0, 0])
    b.finish('wing', wing)
    return { wing, side }
  })
  b.dispose()
  return { batches, gear, model, head, wings, glow }
}

function slotX(index) {
  return line.left + (line.right - line.left) * (index + .5) / line.slots
}

export function createStudioWorld(canvas, { reducedMotion, onMarkers, onSelect, onPrint, onShoot, onAvailability }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  // Only geometry changes require a fresh shadow map.
  renderer.shadowMap.autoUpdate = false
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-8, 8, 6, -6, .1, 100)
  const home = new THREE.Vector3(0, 1.36, .2)
  const offset = new THREE.Vector3(2.7, 12.4, 19)
  camera.position.copy(home).add(offset)
  const controls = new OrbitControls(camera, canvas)
  controls.target.copy(home)
  controls.enableRotate = false
  controls.enableDamping = false
  controls.minZoom = .85
  controls.maxZoom = 2.7
  controls.mouseButtons.LEFT = THREE.MOUSE.PAN
  controls.touches.ONE = THREE.TOUCH.PAN
  controls.touches.TWO = THREE.TOUCH.DOLLY_PAN
  controls.update()
  const sky = new THREE.HemisphereLight(0xf1fbff, 0xa9a08a, 2)
  scene.add(sky)
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.1)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, far: 45 })
  sun.shadow.normalBias = .025
  scene.add(sun)
  const flash = new THREE.PointLight(0xffffff, 0, 14, 1)
  flash.position.set(-1.7, 2.6, .5)
  scene.add(flash)
  const shared = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 })
  const { batches, gear, model, head, wings, glow } = furnish(scene, shared)
  const targets = [batches.stand, ...batches.lampsOff, ...batches.lampsOn, batches.map, batches.wall, ...batches.chairs, ...batches.crew]

  const textures = new Map()
  let preloaded = null
  const frameGeometry = new THREE.BoxGeometry(print.width, print.height, .025)
  const photoGeometry = new THREE.PlaneGeometry(print.width - .12, (print.width - .12) / 1.5)
  const frameMaterial = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: .8 })
  function makePrint(index) {
    const group = new THREE.Group()
    const frame = new THREE.Mesh(frameGeometry, frameMaterial)
    const image = new THREE.Mesh(photoGeometry, new THREE.MeshBasicMaterial({ transparent: true }))
    frame.position.y = -print.height / 2
    image.position.set(0, -.06 - (print.width - .12) / 3, .02)
    frame.castShadow = true
    frame.userData.print = image.userData.print = index
    group.position.set(slotX(index), line.y, line.z)
    group.rotation.x = -.42
    group.add(frame, image)
    group.visible = false
    scene.add(group)
    return { group, image, frame, photo: null, develop: false, fade: null }
  }
  const prints = Array.from({ length: line.slots }, (_, index) => makePrint(index))
  const outgoing = makePrint(0)

  function paint(item, texture) {
    const material = item.image.material
    if (!!material.map !== !!texture) material.needsUpdate = true
    material.map = texture
    item.fade = texture && item.develop && !reducedMotion() ? performance.now() : null
    material.opacity = item.fade === null ? 1 : 0
    material.color.setHex(texture ? 0xffffff : 0xe4dcc4)
  }
  function release(entry) {
    entry.image.onload = entry.image.onerror = null
    entry.texture?.dispose()
  }
  function prune() {
    for (const [url, entry] of textures) {
      if (url === preloaded || url === outgoing.photo || prints.some(item => item.photo === url)) continue
      release(entry)
      textures.delete(url)
    }
  }
  function load(url) {
    if (!url || textures.has(url)) return
    const image = new Image()
    const entry = { image, texture: null }
    textures.set(url, entry)
    image.decoding = 'async'
    image.onload = () => {
      if (disposed || textures.get(url) !== entry) return
      const surface = document.createElement('canvas')
      surface.width = photoWidth; surface.height = photoHeight
      const scale = Math.max(photoWidth / image.naturalWidth, photoHeight / image.naturalHeight)
      const w = image.naturalWidth * scale, h = image.naturalHeight * scale
      surface.getContext('2d')?.drawImage(image, (photoWidth - w) / 2, (photoHeight - h) * .45, w, h)
      const texture = new THREE.CanvasTexture(surface)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
      entry.texture = texture
      for (const item of prints) if (item.photo === url) paint(item, texture)
      invalidate()
    }
    image.onerror = () => { if (textures.get(url) === entry) textures.delete(url) }
    image.src = url
  }
  function hang(item, url, motion) {
    item.photo = url
    item.group.visible = !!url
    const texture = textures.get(url)?.texture
    item.develop = motion && !texture
    paint(item, texture || null)
    load(url)
  }

  const pick = new THREE.Raycaster()
  const projection = new THREE.Vector3()
  let width = 1, height = 1, frame = 0, paused = false, lost = false, disposed = false, visible = true
  let contact = null, selected = null, lastLabels = '', previousView = null
  let current = 0, pose = 0, complete = new Set(), dropping = null
  let shot = null
  function animating() {
    return shot !== null || prints.some(item => item.fade !== null)
  }

  function strike({ x, body, head: [tilt, turn], wings: spread }) {
    model.position.x = x
    model.position.y = x > 1 ? .09 : .44
    model.rotation.y = body
    head.rotation.set(tilt, turn, 0, 'YXZ')
    for (const { wing, side } of wings) wing.rotation.set(0, 0, side * spread * 1.9)
  }

  // Lights, drop and sway of one shot. Nothing keeps running afterwards.
  function animate(now) {
    for (const item of prints) {
      if (item.fade === null) continue
      const progress = Math.min(1, Math.max(0, now - item.fade) / 360)
      item.image.material.opacity = progress
      if (progress === 1) item.fade = null
    }
    if (shot === null) return
    renderer.shadowMap.needsUpdate = true
    const elapsed = Math.max(0, now - shot) / 1000
    if (outgoing.photo) {
      const slide = Math.min(1, elapsed / .3)
      outgoing.group.position.y = line.y - slide ** 2 * 1.65
      outgoing.group.rotation.z = .16 * slide
      if (slide === 1) {
        hang(outgoing, null, false)
        prune()
      }
    }
    flash.intensity = elapsed < .5 ? 46 * Math.max(0, 1 - elapsed / .5) ** 2 : 0
    gear.rotation.x = elapsed < .3 ? -.12 * Math.sin(elapsed / .3 * Math.PI) : 0
    const hop = Math.max(0, Math.sin(Math.min(1, elapsed / .32) * Math.PI)) * .22
    strike(poses[pose])
    model.position.y += hop
    const decay = Math.exp(-elapsed * 2.4)
    prints.forEach(({ group }, index) => {
      group.rotation.x = -.42 + decay * .3 * Math.sin(elapsed * 9 + index)
      const drop = index === dropping ? Math.max(0, 1 - elapsed / .35) : 0
      group.position.y = line.y + drop * drop * 1.6
    })
    if (elapsed > 1.8) {
      renderer.shadowMap.needsUpdate = true
      shot = null
      dropping = null
      for (const { group } of prints) { group.rotation.x = -.42; group.position.y = line.y }
    }
  }

  function project(x, y, z) {
    projection.set(x, y, z).project(camera)
    return { x: Math.round((projection.x + 1) * width / 2), y: Math.round((1 - projection.y) * height / 2) }
  }
  function render(now) {
    frame = 0
    if (disposed || lost || !visible || document.hidden) return
    animate(now)
    camera.updateMatrixWorld()
    renderer.render(scene, camera)
    const labels = stations.map(({ id, x, y, z }) => {
      const point = project(x, y, z)
      const shown = point.x > 0 && point.x < width && point.y > 0 && point.y < height
      // Keep the tag inside the screen and leave its arrow on the object.
      const inset = id === 'camera' ? 74 : 62
      const shift = id === 'camera' && width < 700 ? -24 : 0
      const centre = THREE.MathUtils.clamp(point.x + shift, inset, width - inset)
      return { id, x: centre, y: Math.max(48, point.y), arrow: THREE.MathUtils.clamp(point.x - centre, -36, 36), visible: shown }
    })
    const [spots, reviews, accounts, shutter] = labels
    for (const [upper, lower] of [[spots, shutter], [reviews, accounts]]) {
      if (upper.visible && lower.visible) upper.y = Math.max(46, Math.min(upper.y, lower.y - 49))
    }
    const signature = JSON.stringify(labels)
    if (signature !== lastLabels) { lastLabels = signature; onMarkers(labels) }
    if (animating()) invalidate()
  }
  function invalidate() {
    if (!frame && !lost && !disposed && visible && !document.hidden) frame = requestAnimationFrame(render)
  }
  function resize() {
    width = Math.max(1, canvas.clientWidth)
    height = Math.max(1, canvas.clientHeight)
    const aspect = width / height
    const span = width < 700 ? Math.max(12.45, aspect * 10) : Math.max(13, aspect * 9.35)
    Object.assign(camera, { left: -span / 2, right: span / 2, top: span / (2 * aspect), bottom: -span / (2 * aspect) })
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
    invalidate()
  }
  function changed() {
    const old = controls.target.clone()
    controls.target.x = THREE.MathUtils.clamp(old.x, -4.5, 4.5)
    controls.target.y = THREE.MathUtils.clamp(old.y, -1.2, 2.5)
    controls.target.z = THREE.MathUtils.clamp(old.z, -3, 3.8)
    camera.position.add(controls.target.clone().sub(old))
    invalidate()
  }
  function down(event) {
    contact = event.isPrimary && event.button === 0 ? [event.clientX, event.clientY] : null
  }
  function cancel() { contact = null }
  function moved(event) {
    return !contact || Math.hypot(event.clientX - contact[0], event.clientY - contact[1]) > 7
  }
  let hover = null, hoverFrame = 0
  function leave() {
    hover = null
    cancelAnimationFrame(hoverFrame)
    hoverFrame = 0
    canvas.style.cursor = ''
  }
  function move(event) {
    if (moved(event)) cancel()
    if (event.pointerType !== 'mouse' || paused) return
    hover = event
    if (!hoverFrame) hoverFrame = requestAnimationFrame(() => {
      hoverFrame = 0
      canvas.style.cursor = target(hover) !== undefined ? 'pointer' : ''
    })
  }
  function target(event) {
    const rect = canvas.getBoundingClientRect()
    const x = event.clientX - rect.left, y = event.clientY - rect.top
    pick.setFromCamera(new THREE.Vector2(x / rect.width * 2 - 1, 1 - y / rect.height * 2), camera)
    const hangers = prints.filter(item => item.group.visible).flatMap(item => [item.frame, item.image])
    const solid = [batches.camera, batches.tripod, ...hangers, ...targets.filter(mesh => mesh.visible)]
    const hit = pick.intersectObjects(solid, false)[0]?.object
    if (hit?.userData.print !== undefined) return hit.userData.print
    // The camera gets a finger-size target, also when the tripod is missed.
    const eye = project(gear.position.x, gear.position.y, gear.position.z)
    if (hit === batches.camera || hit === batches.tripod || Math.hypot(x - eye.x, y - eye.y) < 32) return 'camera'
    return hit?.userData.station
  }
  function up(event) {
    if (paused || !event.isPrimary || moved(event)) { cancel(); return }
    cancel()
    const hit = target(event)
    if (hit === 'camera') onShoot()
    else if (typeof hit === 'number') onPrint(hit)
    else if (hit) onSelect(hit)
  }
  function contextLost(event) {
    event.preventDefault()
    lost = true
    cancelAnimationFrame(frame)
    frame = 0
    onAvailability(false)
  }
  function restored() { lost = false; renderer.shadowMap.needsUpdate = true; onAvailability(true); invalidate() }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  const intersection = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? true; invalidate() })
  intersection.observe(canvas)
  controls.addEventListener('change', changed)
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('pointercancel', cancel)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('webglcontextlost', contextLost)
  canvas.addEventListener('webglcontextrestored', restored)
  document.addEventListener('visibilitychange', invalidate)
  strike(poses[pose])
  resize()

  return {
    setState(ids, id) {
      complete = new Set(ids)
      selected = id
      batches.wall.visible = complete.has('spots')
      const lit = complete.has('reviews')
      for (const mesh of batches.lampsOn) mesh.visible = lit
      for (const mesh of batches.lampsOff) mesh.visible = !lit
      for (const mesh of batches.crew) mesh.visible = complete.has('accounts')
      // Late golden light once the lamps are on.
      sky.color.setHex(lit ? 0xfff2dd : 0xf1fbff)
      sky.intensity = lit ? 1.95 : 2
      sun.color.setHex(lit ? 0xffd09a : 0xfff0d8)
      sun.intensity = lit ? 2.45 : 2.1
      renderer.shadowMap.needsUpdate = true
      sun.position.set(...(lit ? [-10, 9, 8] : [-6, 15, 9]))
      invalidate()
    },
    preload(photo) {
      preloaded = photo
      prune()
      load(photo)
    },
    shoot({ slot, photo }, motion = !reducedMotion()) {
      if (photo === preloaded) preloaded = null
      const previous = prints[slot].photo
      hang(outgoing, motion ? previous : null, false)
      outgoing.group.position.set(slotX(slot), line.y, line.z)
      hang(prints[slot], photo, motion)
      prune()
      current = dropping = slot
      pose = (pose + 1) % poses.length
      shot = performance.now()
      animate(shot + (motion ? 0 : 2000))
      invalidate()
    },
    show(photos) {
      hang(outgoing, null, false)
      prints.forEach((item, index) => hang(item, photos[index] || null, false))
      prune()
      if (shot !== null) animate(shot + 2000)
      renderer.shadowMap.needsUpdate = true
      invalidate()
    },
    focusStation(id, panel) {
      const station = stations.find(item => item.id === id)
      if (station?.focus && panel) {
        if (!previousView) previousView = { zoom: camera.zoom, target: controls.target.clone() }
        // Frame the object in the part of the scene that the panel leaves free.
        const bounds = canvas.getBoundingClientRect()
        const bottomSheet = panel.width > bounds.width * .72
        const freeWidth = bottomSheet ? width : Math.max(40, panel.left - bounds.left)
        const freeHeight = bottomSheet ? Math.max(40, panel.top - bounds.top) : height
        const scale = Math.min(freeWidth / 4.6, freeHeight / 3.4)
        camera.zoom = THREE.MathUtils.clamp(scale * (camera.right - camera.left) / width, .78, 2.7)
        controls.target.set(...station.focus)
        camera.position.copy(controls.target).add(offset)
        camera.setViewOffset(width, height, (width - freeWidth) / 2, (height - freeHeight) / 2, width, height)
        controls.enabled = false
      } else if (previousView) {
        controls.enabled = true
        camera.clearViewOffset()
        camera.zoom = previousView.zoom
        controls.target.copy(previousView.target)
        camera.position.copy(previousView.target).add(offset)
        previousView = null
      } else return
      camera.updateProjectionMatrix()
      controls.update()
      invalidate()
    },
    setPaused(value) { paused = value; if (paused) leave() },
    zoomBy(factor) {
      if (!Number.isFinite(factor) || factor <= 0) return
      camera.zoom = THREE.MathUtils.clamp(camera.zoom * factor, controls.minZoom, controls.maxZoom)
      camera.updateProjectionMatrix()
      invalidate()
    },
    resetView() {
      camera.zoom = 1
      camera.position.copy(home).add(offset)
      controls.target.copy(home)
      camera.updateProjectionMatrix()
      controls.update()
      invalidate()
    },
    getDebug() {
      return {
        completed: [...complete], selected, paused, current, pose, animating: animating(), zoom: camera.zoom,
        prints: prints.filter(item => item.group.visible).length, loaded: [...textures.values()].filter(entry => entry.texture).length,
        textures: renderer.info.memory.textures,
        drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
        camera: project(gear.position.x, gear.position.y, gear.position.z), frameScheduled: !!frame,
      }
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      intersection.disconnect()
      document.removeEventListener('visibilitychange', invalidate)
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerleave', leave)
      leave()
      canvas.removeEventListener('pointercancel', cancel)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('webglcontextlost', contextLost)
      canvas.removeEventListener('webglcontextrestored', restored)
      controls.removeEventListener('change', changed)
      controls.dispose()
      const geometries = new Set(), materials = new Set([shared, glow])
      scene.traverse(object => {
        if (!object.isMesh) return
        geometries.add(object.geometry)
        materials.add(object.material)
      })
      for (const entry of textures.values()) release(entry)
      textures.clear()
      for (const resource of [...geometries, ...materials]) resource.dispose()
      sun.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      scene.clear()
    },
  }
}
