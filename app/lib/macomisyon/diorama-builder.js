import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Every batch merges its shapes into a single vertex-coloured draw call.
export function createBuilder(shared) {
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
