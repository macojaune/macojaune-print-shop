import * as THREE from 'three'

// Orthographic projection with a fixed heading. Moving the target along the
// ground shortens its vertical displacement on screen by sin(elevation).
export function createGroundPan(viewOffset) {
  const right = new THREE.Vector3(viewOffset.z, 0, -viewOffset.x).normalize()
  const up = new THREE.Vector3(right.z, 0, -right.x).multiplyScalar(viewOffset.length() / viewOffset.y)

  return function pan(camera, controls, point, next, other, center) {
    const zoom = camera.zoom
    let dx = point.x - next.x
    let dy = point.y - next.y
    if (other) {
      const before = Math.hypot(point.x - other.x, point.y - other.y)
      const after = Math.hypot(next.x - other.x, next.y - other.y)
      if (before && after) {
        camera.zoom = THREE.MathUtils.clamp(zoom * after / before, controls.minZoom, controls.maxZoom)
        camera.updateProjectionMatrix()
      }
      // Each pointer event moves half of the midpoint. Keep the world point
      // beneath it fixed even for off-centre pinches and clamped zooms.
      const scale = 1 - zoom / camera.zoom
      dx = dx / 2 + ((next.x + other.x) / 2 - center.x) * scale
      dy = dy / 2 + ((next.y + other.y) / 2 - center.y) * scale
    }
    const units = (camera.right - camera.left) / (zoom * center.width)
    controls.target.addScaledVector(right, dx * units).addScaledVector(up, -dy * units)
    camera.position.copy(controls.target).add(viewOffset)
    controls.update()
  }
}
