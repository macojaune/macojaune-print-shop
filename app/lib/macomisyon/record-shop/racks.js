import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { binPosition } from './model.js'

const teak = 0xb66039, honey = 0xe89952, walnut = 0x6a372b
const paper = 0xffecc4, brass = 0xf9b428, coral = 0xdc4327, lagoon = 0x20766b, ink = 0x17313c
const tones = [coral, brass, 0x588d78, 0x367e92, 0xe18466, 0x654863]
const tilt = -.49

// Every printed square uses its release's cell, including copies on the wall.
export function setTile(geometry, index, columns = 6, rows = 4) {
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (index % columns + (i % 2 ? .99 : .01)) / columns,
      1 - (Math.floor(index / columns) + (i > 1 ? .99 : .01)) / rows)
  }
  uv.needsUpdate = true
}

function printSheet(parent, slots, texture, columns, rows) {
  if (!slots.length) return
  const parts = slots.map(({ x, y, z, index, size, height, pitch = 0, angle = 0 }) => {
    const cell = new THREE.PlaneGeometry(size, height || size)
    setTile(cell, index, columns, rows)
    return cell.rotateX(pitch).rotateY(angle).translate(x, y, z)
  })
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({ map: texture, alphaTest: .5 }))
  parts.forEach(part => part.dispose())
  parent.add(mesh)
  return mesh
}

function labels(releases) {
  const face = document.createElement('canvas')
  face.width = 1024
  face.height = 384
  const ctx = face.getContext('2d')
  ctx.fillStyle = '#ffefc9'
  ctx.fillRect(0, 0, face.width, face.height)
  ctx.textAlign = 'center'
  releases.forEach((item, i) => {
    const x = i % 4 * 256 + 128, y = Math.floor(i / 4) * 64
    ctx.fillStyle = '#142d2a'
    ctx.font = 'bold 24px "Space Grotesk", sans-serif'
    ctx.fillText(item.title, x, y + 28, 232)
    ctx.fillStyle = '#733722'
    ctx.font = 'bold 19px "Space Grotesk", sans-serif'
    ctx.fillText(item.artist, x, y + 52, 232)
  })
  const map = new THREE.CanvasTexture(face)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

// Read a single colour per thumbnail from the local sheet. No separate
// images are decoded for the copies stacked behind the front jacket.
function tintCopies(image, records, copies, covers) {
  const sample = document.createElement('canvas')
  sample.width = 6
  sample.height = 4
  const ctx = sample.getContext('2d')
  ctx.drawImage(image, 0, 0, 6, 4)
  const { data } = ctx.getImageData(0, 0, 6, 4)
  for (const { index } of covers) {
    const i = index * 4
    if (!data[i + 3]) continue
    const hue = new THREE.Color().setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, THREE.SRGBColorSpace)
    const light = hue.clone().lerp(new THREE.Color(paper), .44)
    for (let j = 0; j < copies; j++) {
      if (j % 4 !== 0) records.setColorAt(index * copies + j, j % 2 ? hue : light)
    }
  }
  records.instanceColor.needsUpdate = true
}

export function buildRacks(b, scene, shop, wall, invalidate) {
  const group = new THREE.Group()
  scene.add(group)
  const covers = [], tags = [], bins = []
  const copies = 18
  const records = new THREE.InstancedMesh(new THREE.BoxGeometry(1.21, 1.05, .052),
    new THREE.MeshStandardMaterial(), shop.releases.length * copies)
  const temp = new THREE.Object3D()
  records.receiveShadow = true
  group.add(records)
  for (const [index, item] of shop.releases.entries()) {
    const { x, z } = binPosition(index)
    const tint = tones[index % tones.length]
    const wood = index % 2 ? teak : 0xbc6c3e
    b.box([1.37, .64, 1.53], [x, .36, z], walnut)
    b.box([1.46, .52, 1.69], [x, .42, z], wood)
    b.box([1.49, .11, 1.78], [x, .68, z], honey)
    for (const dir of [-1, 1]) b.box([.075, .77, 1.74], [x + dir * .7, 1.03, z], teak)
    b.box([1.41, .83, .08], [x, 1.055, z - .84], walnut)
    b.box([1.41, .39, .1], [x, .86, z + .845], lagoon)
    b.box([1.45, .076, .14], [x, 1.04, z + .85], honey)
    b.box([1.15, .31, .06], [x, .856, z + .91], brass)
    tags.push({ x, y: .86, z: z + .949, size: 1.07, height: .263, index })
    for (let j = 0; j < copies; j++) {
      temp.position.set(x, 1.337 + .024 * Math.sin(j * 7 + index), z + .35 - .06 * j)
      temp.rotation.set(-.16, 0, .016 * Math.sin(j * 12))
      temp.updateMatrix()
      records.setMatrixAt(index * copies + j, temp.matrix)
      records.setColorAt(index * copies + j, new THREE.Color([ink, tint, paper, tint, walnut, paper][j % 6]))
    }
    b.box([1.26, 1.17, .044], [x, 1.38, z - .44], tint, [-.16, 0, 0])
    b.box([.47, .15, .046], [x + (index % 2 ? .36 : -.36), 2.005, z - .54], tint, [-.16, 0, 0])
    const sleeve = { x, y: 1.525, z: z + .54, size: 1.19, pitch: tilt, index }
    b.box([1.235, 1.235, .053], [x, sleeve.y, sleeve.z - .042], paper, [tilt, 0, 0])
    if (item.cover) covers.push(sleeve)
    bins.push(sleeve)
  }
  records.instanceMatrix.needsUpdate = true
  if (records.instanceColor) records.instanceColor.needsUpdate = true
  if (bins.length) {
    b.finish('racks', group)
    printSheet(group, tags, labels(shop.releases), 4, 6)
  }
  const image = new Image()
  let atlas
  if (shop.atlas && covers.length) {
    const map = new THREE.Texture(image)
    map.colorSpace = THREE.SRGBColorSpace
    const frames = wall.filter(({ index }) => shop.releases[index]?.cover)
    const squares = printSheet(group, covers.concat(frames), map, 6, 4)
    squares.visible = false
    image.onload = () => {
      tintCopies(image, records, copies, covers)
      atlas = map
      map.needsUpdate = true
      squares.visible = true
      invalidate()
    }
    image.src = shop.atlas
  }
  return { bins, group, get atlas() { return atlas }, stop() { image.onload = null; image.removeAttribute('src') } }
}
