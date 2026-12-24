import * as THREE from 'three'

const black = 0x18202d, dark = 0x273945, mint = 0x80cec0, coral = 0xea5637
const paper = 0xffebc8, brass = 0xf6b33c, walnut = 0x6a362d

function lettering(parent, w, h, x, y, z) {
  const face = document.createElement('canvas')
  face.width = 512
  face.height = 160
  const map = new THREE.CanvasTexture(face)
  map.colorSpace = THREE.SRGBColorSpace
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }))
  sign.position.set(x, y, z)
  parent.add(sign)
  return draw => {
    draw(face.getContext('2d'))
    map.needsUpdate = true
  }
}

// A string of lamps fills from left to right with the newsletter. No gauge
// at all for unknown counts, and the lettering lights up only at the goal.
export function shopSign(b, scene, title) {
  b.box([5.27, 1.75, .21], [0, 3.92, -2.22], walnut)
  b.box([5.18, 1.67, .06], [0, 3.92, -2.08], brass)
  b.finish('marquee', scene)
  const paint = lettering(scene, 5.07, 1.56, 0, 3.92, -2.035)
  return progress => paint(ctx => {
    ctx.fillStyle = progress === 1 ? '#b43621' : '#17363c'
    ctx.fillRect(0, 0, 512, 160)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '104px Tanker, sans-serif'
    ctx.fillStyle = progress === 1 ? '#fffbc2' : '#ffcf43'
    ctx.fillText(title, 256, progress === null ? 87 : 75, 468)
    if (progress === null) return
    for (let i = 0; i < 25; i++) {
      const lit = i < Math.floor(progress * 25)
      ctx.fillStyle = lit ? '#fff6a2' : '#617575'
      ctx.shadowBlur = lit ? 11 : 0
      ctx.shadowColor = '#ffcb35'
      ctx.beginPath()
      ctx.arc(28 + i * 19, 134, 5, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.shadowBlur = 0
  })
}

export function bins(b, scene) {
  // A low lip leaves the sleeve visible. Two rows of records behind it.
  for (const x of [-4.72, -.2]) b.box([.12, .78, 3.31], [x, 1.4, .62], walnut)
  for (let i = 0; i < 10; i++) {
    for (const x of [-3.53, -1.38]) {
      const color = [brass, dark, mint, coral, paper][(i + (x < -2 ? 0 : 2)) % 5]
      b.box([2.07, 2.14, .065], [x, 2.09, -.76 + i * .12], color, [-.23, 0, 0])
    }
  }
  b.box([4.62, .55, .13], [-2.46, 1.29, 2.23], 0xbb4c32)
  b.box([4.64, .09, .16], [-2.46, 1.6, 2.22], 0xff8857)
  for (const x of [-4.61, -.31]) b.round([.09, .03, .09], [x, 1.34, 2.31], brass, [Math.PI / 2, 0, 0])
  b.finish('crates', scene)
  const paint = lettering(scene, 1.98, .46, -2.46, 1.3, 2.305)
  paint(ctx => {
    ctx.fillStyle = '#ffedca'
    ctx.fillRect(0, 0, 512, 160)
    ctx.textAlign = 'center'
    ctx.font = '126px Tanker, sans-serif'
    ctx.fillStyle = '#17363c'
    ctx.fillText('Nouveautés', 256, 124, 452)
  })
}

export function turntable(b, scene) {
  const deck = new THREE.Group()
  deck.position.set(2.42, 1.58, .62)
  deck.rotation.x = .18
  scene.add(deck)
  const x = -.34
  b.box([4.61, .48, 3.47], [0, -.19, 0], walnut)
  b.box([4.57, .15, 3.4], [0, .09, 0], mint)
  b.box([4.43, .04, 3.27], [0, .17, 0], 0xffe6b5)
  b.box([.6, .12, .025], [1.73, -.16, 1.74], brass)
  for (const [px, size] of [[-2, .22], [1.52, .22], [1.97, .35]]) {
    b.round([size, .16, size], [px, .26, 1.37], dark)
    b.round([size * .9, .035, size * .9], [px, .36, 1.37], px < 0 ? coral : paper)
  }
  for (const [diameter, y, tint] of [[3.17, .24, black], [3.1, .32, 0xd3caa5], [2.97, .39, dark], [2.74, .41, 0x47535a], [2.49, .425, dark], [.74, .44, black], [.1, .49, paper]]) {
    b.round([diameter, .08, diameter], [x, y, 0], tint)
  }
  b.round([.49, .37, .49], [1.79, .37, -1.05], dark)
  b.round([.36, .12, .36], [1.79, .59, -1.05], brass)
  b.finish('turntable', deck)
  const arm = new THREE.Group()
  arm.position.set(1.79, .64, -1.05)
  deck.add(arm)
  b.rod([0, 0, -.37], [0, 0, 1.65], .093, black)
  b.rod([0, .03, 0], [0, .03, 1.65], .07, 0xb7d2c9)
  b.rod([0, 0, 1.65], [-.3, -.02, 1.96], .085, black)
  b.box([.23, .16, .4], [-.3, 0, 1.96], coral, [0, -.7, 0])
  b.box([.27, .23, .37], [0, 0, -.26], dark)
  b.finish('needle', arm)

  const disc = new THREE.Group()
  deck.add(disc)
  disc.visible = false
  function layer(geometry, tint, height) {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: tint }))
    mesh.position.y = height
    disc.add(mesh)
    return mesh
  }
  layer(new THREE.CylinderGeometry(1.47, 1.47, .06, 64), 0x101324, 0)
  function ring(radius, width, tint, angle = 0, length = 2 * Math.PI) {
    const shape = new THREE.RingGeometry(radius, radius + width, 64, 1, angle, length)
    return layer(shape.rotateX(-Math.PI / 2), tint, .035)
  }
  for (const radius of [.64, .87, 1.06, 1.24, 1.39]) ring(radius, .017, 0x364052)
  for (const start of [.52, .52 + Math.PI]) {
    ring(.56, .87, 0x465161, start, .29)
    ring(.56, .87, 0x33404e, start + .36, .08)
  }
  ring(.41, .105, brass)
  const label = layer(new THREE.CircleGeometry(.435, 36).rotateX(-Math.PI / 2), coral, .04)
  layer(new THREE.CylinderGeometry(.056, .056, .14, 10), paper, .045)
  return { arm, disc, label }
}
