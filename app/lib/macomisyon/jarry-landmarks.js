import * as THREE from 'three'
import { createScoloLandmark } from './landmarks/scolo.js'
import { createKokoloLandmark } from './landmarks/kokolo.js'
import { createMaggmaLandmark } from './landmarks/maggma.js'
import { createOmaslaLandmark } from './landmarks/omasla.js'
import { createSlopLandmark } from './landmarks/slop-ou-pwop.js'
import { createRecordShopLandmark } from './landmarks/disquaire.js'
import { parkOnTerrain, rootInTerrain, seatOnTerrain } from './landmarks/placement.js'

const factories = { scolo: createScoloLandmark, kokolo: createKokoloLandmark, 'maggma-studio': createMaggmaLandmark, omasla: createOmaslaLandmark, 'slop-ou-pwop': createSlopLandmark, disquaire: createRecordShopLandmark }

/** Additional authored places, separate from the four original project plinths. */
export function createJarryLandmarks(sites) {
  const group = new THREE.Group()
  group.name = 'neighbourhood-landmarks'
  const markers = [], targets = {}, pickables = [], occluders = [], focusWidths = {}, locations = {}
  for (const [id, site] of Object.entries(sites)) {
    const model = factories[id](site.model)
    const isCar = id === 'kokolo'
    const scale = site.scale || 1
    const footprint = { ...model.footprint, width: model.footprint.width * scale, depth: model.footprint.depth * scale }
    model.group.scale.setScalar(scale)
    const base = isCar
      ? parkOnTerrain(model.group, site, footprint)
      : model.rooted ? rootInTerrain(model.group, site, footprint) : (() => {
          const placement = seatOnTerrain(model.group, site, footprint)
          group.add(placement.foundation)
          return placement.base
        })()
    group.add(model.group)
    const target = new THREE.Vector3(site.x, base + (model.focusHeight || 0) * scale, site.z)
    targets[id] = target
    markers.push({ id, position: new THREE.Vector3(site.x, base + model.markerHeight * scale, site.z), selectedOnly: isCar, minPixelsPerUnit: model.minPixelsPerUnit, labelOffset: model.labelOffset ?? (isCar ? 32 : 0) })
    focusWidths[id] = model.focusWidth ?? (isCar ? 4 : 8)
    locations[id] = { x: site.x, y: base, z: site.z, angle: site.angle || 0, footprint }
    if (model.occluder) occluders.push(model.occluder)
    if (model.hit) {
      model.hit.userData.projectId = id
      pickables.push(model.hit)
      continue
    }
    const bounds = new THREE.Box3().setFromObject(model.group)
    const size = bounds.getSize(new THREE.Vector3()), centre = bounds.getCenter(new THREE.Vector3())
    // A modest invisible hit target helps select the real-sized car; it adds no paving.
    const hit = new THREE.Mesh(new THREE.BoxGeometry(Math.max(size.x, .6), Math.max(size.y, .25), Math.max(size.z, .6)), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }))
    hit.position.copy(centre)
    hit.userData.projectId = id
    group.add(hit)
    pickables.push(hit)
  }
  const geometries = new Set(), materials = new Set()
  let triangles = 0, meshes = 0
  group.traverse(object => {
    if (!object.isMesh) return
    meshes++
    geometries.add(object.geometry)
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material)
    triangles += (object.geometry.index?.count || object.geometry.attributes.position.count) / 3
  })
  let disposed = false
  const textures = new Set([...materials].map(material => material.map).filter(Boolean))
  return {
    group, markers, targets, pickables, occluders, focusWidths,
    counts: { places: Object.keys(sites).length, meshes, triangles, geometries: geometries.size, materials: materials.size, locations },
    dispose() {
      if (disposed) return
      disposed = true
      geometries.forEach(geometry => geometry.dispose())
      textures.forEach(texture => texture.dispose())
      materials.forEach(material => material.dispose())
      group.removeFromParent()
      group.clear()
    },
  }
}
