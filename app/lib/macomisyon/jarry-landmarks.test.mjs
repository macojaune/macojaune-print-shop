import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { geography, METRES_PER_UNIT, PROJECT_SITES, WORLD_BOUNDS } from './jarry-geography.js'
import { DRY_SURFACE_LIFTS, drySurfaceHeight, groundHeight } from './jarry-elevation.js'
import surfaces from './data/jarry-surfaces.json' with { type: 'json' }
import { LANDMARK_SITES, REPLACED_BUILDING_IDS } from './jarry-landmark-sites.js'
import { createJarryLandmarks } from './jarry-landmarks.js'
import { createJarryRoadworks } from './jarry-roadworks.js'
import { streetsBehind } from './jarry-streets.js'

function inRing(x, z, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j]
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside
  }
  return inside
}
const contains = (x, z, polygon) => inRing(x, z, polygon.outer) && !polygon.holes.some(ring => inRing(x, z, ring))

const localPoint = (site, u, v) => {
  const angle = site.angle || 0
  return [site.x + u * Math.cos(angle) + v * Math.sin(angle), site.z - u * Math.sin(angle) + v * Math.cos(angle)]
}
function roadDistance(x, z, roads) {
  let distance = Infinity
  for (const road of roads) for (let i = 1; i < road.points.length; i++) {
    const a = road.points[i - 1], b = road.points[i], sx = b[0] - a[0], sz = b[1] - a[1]
    const t = Math.max(0, Math.min(1, ((x - a[0]) * sx + (z - a[1]) * sz) / (sx * sx + sz * sz || 1)))
    distance = Math.min(distance, Math.hypot(x - a[0] - t * sx, z - a[1] - t * sz))
  }
  return distance
}

test('the volcano dominates the map, swallows its blocks and leaves the boulevard open', () => {
  const site = LANDMARK_SITES['maggma-studio']
  const landmarks = createJarryLandmarks(LANDMARK_SITES)
  try {
    const size = id => {
      const box = new THREE.Box3().setFromObject(landmarks.group.getObjectByName(id))
      return box.getSize(new THREE.Vector3())
    }
    const rock = size('rock')
    assert.ok(rock.y * METRES_PER_UNIT > 590, 'The volcano is about 600 m high')
    for (const id of ['scolo-house', 'slop-ou-pwop', 'omasla-courtyard']) assert.ok(rock.y > size(id).y * 2, `${id} must not rival the volcano`)
    // The small U chosen by Marvin for the studio disappears under the slopes.
    assert.ok(REPLACED_BUILDING_IDS.has('way/131121970/0'))
    const boulevard = geography.roads.filter(road => /^Boulevard/.test(road.name || ''))
    assert.ok(roadDistance(site.x, site.z, boulevard) > rock.x / 2, 'The boulevard and its traffic skirt the mountain')
    const base = landmarks.counts.locations['maggma-studio'].y
    for (let i = 0; i < 40; i++) {
      const [x, z] = localPoint(site, Math.cos(i * Math.PI / 20) * 13, Math.sin(i * Math.PI / 20) * 13)
      assert.ok(groundHeight(x, z) >= base, 'The foot of the volcano never floats')
    }
  } finally { landmarks.dispose() }
})

test('oversized landmarks stay on dry land, clear of named streets, mangrove and other places', () => {
  const landmarks = createJarryLandmarks(LANDMARK_SITES)
  const streets = geography.roads.filter(road => road.class !== 'service')
  try {
    const places = Object.entries({ ...PROJECT_SITES, ...LANDMARK_SITES })
    for (const [id, site] of Object.entries(LANDMARK_SITES)) {
      const { footprint } = landmarks.counts.locations[id]
      const volcano = id === 'maggma-studio'
      for (const [other, place] of places) if (other !== id) {
        assert.ok(Math.hypot(place.x - site.x, place.z - site.z) > Math.max(footprint.width, footprint.depth) / 2 + 4, `${id} covers ${other}`)
      }
      for (let u = 0; u <= 12; u++) for (let v = 0; v <= 12; v++) {
        const dx = u / 12 - .5, dz = v / 12 - .5
        if (volcano && Math.hypot(dx, dz) > .5) continue
        const [x, z] = localPoint(site, dx * footprint.width, dz * footprint.depth)
        assert.ok(x > WORLD_BOUNDS.minX && x < WORLD_BOUNDS.maxX && z > WORLD_BOUNDS.minZ && z < WORLD_BOUNDS.maxZ, `${id}: outside map crop`)
        assert.ok(geography.land.some(polygon => contains(x, z, polygon)), `${id}: outside land`)
        assert.ok(!geography.water.some(polygon => contains(x, z, polygon)), `${id}: in water`)
        // The volcano may crush anything on its way; the others keep their surroundings.
        if (volcano) continue
        assert.ok(!geography.vegetation.some(polygon => contains(x, z, polygon)), `${id}: in vegetation`)
        assert.ok(!geography.buildings.some(polygon => !REPLACED_BUILDING_IDS.has(polygon.id) && contains(x, z, polygon)), `${id}: intersects a building still drawn`)
        assert.ok(roadDistance(x, z, streets) > .26, `${id}: within five metres of a street axis`)
      }
    }
  } finally { landmarks.dispose() }
})

test('the giant board faces the camera, fits its pad and clears the roundabout barriers', () => {
  const id = 'slop-ou-pwop', site = LANDMARK_SITES[id]
  const landmarks = createJarryLandmarks({ [id]: site })
  const works = createJarryRoadworks()
  try {
    const model = landmarks.group.getObjectByName(id)
    const bounds = new THREE.Box3().setFromObject(model)
    assert.ok(!bounds.intersectsBox(new THREE.Box3().setFromObject(works.group.getObjectByName('roundabout-barriers'))))
    const { footprint } = landmarks.counts.locations[id]
    for (const mesh of model.children) {
      mesh.geometry.computeBoundingBox()
      const { min, max } = mesh.geometry.boundingBox
      assert.ok(Math.max(-min.x, max.x) * site.scale <= footprint.width / 2 + 1e-6)
      assert.ok(Math.max(-min.z, max.z) * site.scale <= footprint.depth / 2 + 1e-6)
    }
    // Ten presses on "+" show about 62 units across a 390 px phone.
    assert.ok(footprint.width / 62 * 390 > 60, 'The board can be recognised on a phone')
    const prints = model.children.find(mesh => mesh.material.map)
    assert.equal(prints.geometry.index.count, 11 * 6, 'One billboard and ten separate posters')
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(model.quaternion)
    assert.ok(normal.dot(new THREE.Vector3(90, 215, 280).normalize()) > .75)
    assert.ok(landmarks.markers[0].position.y > bounds.max.y)
    assert.equal(landmarks.pickables[0].userData.projectId, id)
    assert.ok(landmarks.counts.meshes <= 4, 'Batch the frame and the print sheet')
  } finally { landmarks.dispose(); works.dispose() }
})

test('the record shop covers its chosen building and the vinyl is round and clickable at ten phone zooms', () => {
  const { disquaire } = LANDMARK_SITES
  const landmarks = createJarryLandmarks({ disquaire })
  try {
    const shop = landmarks.group.getObjectByName('disquaire')
    const { y, footprint } = landmarks.counts.locations.disquaire
    const bounds = new THREE.Box3().setFromObject(shop)
    assert.deepEqual(footprint, disquaire.clears)
    for (const axis of ['x', 'z']) {
      const half = (axis === 'x' ? footprint.width : footprint.depth) / 2
      assert.ok(bounds.min[axis] >= disquaire[axis] - half - 1e-6)
      assert.ok(bounds.max[axis] <= disquaire[axis] + half + 1e-6)
    }
    const building = geography.buildings.find(b => b.id === 'way/131124535/0')
    assert.ok(REPLACED_BUILDING_IDS.has(building.id))
    for (const [x, z] of building.outer) assert.ok(bounds.containsPoint(new THREE.Vector3(x, y + 1, z)))
    assert.ok(landmarks.markers[0].position.y > bounds.max.y)
    assert.equal(landmarks.counts.meshes, 2, 'One pickable mesh and its foundation')
    assert.ok(landmarks.counts.triangles < 1600)

    // Sample both sides of the physical rim from the fixed map camera.
    const towards = new THREE.Vector3(90, 215, 280).normalize()
    const right = new THREE.Vector3(towards.z, 0, -towards.x).normalize()
    const up = towards.clone().cross(right)
    const unitsPerPixel = (WORLD_BOUNDS.width * right.x - WORLD_BOUNDS.depth * right.z) * 1.14 / 1.2 ** 10 / 390
    const centre = new THREE.Vector3(disquaire.x, y + 5.35, disquaire.z - .05)
    const ray = new THREE.Raycaster()
    for (let i = 0; i < 24; i++) {
      const angle = i * Math.PI / 12
      const radial = right.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle))
      const pick = pixels => {
        ray.set(centre.clone().addScaledVector(radial, pixels * unitsPerPixel).addScaledVector(towards, 50), towards.clone().negate())
        return ray.intersectObjects(landmarks.pickables, false)[0]?.object.userData.projectId
      }
      assert.equal(pick(21), 'disquaire')
      if (i <= 12) assert.equal(pick(25), undefined, 'No invisible box around the vinyl')
    }
  } finally { landmarks.dispose() }
})

test('street names never float over the volcano, the giant board or the vinyl', () => {
  const landmarks = createJarryLandmarks(LANDMARK_SITES)
  try {
    const hidden = streetsBehind(landmarks.occluders, new THREE.Vector3(90, 215, 280))
    assert.ok(hidden.size > 0)
    assert.ok(hidden.has('way/55257815/0'), 'Rue de l’Industrie runs under the volcano')
    assert.ok(hidden.has('way/27289701/0'), 'Impasse Georges Mariane is behind the vinyl')
    const named = geography.roads.filter(road => road.name && hidden.has(road.id))
    assert.ok(named.length < geography.roads.filter(road => road.name).length * .15, 'Other streets keep their names')
  } finally { landmarks.dispose() }
})

test('the parked car follows its terrain and hidden markers cannot reserve overview label space', () => {
  const landmarks = createJarryLandmarks(LANDMARK_SITES)
  try {
    const car = landmarks.group.getObjectByName('kokolo-landmark')
    car.updateWorldMatrix(true, true)
    for (const wheel of car.children.filter(child => child.name.startsWith('tyre-'))) {
      const contact = car.localToWorld(new THREE.Vector3(wheel.position.x, 0, wheel.position.z))
      const clearance = contact.y - drySurfaceHeight(contact.x, contact.z)
      assert.ok(clearance >= -1e-6 && clearance < .004, `Tyre visible-surface clearance ${clearance}`)
    }
    const marker = landmarks.markers.find(marker => marker.id === 'kokolo')
    assert.equal(marker.selectedOnly, true)
    assert.ok(marker.labelOffset >= 24, 'The marker stem must leave the small car visible')
    for (const [id, target] of Object.entries(landmarks.targets)) {
      assert.ok(target.toArray().every(Number.isFinite), `${id}: invalid camera target`)
      const { y } = landmarks.counts.locations[id], marker = landmarks.markers.find(marker => marker.id === id)
      assert.ok(target.y >= y && target.y < marker.position.y, `${id}: the camera aims between the ground and the marker`)
    }
  } finally { landmarks.dispose() }
})

test('the four tyres clear the actual exported industrial mesh, not just the DEM', () => {
  const landmarks = createJarryLandmarks(LANDMARK_SITES)
  const meshes = surfaces.layers.industrial.map(surface => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(surface.positions.map((value, index) => value / 20 + (index % 3 === 1 ? DRY_SURFACE_LIFTS.industrial : 0)), 3))
    geometry.setIndex(surface.indices)
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
    mesh.updateMatrixWorld()
    return mesh
  })
  try {
    const car = landmarks.group.getObjectByName('kokolo-landmark')
    car.updateWorldMatrix(true, true)
    for (const wheel of car.children.filter(child => child.name.startsWith('tyre-'))) {
      const contact = car.localToWorld(new THREE.Vector3(wheel.position.x, 0, wheel.position.z))
      const ray = new THREE.Raycaster(new THREE.Vector3(contact.x, 10, contact.z), new THREE.Vector3(0, -1, 0))
      const hit = ray.intersectObjects(meshes, false)[0]
      assert.ok(hit, 'The car actually sits on the industrial overlay')
      assert.ok(contact.y >= hit.point.y && contact.y - hit.point.y < .004, 'A tyre intersects or floats above the rendered ground')
    }
  } finally {
    landmarks.dispose()
    meshes.forEach(mesh => { mesh.geometry.dispose(); mesh.material.dispose() })
  }
})

test('all foundations join the terrain and every new GPU resource is disposed exactly once', () => {
  const landmarks = createJarryLandmarks(LANDMARK_SITES)
  const resources = new Set()
  let foundations = 0
  landmarks.group.traverse(object => {
    if (!object.isMesh) return
    resources.add(object.geometry)
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      resources.add(material)
      if (material.map) resources.add(material.map)
    }
    if (!object.name.endsWith('-foundation')) return
    foundations++
    const points = object.geometry.attributes.position
    for (let start = 0; start < points.count; start += 4) {
      for (const index of [start + 1, start + 2]) {
        const height = groundHeight(points.getX(index), points.getZ(index))
        assert.ok(Math.abs(points.getY(index) - (height - .006)) < .0001)
        assert.ok(points.getY(start) >= height - .0001)
      }
    }
  })
  // The parked car follows the slope and the volcano grows straight out of it.
  assert.equal(foundations, Object.keys(LANDMARK_SITES).length - 2)
  const disposed = new Map([...resources].map(resource => [resource, 0]))
  resources.forEach(resource => resource.addEventListener('dispose', () => disposed.set(resource, disposed.get(resource) + 1)))
  landmarks.dispose()
  landmarks.dispose()
  assert.ok([...disposed.values()].every(count => count === 1))
  assert.equal(landmarks.group.children.length, 0)
})
