import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const ink = '#241047', paper = '#FFF6E6', sun = '#FFD79B', orange = '#F2994A', rose = '#D44F70', violet = '#7A2B8E'
const size = 768, billboardHeight = 576, tile = 152

// A single opaque print sheet. The five small designs are fictional and unbranded.
function printSheet() {
  const canvas = globalThis.document?.createElement('canvas')
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  if (!canvas) return texture
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const rect = (color, ...bounds) => { ctx.fillStyle = color; ctx.fillRect(...bounds) }
  const disc = (color, x, y, radius) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
  }
  rect(sun, 0, 0, size, size)
  // Ordered dither across the diagonals, without random noise or a per-frame redraw.
  const threshold = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
  for (let y = 0; y < 144; y++) for (let x = 0; x < 192; x++) {
    if (threshold[(y % 4) * 4 + x % 4] < 6 + 5 * Math.sin((x + y) / 12)) rect(orange, x * 4, y * 4, 4, 4)
  }
  function band(text, x, y, width, height, angle, color, letters) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    rect(ink, -width / 2 - 6, -height / 2 - 6, width + 23, height + 23)
    rect(color, -width / 2, -height / 2, width, height)
    ctx.fillStyle = ctx.strokeStyle = letters
    ctx.font = '900 100px "Arial Black", system-ui, sans-serif'
    const metrics = ctx.measureText(text)
    ctx.scale((width - 40) / metrics.width, (height - 36) / (metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent))
    ctx.textAlign = 'center'
    ctx.lineWidth = 3
    const baseline = (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2
    ctx.strokeText(text, 0, baseline)
    ctx.fillText(text, 0, baseline)
    ctx.restore()
  }
  for (const [x, y, angle] of [[66, 122, -.24], [658, 108, .33], [712, 480, -.35]]) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    for (let i = 0; i < 4; i++) {
      rect(ink, -11, -48, 22, 96)
      rect(rose, -6, -43, 12, 86)
      ctx.rotate(Math.PI / 4)
    }
    ctx.restore()
  }
  band('I bon', 332, 132, 438, 157, -.065, violet, sun)
  band('konsa ?', 384, 285, 636, 165, -.065, violet, sun)
  band('Slop ou Pwòp', 385, 463, 592, 108, .035, paper, ink)
  for (const [i, color] of [rose, violet, orange, ink, sun].entries()) {
    ctx.save()
    ctx.translate(i * tile + tile / 2, billboardHeight + 96)
    rect(paper, -76, -96, tile, 192)
    rect(ink, -71, -91, 142, 182)
    rect(color, -65, -85, 130, 170)
    if (i === 0) {
      for (const [r, fill] of [[57, ink], [26, sun], [14, rose], [5, ink]]) disc(fill, 0, -9, r)
    } else if (i === 1) {
      disc(orange, 0, -12, 53)
      for (let y = -10; y < 47; y += 14) rect(violet, -56, y, 112, 6)
    } else if (i === 2) {
      for (let j = 0; j < 8; j++) {
        disc(rose, 0, -35, 22)
        ctx.rotate(Math.PI / 4)
      }
      disc(ink, 0, 0, 22)
      disc(sun, 0, 0, 13)
    } else if (i === 3) {
      ctx.fillStyle = sun
      ctx.fill(new Path2D('M 4 -70 L -48 3 H -9 L -26 59 L 52 -21 H 12 L 39 -70 Z'))
    } else {
      disc(paper, 0, -8, 58)
      disc(orange, 0, -8, 51)
      ctx.translate(0, -8)
      for (let j = 0; j < 4; j++) {
        rect(paper, -3, -54, 6, 108)
        ctx.rotate(Math.PI / 4)
      }
    }
    ctx.rotate(-.08)
    rect(i === 3 ? rose : ink, -60, 53, 105, 19)
    rect(paper, -55, 58, 68, 6)
    ctx.restore()
  }
  return texture
}

export function createSlopLandmark() {
  const group = new THREE.Group()
  group.name = 'slop-ou-pwop'
  const frame = [], prints = []
  function beam(w, h, d, x, y, z, tint) {
    const part = new THREE.BoxGeometry(w, h, d).translate(x, y, z)
    const color = new THREE.Color(tint)
    const colors = new THREE.BufferAttribute(new Float32Array(part.attributes.position.count * 3), 3)
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, color.r, color.g, color.b)
    part.setAttribute('color', colors)
    frame.push(part)
  }
  function sheet(w, h, x, y, z, angle, u, v, sw, sh) {
    const plane = new THREE.PlaneGeometry(w, h).rotateZ(angle).translate(x, y, z)
    const uv = plane.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (u + 2 + uv.getX(i) * (sw - 4)) / size, 1 - (v + 2 + (1 - uv.getY(i)) * (sh - 4)) / size)
    }
    prints.push(plane)
  }

  const steel = 0x343448, zinc = 0x778383
  beam(1.5, .025, .3, 0, .0125, 0, 0xcfc6ad)
  // Two uprights, a framed 4:3 board and a pair of unlit overhanging lamps.
  // The board spans the whole wall and stands clear of it, readable from afar.
  for (const x of [-.48, .48]) {
    beam(.14, .09, .14, x, .065, -.077, zinc)
    beam(.07, 1.46, .064, x, .755, -.077, steel)
    beam(.018, .02, .226, x, 1.531, .012, steel)
    beam(.18, .032, .046, x, 1.527, .11, steel)
    beam(.15, .012, .032, x, 1.506, .11, paper)
  }
  beam(1.484, 1.119, .057, 0, .9325, -.016, ink)
  beam(1.5, .018, .082, 0, 1.499, -.016, zinc)
  beam(1.5, .018, .082, 0, .366, -.016, steel)
  sheet(1.44, 1.08, 0, .9325, .016, 0, 0, 0, size, billboardHeight)

  beam(1.484, .262, .032, 0, .156, .088, steel)
  beam(1.49, .016, .052, 0, .287, .088, zinc)
  for (let i = -10; i <= 10; i++) beam(.009, .25, .01, i * .072, .153, .107, zinc)
  // Separate, slightly crooked sheets are batched together for a single draw.
  const posters = [0, 1, 2, 3, 4, 1, 0, 4, 3, 2]
  posters.forEach((art, i) => {
    sheet(.138, .207, (i - 4.5) * .145, .153 + .007 * Math.sin(i * 4), .116 + (i % 2) * .003, .064 * Math.cos(i * 5), art * tile, billboardHeight, tile, 192)
  })

  const structure = new THREE.Mesh(mergeGeometries(frame), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }))
  structure.castShadow = structure.receiveShadow = true
  const artwork = new THREE.Mesh(mergeGeometries(prints), new THREE.MeshBasicMaterial({ map: printSheet(), toneMapped: false }))
  group.add(structure, artwork)
  for (const part of [...frame, ...prints]) part.dispose()
  return { group, occluder: structure, footprint: { width: 1.5, depth: .3 }, markerHeight: 1.6, labelOffset: 16, focusWidth: 17, focusHeight: .75 }
}
