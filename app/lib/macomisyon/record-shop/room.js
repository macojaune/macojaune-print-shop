// The counter and its contents share one static mesh. The sleeves visitors
// handle and the lights that respond to subscriptions are separate objects.
const walnut = 0x784132, teak = 0xac6540, honey = 0xde985c
const cream = 0xffe6b5, coral = 0xe9613f, ochre = 0xffb534
const lagoon = 0x348e86, petrol = 0x165552, ink = 0x1d2b31
const forward = [Math.PI / 2, 0, 0]

function cabinet(b) {
  // Recessed plinth, oak shelves and a continuous worktop, flush at y = 1.
  b.box([9.64, .1, 3.45], [0, .05, .6], walnut)
  b.box([9.96, .08, 3.76], [0, .14, .65], teak)
  b.box([9.96, .7, 3], [0, .53, .28], 0x482d29)
  b.box([10, .12, 3.8], [0, .94, .65], 0xd78e55)
  b.box([9.98, .04, .08], [0, .86, 2.49], walnut)
  for (let i = 0; i <= 7; i++) b.box([.14, .7, .76], [-4.9 + i * 1.4, .53, 2.16], teak)

  const spines = [cream, 0xba5237, ink, 0xe0c491, 0x833a2d, honey, petrol, lagoon, ink, ochre, 0xd17850, cream, walnut]
  for (let slot = -3; slot <= 3; slot++) {
    const x = slot * 1.4
    if (slot === 0) {
      for (const y of [.35, .68]) {
        b.box([1.23, .3, .64], [0, y, 2.12], coral)
        b.box([.44, .08, .08], [0, y + .02, 2.47], walnut)
        b.box([.4, .06, .04], [0, y + .02, 2.52], cream)
      }
    } else if (Math.abs(slot) === 2) {
      // Stacks of LPs lying flat between the upright rows.
      for (let i = 0; i < 7; i++) b.box([1.1, .074, .62], [x + .04 * Math.sin(i * 5), .22 + i * .075, 2.1], spines[i + slot + 2])
    } else {
      for (let i = 0; i < 17; i++) {
        const height = .57 + .035 * Math.sin(2 * i + slot)
        const lean = i < 14 ? 0 : -.14
        b.box([.063, height, .62], [x - .58 + i * .068 - lean * .3, .18 + height / 2, 2.1 + .03 * Math.cos(i)], spines[(i + 4 * (slot + 3)) % spines.length], [0, 0, lean])
      }
    }
  }
}

function loudspeaker(b, x) {
  b.box([1.55, 3.06, .96], [x, 2.6, -1.95], teak)
  b.box([1.44, 2.93, .05], [x, 2.6, -1.465], walnut)
  b.box([1.34, 2.82, .05], [x, 2.6, -1.43], ink)
  // Brass trim around the two paper cones and a recessed bass port.
  for (const [y, size] of [[2.03, 1.17], [3.19, .75]]) {
    for (const [ratio, z, tint] of [[1, -1.4, honey], [.9, -1.38, 0x111921], [.73, -1.36, 0x47535a], [.4, -1.34, 0x27323c], [.29, -1.31, 0x151f26]]) {
      b.round([size * ratio, .045, size * ratio], [x, y, z], tint, forward)
    }
  }
  b.box([.76, .12, .04], [x, 3.8, -1.4], 0x0d1419)
  b.box([.28, .065, .035], [x, 1.32, -1.4], cream)
}

function corner(b, side) {
  const x = side * 4.77
  // Louvered return and the enamel pendant hanging off its lintel.
  b.box([.14, 5, 1.32], [5.33 * side, 2.5, -2.04], petrol)
  b.box([.18, 5, .15], [5.3 * side, 2.5, -1.4], teak)
  b.box([1, 3.65, .1], [x, 2.91, -2.35], 0x246e65)
  for (let i = 0; i < 15; i++) b.box([.92, .16, .15], [x, 1.17 + i * .24, -2.26], 0x65b7a3, [.4, 0, 0])
  b.box([1.05, .13, 1.05], [x, 4.91, -1.92], honey)
  b.round([.035, .56, .035], [x, 4.59, -1.72], ink)
  b.round([.21, .16, .21], [x, 4.33, -1.72], walnut)
  b.cone([.84, .33, .84], [x, 4.1, -1.72], coral, [0, 0, Math.PI])
  b.round([.8, .055, .8], [x, 3.93, -1.72], ochre)
  b.ball([.27, .3, .27], [x, 3.9, -1.72], 0xfff2ce)

  b.cone([.8, .68, .8], [x, 1.41, -1.83], coral)
  b.round([.84, .13, .84], [x, 1.74, -1.83], honey)
  b.round([.7, .04, .7], [x, 1.82, -1.83], walnut)
  for (const [tilt, length, tint] of [[-.16, 1.65, 0x5c9748], [.37, 1.23, 0x9dab42], [-.56, 1.05, 0x357253], [.62, .83, 0x4c8b49], [.06, 1.08, 0x80b74f]]) {
    b.ball([.32, length, .22], [x - side * Math.sin(tilt) * length * .42, 1.8 + length * .4, -1.8 + .17 * Math.cos(length * 6)], tint, [.12, 0, side * tilt])
  }
}

function receiver(b) {
  // A pair of amber VU meters behind glass, surrounded by horizontal fins.
  b.box([4.97, .14, .94], [0, 1.68, -1.9], walnut)
  b.box([4.52, .9, .8], [0, 2.2, -1.93], teak)
  b.box([4.33, .78, .08], [0, 2.2, -1.5], 0xe2be87)
  for (const side of [-1, 1]) {
    const x = side * .56
    b.box([1.03, .52, .07], [x, 2.23, -1.44], ink)
    b.box([.88, .37, .04], [x, 2.23, -1.39], ochre)
    for (let i = -3; i <= 3; i++) b.box([.026, .08, .02], [x + i * .11, 2.35, -1.36], walnut)
    b.box([.027, .27, .03], [x + .06 * side, 2.17, -1.34], ink, [0, 0, -.5 * side])
    for (let i = 0; i < 4; i++) b.box([.25, .04, .045], [1.32 * side, 2.05 + i * .11, -1.45], walnut)
    b.round([.51, .12, .51], [1.8 * side, 2.2, -1.42], ink, forward)
    b.round([.4, .1, .4], [1.8 * side, 2.2, -1.34], cream, forward)
    b.box([.045, .15, .02], [1.8 * side, 2.3, -1.28], walnut)
  }
}

export function buildShopRoom(b, scene) {
  b.box([10.4, .26, 5.05], [0, -.33, 0], walnut)
  b.box([10.68, .13, 5.29], [0, -.185, 0], cream)
  b.box([10.8, .12, 5.4], [0, -.06, 0], teak)
  b.box([10.78, 4.87, .25], [0, 2.435, -2.5], lagoon)
  for (let i = 1; i < 16; i++) b.box([10.56, .024, .022], [0, i * .31, -2.37], 0x24786f)
  b.box([10.8, .13, .37], [0, 4.935, -2.5], walnut)
  b.box([10.53, .08, .055], [0, 4.82, -2.34], cream)
  b.box([10.47, 1.07, 1.1], [0, .535, -1.82], walnut)
  for (const side of [-1, 1]) {
    loudspeaker(b, side * 3.48)
    corner(b, side)
  }
  receiver(b)
  cabinet(b)
  return b.finish('room', scene)
}
