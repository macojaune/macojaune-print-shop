import * as THREE from 'three'
import { createBuilder } from '../diorama-builder.js'
import { buildShopRoom } from './room.js'
import { shopTour, shopGestures } from './tour.js'
import { buildRacks, setTile } from './racks.js'
import { crate, lights } from './model.js'

function paint(mesh, map, fallback) {
  mesh.material.map = map || null
  mesh.material.color.setHex(map ? 0xffffff : fallback)
  mesh.material.needsUpdate = true
}

// Keep only the selected high-resolution cover and its neighbours. A late response cannot repaint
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

export function createRecordShop(canvas, { shop, onFlip, onTap, onAvailability }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-6, 6, 4, -4, .1, 60)
  const sun = new THREE.DirectionalLight(0xffedd8, 2.12)
  sun.position.set(6, 13, 5)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, far: 30 })
  sun.shadow.normalBias = .018
  scene.add(sun, new THREE.HemisphereLight(0xfff9f2, 0xb7bdad, 2.12))
  const b = createBuilder(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 }))
  const room = buildShopRoom(b, scene, shop.project.title)
  let progress = lights(shop)
  room.sign(progress)
  let frame = 0, lost = false, disposed = false, visible = true
  let releases = shop.releases
  let racks = buildRacks(b, scene, shop, room.sleeves, refresh)

  const sleeve = new THREE.Group()
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.26, 1.26, .05), new THREE.MeshBasicMaterial({ color: 0xffca34 }))
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.205, 1.205), new THREE.MeshBasicMaterial())
  face.position.z = .028
  sleeve.add(back, face)
  sleeve.visible = false
  scene.add(sleeve)
  // The sleeve lifts away to reveal the paper liner still in the bin.
  const liner = new THREE.Group()
  b.box([1.216, 1.216, .013], [0, 0, 0], 0xf0cd91)
  b.round([.74, .017, .74], [0, 0, .009], 0x1b2434, [Math.PI / 2, 0, 0])
  b.round([.42, .02, .42], [0, 0, .012], 0xd95136, [Math.PI / 2, 0, 0])
  b.finish('liner', liner)
  liner.visible = false
  scene.add(liner)
  b.dispose()
  const tour = shopTour(scene, camera, room, sleeve)
  const stopGestures = shopGestures(canvas, camera, room, { sleeve, bins: () => racks.bins, tap: onTap, flip: onFlip })
  const covers = artwork(refresh)
  let selection = null

  function refresh() {
    const url = releases[selection]?.cover
    const sharp = covers.get(url)
    const preview = !sharp && url && racks.atlas
    if (preview) setTile(face.geometry, selection)
    else setTile(face.geometry, 0, 1, 1)
    paint(face, sharp || preview, 0xffedcd)
    paint(room.booth.label, sharp, 0xe84e30)
    invalidate()
  }
  function visit(mode, index) {
    selection = mode === 'bin' || mode === 'deck' ? index : null
    covers.retain(selection === null ? [] : crate(releases, index).map(item => item?.cover))
    const bin = racks.bins[index]
    liner.visible = mode === 'bin'
    if (liner.visible) {
      liner.position.set(bin.x, bin.y, bin.z + .009)
      liner.rotation.x = bin.pitch
    }
    tour.visit(mode, bin)
    renderer.shadowMap.needsUpdate = true
    refresh()
  }
  function draw(now) {
    frame = 0
    if (disposed || lost || document.hidden || !visible) return
    const active = tour.advance(now)
    renderer.render(scene, camera)
    if (active) invalidate()
  }
  function invalidate() {
    if (!frame && !disposed && !lost && !document.hidden && visible) frame = requestAnimationFrame(draw)
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    tour.resize(w, h)
    renderer.setSize(w, h, false)
    invalidate()
  }
  function contextLost(event) {
    event.preventDefault()
    lost = true
    onAvailability(false)
  }
  function restored() {
    lost = false
    renderer.shadowMap.needsUpdate = true
    invalidate()
    onAvailability(true)
  }
  const handlers = { webglcontextlost: contextLost, webglcontextrestored: restored }
  for (const [name, handler] of Object.entries(handlers)) canvas.addEventListener(name, handler)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; invalidate() })
  intersection.observe(canvas)
  document.addEventListener('visibilitychange', invalidate)
  resize()
  return {
    visit,
    update(data) {
      if (!releases.length && data.releases.length) {
        racks.stop()
        racks.group.traverse(obj => {
          if (!obj.isMesh) return
          obj.dispose()
          obj.geometry.dispose()
          obj.material.dispose()
        })
        scene.remove(racks.group)
        releases = data.releases
        const batch = createBuilder(room.counter.material)
        racks = buildRacks(batch, scene, data, room.sleeves, refresh)
        batch.dispose()
        renderer.shadowMap.needsUpdate = true
        invalidate()
      }
      const next = lights(data)
      if (next === progress) return
      progress = next
      room.sign(progress)
      invalidate()
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      intersection.disconnect()
      document.removeEventListener('visibilitychange', invalidate)
      for (const [name, handler] of Object.entries(handlers)) canvas.removeEventListener(name, handler)
      stopGestures()
      covers.retain([])
      racks.stop()
      const resources = new Set()
      scene.traverse(object => {
        if (!object.isMesh) return
        resources.add(object.geometry)
        resources.add(object.material)
        if (object.isInstancedMesh) object.dispose()
        if (object.material.map) resources.add(object.material.map)
      })
      for (const resource of resources) resource.dispose()
      sun.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      scene.clear()
    },
  }
}
