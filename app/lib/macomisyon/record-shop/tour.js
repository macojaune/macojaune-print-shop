import * as THREE from 'three'

const clamp = x => Math.max(0, Math.min(1, x))
const smooth = t => t * t * (3 - 2 * t)
const mix = THREE.MathUtils.lerp

// The camera and LP share one timeline. A new gesture starts at the current
// framing, even in the middle of a trip across the shop.
export function shopTour(scene, camera, room, sleeve) {
  const { disc, arm } = room.booth
  const destination = new THREE.Vector3(-.34, .53, 0)
  disc.parent.localToWorld(destination)
  const deckAngle = disc.parent.rotation.x
  // Keep the record in world coordinates during its flight.
  scene.attach(disc)

  // Dim the room behind the lifted jacket. Draw the jacket last so the
  // neighbours stay visible without competing with the selected artwork.
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0x081d22, transparent: true, depthTest: false, depthWrite: false }))
  shade.renderOrder = 1
  shade.visible = false
  shade.position.z = -1
  camera.add(shade)
  scene.add(camera)
  sleeve.children.forEach((mesh, i) => {
    mesh.material.transparent = true
    mesh.material.depthTest = false
    mesh.renderOrder = i + 2
  })

  let mode = 'shop', bin, trip, frame
  let width = 0, height = 0
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

  function view() {
    if (mode === 'bin') {
      const room = width < 700 ? Math.max(height - 48, height * .8) : height
      return [bin.x, bin.y + .67, bin.z + .18, .07, .53, Math.min(width / 1.72, room / 1.84)]
    }
    if (mode === 'deck') return [3.44, 1.83, -4.08, .1, .77, Math.min(width / 4.12, height / 3.65)]
    if (mode === 'counter') return width > 540
      ? [-3.03, 2.86, -4.12, .09, .31, Math.min(width / 6.6, height / 5.2)]
      : [-3.15, 2.06, -4.12, .09, .31, Math.max(height / 2.95, width / 5.65)]
    const portrait = width / height < 1.25
    return portrait
      ? [0, 2.34, .72, .186, .73, Math.min(width / 14.3, height / 15.08)]
      : [0, 2.34, .72, .447, .691, Math.min(width / 18.6, height / 15.94)]
  }
  function frameCamera(t, arc) {
    const target = view()
    frame = t === 1 ? target : target.map((n, i) => mix(trip.from[i], n, t))
    const [x, y, z, yaw, pitch] = frame
    frame[5] /= 1 + arc
    const radius = 23 * Math.cos(pitch)
    camera.position.set(x + Math.sin(yaw) * radius, y + 23 * Math.sin(pitch), z + Math.cos(yaw) * radius)
    camera.lookAt(x, y, z)
    camera.left = -width / (2 * frame[5])
    camera.right = -camera.left
    camera.top = height / (2 * frame[5])
    camera.bottom = -camera.top
    shade.scale.set(camera.right * 2, camera.top * 2, 1)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  function resize(w, h) {
    width = w
    height = h
    if (!trip) frameCamera(1, 0)
  }
  function visit(next, nextBin) {
    const previous = mode
    mode = next
    bin = nextBin
    const moving = previous === 'bin' && next === 'bin'
    const flight = mode === 'deck'
    const duration = flight ? 960 : moving ? 365 : 630
    trip = { from: frame, start: performance.now(), duration, moving, flight }
    shade.visible = false
    sleeve.visible = mode === 'bin' || flight
    disc.visible = flight
    arm.rotation.y = 0
    room.keeper.greet(0)
    if (reduced() || !frame) advance(Infinity)
  }
  function advance(now) {
    if (!trip) return false
    const elapsed = reduced() ? Infinity : now - trip.start
    const t = clamp(elapsed / trip.duration)
    const { moving, flight } = trip
    const arc = Math.sin(t * Math.PI)
    frameCamera(smooth(t), arc * (flight ? 2 : moving ? .1 : 0))
    let complete = t === 1
    if (sleeve.visible) {
      const lift = flight ? 1 - smooth(clamp(2 * t)) : smooth(clamp((t - .22) / .78))
      shade.visible = mode === 'bin' && lift > 0
      shade.material.opacity = .54 * lift
      sleeve.position.set(bin.x, bin.y + lift * .67, bin.z + .012 + .17 * lift)
      sleeve.rotation.x = bin.pitch - .04 * lift
      if (flight && !lift) sleeve.visible = false
    }
    if (flight) {
      const spin = clamp((elapsed - trip.duration) / 1700)
      const u = smooth(t)
      disc.position.set(mix(bin.x, destination.x, u), mix(2.28, destination.y, u) + 1.45 * arc, mix(bin.z + .24, destination.z, u))
      disc.rotation.set(mix(1.04, deckAngle, u), -Math.PI * 4 * (2 - spin) * spin, 0)
      arm.rotation.y = -.48 * smooth(clamp(spin * 5))
      complete = spin === 1
    }
    if (mode === 'counter') {
      const wave = clamp((elapsed - 230) / 1150)
      room.keeper.greet(wave)
      complete = wave === 1
    }
    if (complete) trip = null
    return !!trip
  }
  return { visit, resize, advance }
}

// Pick the printed face first, then the furniture. Matching the closest bin
// centre lets a finger hit a divider without selecting the next row.
export function shopGestures(canvas, camera, room, actions) {
  const ray = new THREE.Raycaster()
  const point = new THREE.Vector3()
  let grab
  function pick(x, y) {
    const w = canvas.clientWidth, h = canvas.clientHeight
    const scale = w / (camera.right - camera.left)
    ray.setFromCamera({ x: x * 2 / w - 1, y: 1 - y * 2 / h }, camera)
    if (actions.sleeve.visible && ray.intersectObject(actions.sleeve).length) return 'deck'
    let hit = null, distance = Infinity
    for (const bin of actions.bins()) {
      point.set(bin.x, bin.y, bin.z).project(camera)
      const dx = (point.x + 1) * w / 2 - x, dy = (1 - point.y) * h / 2 - y
      const d = dx * dx + dy * dy
      if (Math.abs(dx) <= scale * .77 && Math.abs(dy) <= scale * .81 && d < distance) {
        distance = d
        hit = bin.index
      }
    }
    if (hit !== null) return hit
    if (ray.intersectObjects([room.counter, room.keeper.group]).length) return 'counter'
    if (ray.intersectObjects([room.booth.cabinet, room.booth.deck]).length) return 'deck'
    return null
  }
  function down(event) {
    if (event.button || grab || !event.isPrimary) return
    // A synthetic mousedown after touchend would blur the newly focused
    // action or heading. Vertical scrolling remains native via touch-action.
    event.preventDefault()
    canvas.setPointerCapture(event.pointerId)
    grab = { x: event.clientX, y: event.clientY, id: event.pointerId }
  }
  function cancel() { grab = null }
  function up(event) {
    if (grab?.id !== event.pointerId) return
    const dx = event.clientX - grab.x, dy = event.clientY - grab.y
    cancel()
    if (Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy)) {
      actions.flip(dx < 0 ? 1 : -1)
    } else if (Math.hypot(dx, dy) < 10) {
      const rect = canvas.getBoundingClientRect()
      actions.tap(pick(event.clientX - rect.left, event.clientY - rect.top))
    }
  }
  const handlers = { pointerdown: down, pointerup: up, pointercancel: cancel, lostpointercapture: cancel }
  for (const [name, handler] of Object.entries(handlers)) canvas.addEventListener(name, handler)
  return () => {
    for (const [name, handler] of Object.entries(handlers)) canvas.removeEventListener(name, handler)
  }
}
