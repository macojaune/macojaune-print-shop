import * as THREE from 'three'
import { createBuilder } from '../diorama-builder.js'
import { buildShopRoom } from './room.js'
import { bins, shopSign, turntable } from './fixtures.js'
import { crate, lights } from './model.js'

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = value => Math.max(0, Math.min(1, value))

function sleeve(scene, side) {
  const group = new THREE.Group()
  const frame = new THREE.Mesh(new THREE.BoxGeometry(3, 3, .054), new THREE.MeshStandardMaterial({ color: 0xffe6bf }))
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.94, 2.94), new THREE.MeshBasicMaterial())
  face.position.z = .03
  frame.castShadow = true
  group.add(frame, face)
  group.position.set(-2.46 + side * .53, side ? 2.78 : 2.81, side ? 1 - .13 * side : 1.53)
  group.rotation.set(-.34, 0, -.18 * side)
  scene.add(group)
  return { group, face }
}

function paint(mesh, map, fallback) {
  mesh.material.map = map || null
  mesh.material.color.setHex(map ? 0xffffff : fallback)
  mesh.material.needsUpdate = true
}

// Only the three visible covers are resident. A late response cannot repaint
// a different sleeve, and the same texture is also used on the vinyl label.
function artwork(refresh) {
  const entries = new Map()
  function retain(urls) {
    for (const [url, entry] of entries) {
      if (urls.includes(url)) continue
      entry.image.onload = entry.image.onerror = null
      entry.image.removeAttribute('src')
      entry.texture?.dispose()
      entries.delete(url)
    }
    for (const url of urls) {
      if (!url || entries.has(url)) continue
      const image = new Image()
      const entry = { image }
      entries.set(url, entry)
      image.decoding = 'async'
      image.onload = () => {
        if (entries.get(url) !== entry) return
        entry.texture = new THREE.Texture(image)
        entry.texture.colorSpace = THREE.SRGBColorSpace
        entry.texture.needsUpdate = true
        refresh()
      }
      image.src = url
    }
  }
  return { retain, get: url => entries.get(url)?.texture }
}

export function createRecordShop(canvas, { shop, onFlip, onPlace, onAvailability }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-6, 6, 4, -4, .1, 60)
  camera.position.set(1.95, 14.7, 21)
  camera.lookAt(0, 2.25, 0)
  const sun = new THREE.DirectionalLight(0xffedd8, 2.12)
  sun.position.set(-5, 11, 6)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, far: 30 })
  sun.shadow.normalBias = .018
  scene.add(sun, new THREE.HemisphereLight(0xfff9f2, 0xb7bdad, 2.12))
  const b = createBuilder(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 }))
  buildShopRoom(b, scene)
  const sign = shopSign(b, scene, shop.project.title)
  let progress = lights(shop), releases = shop.releases
  sign(progress)
  bins(b, scene)
  const { disc, arm, label } = turntable(b, scene)
  b.dispose()

  const sleeves = [0, 1, -1].map(side => sleeve(scene, side))
  const front = sleeves[0].group
  const covers = artwork(refresh)
  let current = [], flip = null, drop = null, placed = false
  let frame = 0, lost = false, disposed = false, visible = true
  let scale = 1, grab = null

  function refresh() {
    sleeves.forEach(({ group, face }, i) => {
      group.visible = !!current[i]
      paint(face, covers.get(current[i]?.cover), [0xd05740, 0x2d887d, 0x354968][i])
    })
    paint(label, covers.get(current[0]?.cover), 0xea5637)
    invalidate()
  }
  function show(index, direction = 0) {
    current = crate(releases, index)
    covers.retain(current.map(item => item?.cover))
    flip = direction && !reduced() ? { start: performance.now(), direction } : null
    drop = null
    placed = disc.visible = false
    arm.rotation.y = 0
    refresh()
  }
  // The LP slides out, tips flat and settles onto the spindle. Stop the
  // platter after two turns, including when a tab returns from the background.
  function pose(travel, turn) {
    disc.visible = true
    disc.position.set(-4.46 + 4.12 * travel, 1.49 - .96 * travel + .98 * Math.sin(Math.PI * travel), (1 - travel) * 1.56)
    disc.rotation.set((1 - travel) * 1.01, -turn * 4 * Math.PI, 0)
    arm.rotation.y = -.48 * Math.min(turn * 5, 1)
  }
  function place(from = 0) {
    flip = null
    placed = true
    drop = reduced() ? null : { start: performance.now(), from }
    pose(1, 1)
    invalidate()
  }
  function draw(now) {
    frame = 0
    if (disposed || lost || document.hidden || !visible) return
    let shift = 0
    if (flip) {
      const t = clamp((now - flip.start) / 300)
      shift = flip.direction * (1 - t) ** 3
      if (t === 1) flip = null
    }
    if (grab && grab.dx < 0 && !reduced()) shift = Math.max(-1, grab.dx / scale * .6)
    front.position.x = -2.46 + .74 * shift
    front.position.y = 2.81 + Math.abs(shift) * .33
    front.rotation.z = -.21 * shift
    if (drop) {
      const t = clamp((now - drop.start) / 530)
      const spin = clamp((now - drop.start - 530) / 1700)
      pose(drop.from + (1 - drop.from) * (1 - (1 - t) ** 2), 1 - (1 - spin) ** 2)
      if (spin === 1) drop = null
    }
    renderer.render(scene, camera)
    if (drop || flip) invalidate()
  }
  function invalidate() {
    if (!frame && !disposed && !lost && !document.hidden && visible) frame = requestAnimationFrame(draw)
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    scale = Math.min(w / 11.85, h / 8.45)
    camera.left = -w / (2 * scale)
    camera.right = -camera.left
    camera.top = h / (2 * scale)
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
    invalidate()
  }

  // Orthographic counter coordinates stay aligned at every screen size.
  function point(event) {
    const rect = canvas.getBoundingClientRect()
    return { x: (event.clientX - rect.left - rect.width / 2) / scale, y: (event.clientY - rect.top - rect.height / 2) / scale }
  }
  function down(event) {
    if (grab || event.button !== 0 || !current.length) return
    const { x, y } = point(event)
    if (Math.abs(x) > 5 || y < -1.7 || y > 3) return
    canvas.setPointerCapture(event.pointerId)
    grab = { id: event.pointerId, x, dx: 0, startX: event.clientX, startY: event.clientY, travel: 0 }
  }
  function move(event) {
    if (grab?.id !== event.pointerId) return
    grab.dx = event.clientX - grab.startX
    if (grab.x < 0 && !placed && !reduced()) {
      grab.travel = clamp(grab.dx / (4.4 * scale))
      if (grab.travel > .05) pose(grab.travel, 0)
      else disc.visible = false
    }
    invalidate()
  }
  function cancel() {
    grab = null
    if (!placed) disc.visible = false
    invalidate()
  }
  function up(event) {
    if (grab?.id !== event.pointerId) return
    const { x, y } = point(event)
    const { x: start, startX, startY, travel } = grab
    const dx = event.clientX - startX, dy = event.clientY - startY
    cancel()
    if (start < 0 && x > .35 && x < 5 && y > -.8 && y < 3) onPlace(travel)
    else if (Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy)) onFlip(dx < 0 ? 1 : -1)
    else if (Math.hypot(dx, dy) < 9) {
      if (start < -4) onFlip(-1)
      else if (start > -1 && start < 0) onFlip(1)
      else onPlace(0)
    }
  }
  function contextLost(event) {
    event.preventDefault()
    lost = true
    onAvailability(false)
  }
  function restored() {
    lost = false
    invalidate()
    onAvailability(true)
  }
  const handlers = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: cancel, lostpointercapture: cancel, webglcontextlost: contextLost, webglcontextrestored: restored }
  for (const [name, handler] of Object.entries(handlers)) canvas.addEventListener(name, handler)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; invalidate() })
  intersection.observe(canvas)
  document.addEventListener('visibilitychange', invalidate)
  resize()
  show(0)
  return {
    show, place,
    refill(next) { releases = next; show(0) },
    update(data) {
      const next = lights(data)
      if (next === progress) return
      progress = next
      sign(progress)
      invalidate()
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      intersection.disconnect()
      document.removeEventListener('visibilitychange', invalidate)
      for (const [name, handler] of Object.entries(handlers)) canvas.removeEventListener(name, handler)
      covers.retain([])
      const resources = new Set()
      scene.traverse(object => {
        if (!object.isMesh) return
        resources.add(object.geometry)
        resources.add(object.material)
        if (object.material.map && object.material.map.isCanvasTexture) resources.add(object.material.map)
      })
      for (const resource of resources) resource.dispose()
      sun.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      scene.clear()
    },
  }
}
