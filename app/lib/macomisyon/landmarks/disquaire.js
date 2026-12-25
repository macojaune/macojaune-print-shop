import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** A whole record propped on the cornice. Even the grooves are static geometry. */
export function createRecordShopLandmark() {
  const group = new THREE.Group()
  group.name = 'disquaire'
  const parts = []
  function paint(part, tint) {
    part.deleteAttribute('uv')
    const color = new THREE.Color(tint)
    const colors = new THREE.BufferAttribute(new Float32Array(part.attributes.position.count * 3), 3)
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, color.r, color.g, color.b)
    part.setAttribute('color', colors)
    parts.push(part)
  }
  function box(w, h, d, x, y, z, tint, pitch = 0) {
    paint(new THREE.BoxGeometry(w, h, d).rotateX(pitch).translate(x, y, z), tint)
  }

  const teal = 0x08857b, coral = 0xf0482e, cream = 0xffe6ae, yellow = 0xffb914
  const ink = 0x101327, glass = 0x163741, wood = 0xbf6032
  box(7.4, .12, 3.4, 0, .06, 0, cream)
  box(6.6, 1.88, 2.35, 0, 1.06, -.32, teal)
  box(6.9, .18, 3.08, 0, 2, -.05, cream)
  box(7, .12, 3.14, 0, 2.14, -.05, teal)
  box(1.16, 1.58, .08, 0, .91, .88, cream)
  box(.96, 1.5, .08, 0, .87, .95, glass)
  box(.07, .35, .1, .34, .82, 1, yellow)

  // Street bins with colourful sleeves and a striped, folded awning.
  for (const side of [-1, 1]) {
    const x = side * 1.91
    box(2.28, 1.24, .08, x, 1, .88, cream)
    box(2.1, 1.06, .08, x, 1, .94, glass)
    box(2.2, .54, .58, x, .39, 1.24, wood)
    box(2.26, .12, .62, x, .64, 1.24, yellow)
    for (const [i, color] of [coral, cream, teal, yellow].entries()) {
      box(.46, .46, .06, x + side * (i - 1.5) * .52, .85, 1.25, color, -.25)
    }
  }
  for (let i = -5; i <= 5; i++) {
    const stripe = i % 2 ? coral : cream
    box(.6, .08, .9, i * .6, 1.74, 1.22, stripe, .45)
    box(.6, .16, .08, i * .6, 1.5, 1.6, stripe)
  }

  // Tip the face towards the elevated camera so the label stays round on a phone.
  function vinyl(part, tint) {
    paint(part.rotateX(-.4).rotateY(.15).translate(0, 5.35, -.05), tint)
  }
  vinyl(new THREE.CylinderGeometry(3.68, 3.68, .18, 40).rotateX(Math.PI / 2), ink)
  const ring = (inner, outer, tint, height = .1) => vinyl(new THREE.RingGeometry(inner, outer, 40).translate(0, 0, height), tint)
  for (const radius of [1.73, 2.21, 2.72, 3.23, 3.54]) ring(radius, radius + .045, 0x374159)
  for (const angle of [.85, .85 + Math.PI]) {
    vinyl(new THREE.RingGeometry(1.5, 3.47, 5, 1, angle, .33).translate(0, 0, .11), 0x475873)
    vinyl(new THREE.RingGeometry(1.5, 3.47, 3, 1, angle + .42, .1).translate(0, 0, .11), 0x75889b)
  }
  ring(1.17, 1.34, coral)
  ring(.22, 1.17, yellow)

  const shop = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 }))
  for (const part of parts) part.dispose()
  shop.castShadow = shop.receiveShadow = true
  group.add(shop)
  // Until the two silhouettes separate, keep the pin off the billboard to the north.
  return { group, minPixelsPerUnit: 4.2, hit: shop, occluder: shop, footprint: { width: 7.4, depth: 3.4 }, markerHeight: 10.1, labelOffset: 28, focusWidth: 17, focusHeight: 4.7 }
}
