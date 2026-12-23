import * as THREE from 'three'

/**
 * An oversized fictional volcano, centred on X/Z with its base at Y = 0.
 * Width/depth are the full scene-unit envelope, height is the highest rim point.
 * Four static meshes, no terrain, lights or shared GPU resources. The caller
 * places the landmark and disposes its geometries/materials with the world.
 */
export function createMaggmaLandmark({ width = 28, depth = 28, height = 30 } = {}) {
  for (const [name, value] of Object.entries({ width, depth, height })) {
    if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${name} must be a positive finite scene dimension`)
  }
  const group = new THREE.Group()
  group.name = 'maggma-landmark'
  const segments = 40, levels = 12, rim = .15, poolHeight = .925
  const noise = (a, b) => {
    const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
    return value - Math.floor(value)
  }
  // Slopes steepen towards the summit. Ravines fade out before the crater.
  function surface(angle, t) {
    const ravines = .055 * Math.sin(angle * 5 + 1.3) + .035 * Math.sin(angle * 11 + t * 2.4)
    const radius = (rim + (.455 - rim) * (1 - t) ** 1.75) * (1 + ravines * (1 - t * .75))
    const y = t * (.965 + .035 * Math.sin(angle * 3 + .6))
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius]
  }
  const rock = { positions: [], colors: [] }, lava = { positions: [] }, embers = { positions: [] }
  const color = new THREE.Color()
  function triangle(target, a, b, c, tint) {
    for (const point of [a, b, c]) target.positions.push(point[0] * width, point[1] * height, point[2] * depth)
    if (tint) for (let i = 0; i < 3; i++) target.colors.push(tint.r, tint.g, tint.b)
  }
  const ring = pointAt => Array.from({ length: segments }, (_, i) => pointAt(i * Math.PI * 2 / segments, i))
  function join(from, to, tintAt) {
    for (let i = 0; i < segments; i++) {
      const j = (i + 1) % segments
      triangle(rock, from[i], to[i], to[j], color.setHex(tintAt(i, 0)))
      triangle(rock, from[i], to[j], from[j], color.setHex(tintAt(i, 1)))
    }
  }

  // Green foothills break up into bare basalt, then scorched rock at the summit.
  const green = [0x5d7d55, 0x4f6f4e, 0x6a865a], basalt = [0x505650, 0x454b48, 0x5a5c54], burnt = [0x3b3f3e, 0x443c39, 0x33393a]
  const slopes = Array.from({ length: levels + 1 }, (_, level) => ring((angle, i) => {
    const t = level / levels
    const jitter = level && level < levels ? (noise(i, level) - .5) * .022 : 0
    return surface(angle, t + jitter)
  }))
  for (let level = 0; level < levels; level++) {
    join(slopes[level], slopes[level + 1], (i, half) => {
      const at = (level + noise(i + half * 50, level) * 2.4 - .7) / levels
      const tints = at < .2 ? green : at < .68 ? basalt : burnt
      return tints[Math.floor(noise(level + half * 9, i) * tints.length)]
    })
  }
  const summit = slopes[levels]
  const inner = summit.map(([x, y, z]) => [x * .8, y - .012, z * .8])
  const pool = inner.map(([x, , z]) => [x * .82, poolHeight, z * .82])
  join(summit, inner, () => 0x6b5d52)
  join(inner, pool, i => i % 3 ? 0x4a302a : 0x5b362b)
  for (let i = 0; i < segments; i++) {
    const j = (i + 1) % segments
    triangle(lava, [0, poolHeight, 0], pool[j], pool[i])
    triangle(embers, [0, poolHeight + .003, 0], pool[j].map((value, axis) => axis === 1 ? poolHeight + .003 : value * (j % 2 ? .5 : .72)), pool[i].map((value, axis) => axis === 1 ? poolHeight + .003 : value * (i % 2 ? .5 : .72)))
  }

  // Flows spill over the rim and follow the slope. They face the fixed camera
  // (+X, +Z); two of them reach the foot of the mountain.
  function flow(start, end, size, sway) {
    const steps = 30
    let previous
    for (let i = 0; i <= steps; i++) {
      const progress = i / steps, t = 1 - progress * (1 - end)
      const angle = start + Math.sin(progress * 7 + sway) * .10 * progress
      const [x, , z] = surface(angle, t)
      const radius = Math.hypot(x, z)
      // Wider as it slows down, then closed by a rounded front.
      const front = Math.sqrt(Math.max(0, 1 - Math.max(0, progress - .88) / .12))
      const half = size * (.75 + progress * .9 + .16 * Math.sin(progress * 23 + sway)) * front / radius
      const edges = [-1, 0, 1].map(side => {
        const [px, y, pz] = surface(angle + side * half, t)
        const lift = side ? .004 : .013
        return [px + Math.cos(angle) * lift, y + lift, pz + Math.sin(angle) * lift]
      })
      if (previous) for (const side of [0, 1]) {
        triangle(lava, previous[side], previous[side + 1], edges[side])
        triangle(lava, previous[side + 1], edges[side + 1], edges[side])
      }
      previous = edges
    }
  }
  flow(1.18, .02, .021, 0)
  flow(.42, .30, .014, 2)
  flow(1.95, .16, .017, 4)
  flow(-.28, .05, .016, 1)
  flow(2.75, .45, .013, 3)

  function mesh(name, data, material) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3))
    if (data.colors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3))
    geometry.computeVertexNormals()
    const object = new THREE.Mesh(geometry, material)
    object.name = name
    object.castShadow = name === 'rock'
    object.receiveShadow = name === 'rock'
    group.add(object)
    return object
  }
  const mountain = mesh('rock', rock, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97, flatShading: true }))
  mesh('lava', lava, new THREE.MeshStandardMaterial({ color: 0xe0602c, emissive: 0xf2541b, emissiveIntensity: .75, roughness: .8, side: THREE.DoubleSide }))
  mesh('embers', embers, new THREE.MeshStandardMaterial({ color: 0xffc05a, emissive: 0xffa52f, emissiveIntensity: .8, roughness: .8, side: THREE.DoubleSide }))

  // A still, faceted plume leans away from the camera and leaves the crater open.
  const puffs = { positions: [], colors: [] }
  for (const [x, y, z, radius, tint] of [
    [-.03, 1.03, -.07, .062, 0xc9b9a3], [-.08, 1.10, -.10, .082, 0xd9cdb8], [-.02, 1.15, -.13, .070, 0xe6dcc7],
    [-.13, 1.19, -.14, .105, 0xeae1ce], [-.05, 1.26, -.17, .098, 0xf3ecdb], [-.20, 1.27, -.17, .082, 0xe2d8c5], [-.14, 1.34, -.20, .110, 0xf6f0e1],
  ]) {
    const ball = new THREE.IcosahedronGeometry(radius * Math.min(width, depth), 1).rotateY(x * 40)
    const points = ball.attributes.position
    color.setHex(tint)
    for (let i = 0; i < points.count; i++) {
      puffs.positions.push(points.getX(i) + x * width, points.getY(i) * .85 + y * height, points.getZ(i) + z * depth)
      puffs.colors.push(color.r, color.g, color.b)
    }
    ball.dispose()
  }
  mesh('plume', puffs, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }))

  return {
    group,
    rooted: true,
    // Its own slopes catch the pointer, so places around the foot stay reachable.
    hit: mountain,
    occluder: mountain,
    footprint: { width, depth },
    markerHeight: height,
    labelOffset: 22,
    focusWidth: Math.max(width, height) * 1.45,
    focusHeight: height * .5,
  }
}
