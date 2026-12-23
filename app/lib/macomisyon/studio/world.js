import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const stations = [
  { id: 'spots', x: -3.92, y: 2.78, z: -2.7, focus: [-3.92, 1.7, -2.6] },
  { id: 'reviews', x: 3.4, y: 2.95, z: -1.35, focus: [3.3, 1.7, -1.4] },
  { id: 'accounts', x: 3.85, y: 1.5, z: 1.15, focus: [3.6, .8, 1] },
  { id: 'visits', x: -2.6, y: -.75, z: 5.6, focus: [-1.6, -.6, 5.5] },
]
const white = 0xfff1db, wood = 0xa9764f, teak = 0x784e3e
const dark = 0x2c4247, coral = 0xc95b45, yellow = 0xf2bd4b, teal = 0x44877e
const brown = 0x7b6353, bill = 0xe39a52

// Paper backdrop. Photos are cropped to its 3:2 ratio.
const paper = { width: 4.5, height: 3, x: 0, y: 1.72, z: -2.16 }
const photoWidth = 1024, photoHeight = 683
const print = { width: 1.5, height: 1.2 }
const line = { left: -5.05, right: 5.05, y: 1.02, z: 3.72, slots: 6 }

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

  // The sea is cut like a slice of cake, with the sand visible underneath.
  b.box([12.6, .34, 11.4], [0, -2.05, .7], 0xd9bd8b)
  b.box([12.6, .62, 11.4], [0, -1.57, .7], 0x3c9a9f)
  b.box([12.6, .1, 11.4], [0, -1.21, .7], 0x5cbdb6)
  for (const [x, z, w] of [[-4.6, 5.3, 1.5], [-1.4, 5.9, 2.1], [2.5, 5.1, 1.6], [4.9, 5.8, 1.1], [-5.7, 1.5, .7], [5.75, 2.7, .7], [5.7, -2.5, .8], [.6, 4.7, .9], [-3.1, 4.5, .8]]) {
    b.box([w, .02, .07], [x, -1.15, z], 0xc4ebde)
    b.box([w * .5, .02, .06], [x + w * .32, -1.15, z + .17], 0x9bdccf)
  }
  for (const x of [-4.8, -2.4, 0, 2.4, 4.8]) for (const z of [-2.5, .4, 3]) {
    b.round([.24, 1.5, .24], [x, -.72, z], teak)
    b.round([.42, .03, .42], [x, -1.15, z], 0xc4ebde)
  }

  // Deck boards run towards the sea.
  b.box([10.7, .16, 6.3], [0, -.09, .1], 0x7c5641)
  for (let i = 0; i < 26; i++) {
    b.box([.385, .07, 6.36], [-5.15 + i * .412, .025, .1], [0xd5a878, 0xc9996b, 0xdcb287][(i * 7) % 3])
  }

  // Back wall: plain boards on the left, open glazing onto the sea on the right.
  b.box([7.95, 3.3, .16], [-1.37, 1.7, -3], 0x93c2b6)
  for (let i = 0; i < 11; i++) b.box([7.95, .025, .04], [-1.37, .3 + i * .28, -2.9], 0x7dafa3)
  b.box([.14, 2.3, 2.2], [-5.28, 1.2, -1.95], 0x7fb0a4)
  b.box([2.75, .7, .16], [3.97, .4, -3], 0x93c2b6)
  b.box([2.9, .1, .34], [3.97, .8, -2.94], white)
  b.box([2.75, .3, .16], [3.97, 3.2, -3], 0x93c2b6)
  for (const x of [2.66, 3.97, 5.28]) b.box([.12, 2.4, .13], [x, 1.95, -2.98], white)
  b.box([2.7, .07, .1], [3.97, 1.95, -2.98], white)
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
  b.box([4.62, 3.1, .03], [0, 1.68, -2.2], white)
  for (let i = 0; i < 5; i++) {
    const angle = (i + .5) * Math.PI / 10
    b.box([4.5, .13, .025], [0, .5 - Math.sin(angle) * .42 + .02, -1.72 - Math.cos(angle) * .42], white, [-angle, 0, 0])
  }
  b.box([4.5, .025, 1.5], [0, .085, -.98], white)

  // Apple box: the pelican's pedestal.
  b.box([1.05, .34, .8], [0, .27, -.95], wood)
  b.box([.36, .1, .03], [0, .3, -.54], teak)

  // Wall of location ideas. The map of the islands is always there.
  b.box([2.2, 1.66, .08], [-3.92, 1.76, -2.86], teak)
  b.box([2.04, 1.5, .05], [-3.92, 1.76, -2.81], 0xdba96c)
  b.box([1.36, .98, .02], [-3.92, 1.8, -2.775], 0xf5edd3)
  b.ball([.42, .68, .03], [-4.14, 1.76, -2.76], 0x74a883, [0, 0, .14])
  b.ball([.62, .36, .03], [-3.7, 1.96, -2.76], 0x8dbb8c, [0, 0, -.32])
  b.ball([.13, .13, .03], [-3.66, 1.5, -2.76], 0x74a883)
  b.ball([.1, .1, .08], [-4.16, 1.92, -2.73], coral)

  // Posts and string of the drying line, just past the edge of the deck.
  for (const x of [line.left, line.right]) {
    b.round([.13, 2.5, .13], [x, 0, line.z], teak)
    b.box([.5, .08, .08], [x, line.y + .04, line.z], teak)
    b.rod([x, -.05, 3.2], [x, -.05, line.z], .1, teak)
  }
  b.rod([line.left, line.y, line.z], [line.right, line.y, line.z], .035, 0xf9edcf)
  for (let i = 0; i < line.slots; i++) {
    for (const side of [-.5, .5]) b.box([.07, .2, .08], [slotX(i) + side, line.y + .01, line.z + .04], i % 2 ? yellow : coral)
  }
  batches.shell = b.finish('shell', scene)

  // View camera, big enough to read as the thing to press.
  const eye = [-2.05, 1.52, 1.15]
  for (const [x, z] of [[-.62, .45], [.62, .5], [0, -.66]]) b.rod(eye, [eye[0] + x, .06, eye[2] + z], .1, wood)
  b.ball([.26, .2, .26], [eye[0], eye[1] + .02, eye[2]], dark)
  b.finish('tripod', scene)
  batches.tripod = scene.children.at(-1)
  const gear = new THREE.Group()
  gear.position.set(eye[0], eye[1] + .42, eye[2])
  gear.rotation.y = Math.PI - .72
  scene.add(gear)
  b.box([1.02, .72, .5], [0, 0, 0], dark)
  b.box([1.05, .2, .52], [0, .3, 0], 0xb9c3bd)
  b.box([.46, .2, .42], [0, .46, 0], dark)
  b.round([.6, .42, .6], [0, -.05, .42], 0x1a292d, [Math.PI / 2, 0, 0])
  b.round([.64, .12, .64], [0, -.05, .6], yellow, [Math.PI / 2, 0, 0])
  b.ball([.46, .46, .12], [0, -.05, .64], 0x8fd0d4)
  b.round([.2, .1, .2], [.34, .44, 0], coral)
  b.box([.78, .5, .02], [0, -.06, -.26], 0x9ed3cb)
  batches.camera = b.finish('camera', gear)

  // Lights: a grey softbox and dead bulbs, or the same ones switched on.
  b.rod([3.4, .1, -1.35], [3.4, 2, -1.35], .08, dark)
  for (const [x, z] of [[-.5, .25], [.5, .3], [0, -.5]]) b.rod([3.4, .5, -1.35], [3.4 + x, .08, -1.35 + z], .055, dark)
  batches.stand = b.finish('stand', scene, 'reviews')
  function lamps(name, face, bulb) {
    const box = new THREE.Group()
    box.position.set(3.4, 2.05, -1.35)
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
  function chair(x, z) {
    for (const side of [-1, 1]) {
      b.rod([x + side * .3, .08, z - .22], [x + side * .3, .56, z + .24], .06, teak)
      b.rod([x + side * .3, .08, z + .24], [x + side * .3, .56, z - .22], .06, teak)
      b.rod([x + side * .3, .54, z - .24], [x + side * .3, 1.16, z - .3], .06, teak)
      b.box([.07, .05, .58], [x + side * .33, .8, z], teak)
    }
    b.box([.6, .05, .5], [x, .56, z], teal)
    b.box([.62, .3, .05], [x, 1.02, z - .3], teal)
  }
  chair(3.05, .95)
  chair(4.35, .8)
  batches.chairs = b.finish('chairs', scene, 'accounts')
  // Seated director with a cap, and a boom operator who takes the job seriously.
  pelicanBody(b, [3.05, .52, .98])
  pelicanHead(b, [3.05, 1.72, 1.2])
  b.ball([.38, .2, .4], [3.05, 1.94, 1.2], coral)
  b.box([.32, .04, .24], [3.05, 1.92, 1.42], coral)
  pelicanBody(b, [4.35, .52, .83])
  pelicanHead(b, [4.35, 1.72, 1.05])
  b.round([.42, .06, .06], [4.35, 2.0, 1.05], dark, [0, 0, 0])
  for (const side of [-1, 1]) b.round([.17, .1, .17], [4.35 + side * .19, 1.82, 1.02], yellow, [0, 0, Math.PI / 2])
  b.rod([4.62, .9, 1.15], [1.7, 2.72, .3], .05, dark)
  b.round([.24, .5, .24], [1.7, 2.6, .3], 0x6d7f7c)
  // Clapperboard
  b.box([.56, .36, .05], [2.62, 1.08, 1.42], 0x22312f, [0, .25, .12])
  b.box([.56, .1, .06], [2.6, 1.32, 1.42], white, [0, .25, .3])
  batches.crew = b.finish('crew', scene, 'accounts')

  // Mooring buoy, then two dinghies of onlookers.
  b.ball([.42, .42, .42], [-2.6, -1.08, 5.6], coral)
  b.round([.43, .1, .43], [-2.6, -1.06, 5.6], white)
  b.round([.07, .34, .07], [-2.6, -.78, 5.6], dark)
  batches.buoy = b.finish('buoy', scene, 'visits')
  function dinghy(x, z, color, passengers) {
    b.box([1.9, .1, .74], [x, -1.08, z], 0x8a5d45)
    for (const side of [-1, 1]) b.box([1.9, .34, .09], [x, -.92, z + side * .38], color)
    b.box([.09, .34, .8], [x - .95, -.92, z], color)
    for (const side of [-1, 1]) b.box([.62, .34, .09], [x + 1.18, -.92, z + side * .2], color, [0, side * .66, 0])
    b.box([1.92, .05, .11], [x, -.74, z + .38], white)
    b.box([1.92, .05, .11], [x, -.74, z - .38], white)
    b.box([2.7, .02, .06], [x + .1, -1.14, z + .62], 0xe2fbf0)
    for (const [i, dx] of passengers.entries()) {
      b.ball([.42, .56, .44], [x + dx, -.66, z], i % 2 ? 0x8a7260 : brown)
      b.round([.13, .34, .13], [x + dx, -.32, z - .04], white)
      b.ball([.25, .24, .26], [x + dx, -.1, z - .06], white)
      b.box([.08, .05, .36], [x + dx + .04, -.12, z - .32], bill, [-.2, -.2, 0])
    }
  }
  dinghy(-3.3, 5.75, 0x2f7fa0, [-.45, .3])
  dinghy(-.1, 5.35, yellow, [-.5, .1, .62])
  batches.boats = b.finish('boats', scene, 'visits')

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

export function createStudioWorld(canvas, { photos, reducedMotion, onMarkers, onSelect, onPrint, onShoot, onAvailability }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  // Shadows follow the poses, not every frame of a shot or a pan.
  renderer.shadowMap.autoUpdate = false
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-8, 8, 6, -6, .1, 100)
  const home = new THREE.Vector3(0, .5, .4)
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
  const targets = [batches.stand, ...batches.lampsOff, ...batches.lampsOn, batches.wall, batches.chairs, batches.crew, batches.buoy, batches.boats]

  // One texture per spot, shared by the backdrop and its print.
  const blank = document.createElement('canvas')
  blank.width = blank.height = 4
  const ink = blank.getContext('2d')
  if (ink) { ink.fillStyle = '#e4dcc4'; ink.fillRect(0, 0, 4, 4) }
  const blankTexture = new THREE.CanvasTexture(blank)
  blankTexture.colorSpace = THREE.SRGBColorSpace
  const textures = photos.map(() => null)
  const loading = new Set()
  // Part of the light comes from the photo itself, so that evening tones keep its colours.
  const paperMaterial = () => new THREE.MeshStandardMaterial({ map: blankTexture, emissiveMap: blankTexture, emissive: 0xffffff, emissiveIntensity: .38, roughness: 1 })
  const backdropMaterial = paperMaterial()
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(paper.width, paper.height), backdropMaterial)
  backdrop.position.set(paper.x, paper.y, paper.z)
  backdrop.receiveShadow = true
  scene.add(backdrop)
  const frameGeometry = new THREE.BoxGeometry(print.width, print.height, .025)
  const photoGeometry = new THREE.PlaneGeometry(print.width - .12, (print.width - .12) / 1.5)
  const frameMaterial = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: .8 })
  const prints = photos.slice(0, line.slots).map((_, index) => {
    const group = new THREE.Group()
    const frame = new THREE.Mesh(frameGeometry, frameMaterial)
    const image = new THREE.Mesh(photoGeometry, paperMaterial())
    frame.position.y = -print.height / 2
    image.position.set(0, -.06 - (print.width - .12) / 3, .02)
    frame.castShadow = true
    frame.userData.print = image.userData.print = index
    group.position.set(slotX(index), line.y, line.z)
    group.add(frame, image)
    group.visible = false
    scene.add(group)
    return { group, image, frame }
  })

  function load(index) {
    if (index >= photos.length || textures[index] || loading.has(index)) return
    loading.add(index)
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => {
      loading.delete(index)
      if (disposed) return
      const surface = document.createElement('canvas')
      surface.width = photoWidth; surface.height = photoHeight
      const scale = Math.max(photoWidth / image.naturalWidth, photoHeight / image.naturalHeight)
      const w = image.naturalWidth * scale, h = image.naturalHeight * scale
      // Tall photos keep their upper half: horizons and faces rarely sit at the bottom.
      surface.getContext('2d')?.drawImage(image, (photoWidth - w) / 2, (photoHeight - h) * .45, w, h)
      const texture = new THREE.CanvasTexture(surface)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
      textures[index] = texture
      showPhotos()
    }
    // A missing photo leaves plain paper. Its name and link remain available.
    image.onerror = () => { loading.delete(index) }
    image.src = photos[index]
  }
  function showPhotos() {
    const paint = (material, index) => { material.map = material.emissiveMap = textures[index] || blankTexture }
    paint(backdropMaterial, current)
    prints.forEach(({ image }, index) => paint(image.material, index))
    invalidate()
  }

  const pick = new THREE.Raycaster()
  const projection = new THREE.Vector3()
  let width = 1, height = 1, frame = 0, paused = false, lost = false, disposed = false, visible = true
  let contact = null, selected = null, lastLabels = '', previousView = null
  let current = 0, pose = 0, complete = new Set(), dropping = null
  let shot = null
  const hung = new Set()

  function strike({ x, body, head: [tilt, turn], wings: spread }) {
    model.position.x = x
    model.position.y = x > 1 ? .09 : .44
    model.rotation.y = body
    head.rotation.set(tilt, turn, 0, 'YXZ')
    for (const { wing, side } of wings) wing.rotation.set(0, 0, side * spread * 1.9)
  }

  // Lights, drop and sway of one shot. Nothing keeps running afterwards.
  function animate(now) {
    if (!shot) return
    const elapsed = (now - shot) / 1000
    flash.intensity = elapsed < .5 ? 46 * Math.max(0, 1 - elapsed / .5) ** 2 : 0
    gear.rotation.x = elapsed < .3 ? -.12 * Math.sin(elapsed / .3 * Math.PI) : 0
    const hop = Math.max(0, Math.sin(Math.min(1, elapsed / .32) * Math.PI)) * .22
    strike(poses[pose])
    model.position.y += hop
    const decay = Math.exp(-elapsed * 2.4)
    prints.forEach(({ group }, index) => {
      group.rotation.x = decay * .3 * Math.sin(elapsed * 9 + index)
      const drop = index === dropping ? Math.max(0, 1 - elapsed / .35) : 0
      group.position.y = line.y + drop * drop * 1.6
    })
    if (elapsed > 1.8) {
      renderer.shadowMap.needsUpdate = true
      shot = null
      dropping = null
      for (const { group } of prints) { group.rotation.x = 0; group.position.y = line.y }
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
      const centre = THREE.MathUtils.clamp(point.x, 62, width - 62)
      return { id, x: centre, y: Math.max(48, point.y), arrow: THREE.MathUtils.clamp(point.x - centre, -36, 36), visible: shown }
    })
    const signature = JSON.stringify(labels)
    if (signature !== lastLabels) { lastLabels = signature; onMarkers(labels) }
    if (shot) invalidate()
  }
  function invalidate() {
    if (!frame && !lost && !disposed && visible && !document.hidden) frame = requestAnimationFrame(render)
  }
  function resize() {
    width = Math.max(1, canvas.clientWidth)
    height = Math.max(1, canvas.clientHeight)
    const aspect = width / height
    const span = width < 700 ? Math.max(12, aspect * 9.4) : Math.max(14.4, aspect * 10.6)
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
  function move(event) { if (moved(event)) cancel() }
  function up(event) {
    if (paused || !event.isPrimary || moved(event)) { cancel(); return }
    cancel()
    const rect = canvas.getBoundingClientRect()
    const x = event.clientX - rect.left, y = event.clientY - rect.top
    pick.setFromCamera(new THREE.Vector2(x / rect.width * 2 - 1, 1 - y / rect.height * 2), camera)
    const hangers = prints.filter(item => item.group.visible).flatMap(item => [item.frame, item.image])
    const solid = [batches.camera, batches.tripod, backdrop, ...hangers, ...targets.filter(mesh => mesh.visible)]
    const hit = pick.intersectObjects(solid, false)[0]?.object
    if (hit?.userData.print !== undefined) return onPrint(hit.userData.print)
    // The camera gets a finger-size target, also when the tripod is missed.
    const eye = project(gear.position.x, gear.position.y, gear.position.z)
    if (hit === batches.camera || hit === batches.tripod || Math.hypot(x - eye.x, y - eye.y) < 32) return onShoot()
    if (hit?.userData.station) return onSelect(hit.userData.station)
    if (hit === backdrop) onPrint(current)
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
      batches.crew.visible = complete.has('accounts')
      batches.boats.visible = complete.has('visits')
      batches.buoy.visible = !batches.boats.visible
      // Late golden light once the lamps are on.
      sky.color.setHex(lit ? 0xfff2dd : 0xf1fbff)
      sky.intensity = lit ? 1.95 : 2
      sun.color.setHex(lit ? 0xffd09a : 0xfff0d8)
      sun.intensity = lit ? 2.45 : 2.1
      renderer.shadowMap.needsUpdate = true
      sun.position.set(...(lit ? [-10, 9, 8] : [-6, 15, 9]))
      invalidate()
    },
    /** Shows `next` behind the model and hangs the print of `taken`. */
    shoot(taken, next, motion = !reducedMotion()) {
      const drop = prints[taken] && !hung.has(taken)
      if (drop) { hung.add(taken); prints[taken].group.visible = true }
      current = next
      pose = (pose + 1) % poses.length
      strike(poses[pose])
      renderer.shadowMap.needsUpdate = true
      load(taken); load(next); load((next + 1) % photos.length)
      showPhotos()
      if (motion) {
        dropping = drop ? taken : null
        shot = performance.now()
      }
      invalidate()
    },
    /** Restores the scene of the current visit without any effect. */
    show(index, taken) {
      current = index
      for (const id of taken) { hung.add(id); load(id); if (prints[id]) prints[id].group.visible = true }
      renderer.shadowMap.needsUpdate = true
      load(index); load((index + 1) % photos.length)
      showPhotos()
    },
    focusStation(id, panel) {
      const station = stations.find(item => item.id === id)
      if (station && panel) {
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
    setPaused(value) { paused = value },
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
        completed: [...complete], selected, paused, current, pose, animating: !!shot, zoom: camera.zoom,
        prints: prints.filter(item => item.group.visible).length, loaded: textures.filter(Boolean).length,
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
      for (const resource of [...geometries, ...materials, ...textures.filter(Boolean), blankTexture]) resource.dispose()
      sun.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      scene.clear()
    },
  }
}
