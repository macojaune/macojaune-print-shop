import * as THREE from 'three'
import { shopkeeper } from './shopkeeper.js'
import { shopSign, turntable } from './fixtures.js'

const teak = 0xb7643b, walnut = 0x653328, honey = 0xe9a359, ink = 0x191d2b
const gold = 0xffb629, paper = 0xffebc3, coral = 0xe84e30, aqua = 0x6ab6a0
const lagoon = 0x267d75, petrol = 0x103f43, front = [Math.PI / 2, 0, 0]

function building(b) {
  // Deep cutaway. Leave the entrance and the side facing the camera open.
  b.box([13.58, .34, 13.55], [0, -.32, .85], walnut)
  b.box([13.68, .14, 13.67], [0, -.136, .85], teak)
  for (let i = 0; i < 22; i++) {
    for (let j = 0; j < 5; j++) {
      const part = j === 0 ? 1 + i % 3 : j === 4 ? 3 - i % 3 : 3.2
      const x = j ? 1 + i % 3 + (j - 1) * 3.2 : 0
      b.box([part - .018, .075, .598], [-6.8 + x + part / 2, -.037, -5.57 + .61 * i],
        [0xe8a96d, 0xeab976, 0xf2bb80, 0xe8af78, 0xe6a66b][(i * 3 + j * 2 + i * j) % 5])
    }
  }
  b.box([13.55, 5.18, .24], [0, 2.59, -5.72], lagoon)
  b.box([13.32, 1.12, .09], [0, .56, -5.56], petrol)
  b.box([13.4, .11, .13], [0, 1.15, -5.54], honey)
  for (const [y, color] of [[5.2, walnut], [5.06, honey], [4.94, paper]]) {
    b.box([13.66, .13, .36], [0, y, -5.72], color)
  }
  b.box([.23, 5.17, 8.76], [-6.65, 2.585, -1.32], 0xd86a42)
  for (const y of [5.2, .14]) b.box([.32, .16, 8.94], [-6.65, y, -1.31], walnut)
  b.box([.32, .11, 8.77], [-6.65, 5.065, -1.31], honey)
  for (const z of [-5.47, 3]) b.box([.35, 5.13, .24], [-6.6, 2.565, z], teak)
  for (const [z, length, h] of [[-4.47, 2.44, 4.2], [-2.9, .74, 2.75], [-2.19, .68, 1.45]]) {
    b.box([.23, h, length], [6.64, h / 2, z], petrol)
    b.box([.33, .13, length], [6.64, h, z], honey)
  }
  for (const side of [-1, 1]) b.box([.14, .14, 13.4], [side * 6.72, .03, .86], walnut)
  b.box([13.6, .14, .14], [0, .03, 7.55], walnut)

  // A woven runner between the tables.
  for (const [w, l, y, color] of [[1.86, 8.22, .02, coral], [1.71, 8.1, .034, gold], [1.61, 8, .048, petrol]]) {
    b.box([w, .018, l], [0, y, 3.32], color)
  }
  for (let i = 0; i < 7; i++) {
    const z = i * 1.1 + .03
    for (const [r, y, color] of [[.72, .064, aqua], [.57, .076, petrol], [.39, .088, paper], [.25, .1, coral]]) {
      b.box([r, .015, r], [0, y, z], color, [0, Math.PI / 4, 0])
    }
    for (const x of [-.65, .65]) b.box([.07, .024, .67], [x, .06, z], gold)
  }
}

function plant(b, x, z, size = 1) {
  b.cone([.84 * size, .68 * size, .84 * size], [x, .34 * size, z], 0xc3462e)
  b.round([.86 * size, .13 * size, .86 * size], [x, .68 * size, z], honey)
  b.round([.76 * size, .05 * size, .76 * size], [x, .75 * size, z], walnut)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, h = (1 + i % 4 * .37) * size
    const radius = (.93 - .19 * (i % 4)) * size
    const dx = radius * Math.cos(a), dz = radius * Math.sin(a)
    const start = [x, size * .72, z], end = [x + dx, size * .72 + h, z + dz]
    b.rod(start, end, .043 * size, 0x23533a)
    b.ball([.36 * size, h * .65, .21 * size], [x + dx * .8, size * .72 + h * .78, z + dz * .8],
      [0x659b38, 0x30774b, 0x8db93e, 0x388557][i % 4], [Math.sin(a) * .75, .1, -Math.cos(a) * .75])
  }
}

function pendant(b, x, z) {
  b.rod([x, 5.07, -5.64], [x, 5.07, z], .06, ink)
  b.round([.05, 1.05, .05], [x, 4.56, z], ink)
  b.round([.26, .2, .26], [x, 4.04, z], walnut)
  b.cone([.99, .42, .99], [x, 3.78, z], coral, [0, 0, Math.PI])
  b.round([1, .075, 1], [x, 3.56, z], gold)
  b.ball([.41, .4, .41], [x, 3.53, z], paper)
}

function wallRecord(b, x, y, z, size, tint, side = false) {
  const facing = side ? [0, 0, -Math.PI / 2] : front
  for (const [r, depth, color] of [[1, .015, 0x111320], [.93, .051, 0x353544], [.89, .055, ink], [.64, .059, 0x393746], [.61, .063, 0x121524], [.42, .07, tint], [.1, .079, paper]]) {
    b.round([r * size, .05, r * size], [x + (side ? depth : 0), y, z + (side ? 0 : depth)], color, facing)
  }
}

function gallery(b, sleeves) {
  // Large records, sleeves and rails on the two walls. The sleeves use the
  // same thumbnail sheet as the bins, so the walls cost no further requests.
  for (let row = 0; row < 2; row++) {
    const y = 4.08 - row * 1.55
    b.box([6.56, .11, .29], [3.15, y - .74, -5.44], teak)
    for (let i = 0; i < 4; i++) {
      const x = .79 + i * 1.56
      if ((i + row) % 2) {
        b.box([1.37, 1.37, .1], [x, y, -5.51], paper)
        sleeves.push({ x, y, z: -5.444, size: 1.28, index: 3 * i + row })
      } else wallRecord(b, x, y, -5.57, 1.43, [gold, coral, aqua, gold][i])
    }
    for (let i = 0; i < 5; i++) {
      const z = -4.5 + 1.61 * i
      if (i === 3 && !row) {
        poster(b, -6.46, y, z)
      } else if ((i + row) % 2) {
        b.box([.1, 1.44, 1.44], [-6.46, y, z], paper)
        sleeves.push({ x: -6.397, y, z, size: 1.36, index: 8 + 2 * i + row, angle: Math.PI / 2 })
      } else wallRecord(b, -6.51, y, z, 1.43, [gold, coral, aqua][i % 3], true)
    }
    b.box([.3, .11, 8.16], [-6.37, y - .75, -1.31], honey)
  }
  wallRecord(b, -5.77, 3.86, -5.55, 1.26, coral)
  for (let i = 0; i < 4; i++) wallRecord(b, -4.74 + i * 1.25, 2.5, -5.55, .97, [aqua, gold, coral, paper][i])
}

function parcels(b, x, z) {
  // A freshly delivered carton and the tape across its lid.
  for (let i = 0; i < 2; i++) {
    const y = .33 + i * .66
    b.box([.98, .65, .95], [x, y, z], i ? 0xd39452 : 0xb77642)
    b.box([1, .055, .96], [x, y + .298, z], 0xe7a863)
    b.box([.18, .088, .98], [x, y + .29, z], paper)
    b.box([.18, .21, .03], [x, y + .21, z + .48], paper)
    b.box([.36, .12, .015], [x + .19, y - .12, z + .49], walnut)
  }
}

function poster(b, x, y, z) {
  // Screen-printed sunset and sea, no invented artist or release.
  b.box([.07, 1.46, 1.23], [x, y, z], paper)
  b.box([.07, 1.32, 1.09], [x + .02, y, z], 0xef6542)
  b.round([.8, .03, .8], [x + .06, y + .14, z], gold, [0, 0, -Math.PI / 2])
  for (let j = 0; j < 5; j++) {
    b.box([.02, .13, 1.09], [x + .085, y - j * .13 - .075, z], [petrol, aqua, lagoon, petrol, lagoon][j])
    b.box([.03, .036, .58 - .09 * j], [x + .09, y - j * .13 - .075, z + .05 * Math.sin(j * 3)], paper)
  }
}

function checkout(b, scene) {
  b.box([4.96, 1.13, 1.25], [-3.04, .57, -3.27], walnut)
  for (let i = 0; i < 24; i++) b.box([.17, .99, .08], [-5.34 + .2 * i, .61, -2.63], i % 2 ? honey : 0xc27143)
  b.box([5.19, .13, 1.44], [-3.04, 1.195, -3.27], paper)
  b.box([5.18, .08, 1.43], [-3.04, 1.1, -3.27], teak)
  b.box([1.57, .92, .1], [-3.04, .61, -2.53], petrol)
  wallRecord(b, -3.04, .61, -2.47, .81, gold)
  // Register, customer display and a short pile of bags.
  b.box([.97, .21, .71], [-1.35, 1.365, -3.26], ink)
  b.box([.94, .12, .74], [-1.35, 1.405, -3.26], aqua)
  b.box([.81, .4, .53], [-1.35, 1.65, -3.18], 0xc5c1a8, [-.23, 0, 0])
  b.box([.78, .36, .12], [-1.35, 1.93, -3.05], ink)
  b.box([.62, .2, .04], [-1.35, 1.94, -2.98], aqua)
  for (let i = 0; i < 4; i++) b.box([.98, .055, .71], [-4.84, 1.29 + .06 * i, -3.15], [coral, paper, petrol, gold][i], [0, i * .09, 0])
  return b.finish('checkout', scene)
}

function listeningBooth(b, scene) {
  b.box([4.93, 1.14, 1.84], [3.46, .57, -4.17], walnut)
  b.box([5.09, .11, 1.99], [3.46, 1.18, -4.17], honey)
  for (const x of [1.64, 5.28]) {
    b.box([1.11, 1.97, .83], [x, 2.22, -4.11], teak)
    b.box([1.03, 1.88, .08], [x, 2.22, -3.68], ink)
    for (const [y, radius] of [[1.86, .86], [2.77, .57]]) {
      for (const [size, z, color] of [[1, -3.63, honey], [.9, -3.61, 0x0b121b], [.73, -3.59, 0x464d57], [.4, -3.57, ink]]) {
        b.round([radius * size, .05, radius * size], [x, y, z], color, front)
      }
    }
    b.box([1.04, .81, .11], [x, .63, -3.23], 0xa65534)
    b.box([.27, .075, .05], [x, .86, -3.16], gold)
  }
  for (let i = 0; i < 2; i++) {
    const y = .4 + i * .45
    b.box([2.35, .39, .095], [3.46, y, -3.22], i ? paper : petrol)
    for (const x of [2.51, 4.41]) b.round([.23, .075, .23], [x, y, -3.14], i ? ink : honey, front)
    for (let j = 0; j < 10; j++) b.box([.075, .11, .03], [2.92 + j * .12, y, -3.15], j % 3 ? aqua : coral)
  }
  // Cushions and headband hanging from a freestanding hook.
  b.rod([2.73, 1.27, -4.82], [2.73, 2.77, -4.82], .06, ink)
  b.rod([2.73, 2.77, -4.82], [2.73, 2.77, -4.29], .07, ink)
  for (let i = 0; i < 10; i++) {
    const point = n => [2.73 + .41 * Math.cos(n * .314), 2.34 + .48 * Math.sin(n * .314), -4.33]
    b.rod(point(i), point(i + 1), .104, gold)
  }
  for (const dir of [-1, 1]) {
    b.ball([.32, .57, .41], [2.73 + dir * .4, 2.25, -4.33], ink)
    b.ball([.14, .44, .36], [2.73 + dir * .54, 2.25, -4.33], gold)
  }
  const cabinet = b.finish('listening-booth', scene)
  const deck = new THREE.Group()
  deck.position.set(3.49, 1.42, -4.14)
  deck.scale.setScalar(.52)
  scene.add(deck)
  return { cabinet, deck, ...turntable(b, deck) }
}

export function buildShopRoom(b, scene, title) {
  const sleeves = []
  building(b)
  gallery(b, sleeves)
  for (const x of [-5.8, .15, 5.97]) pendant(b, x, -3.91)
  plant(b, -5.92, -1.76, 1.14)
  plant(b, .26, -4.34, .94)
  plant(b, 6.06, 5.16, .87)
  plant(b, -5.93, 4.57, .74)
  parcels(b, 5.98, -.7)
  parcels(b, -5.95, 1.33)
  b.finish('walls', scene)
  const counter = checkout(b, scene)
  const keeper = shopkeeper(b, scene, -3.21, -4.25)
  const booth = listeningBooth(b, scene)
  const sign = shopSign(b, scene, title)
  return { counter, keeper, booth, sign, sleeves }
}
