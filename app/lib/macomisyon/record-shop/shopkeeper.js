import * as THREE from 'three'

const skin = 0x9b5435, cheek = 0xb66940, hair = 0x271e27
const shirt = 0xf8a923, cream = 0xfff3cf, teal = 0x12665c, gold = 0xffd054

function body(b, group) {
  for (const side of [-1, 1]) {
    b.round([.29, .87, .34], [side * .2, .56, 0], 0x263646)
    b.box([.32, .16, .45], [side * .2, .08, .045], hair)
  }
  b.round([.83, .67, .5], [0, 1.24, 0], shirt)
  b.ball([.9, .34, .51], [0, 1.53, 0], shirt)
  b.round([.32, .31, .31], [0, 1.73, 0], skin)
  b.box([.19, .62, .035], [0, 1.29, .241], cream)
  for (const side of [-1, 1]) {
    b.box([.14, .26, .07], [side * .153, 1.56, .216], 0xffd266, [-.23, 0, side * -.5])
    // Paired leaves on the open shirt and short sleeves.
    for (const [px, y, z] of [[.23, 1.18, .211], [.26, 1.39, .194], [.45, 1.52, .22]]) {
      for (const angle of [-.65, .65]) {
        b.box([.046, .101, .025], [side * px - angle * .054, y, z], angle < 0 ? teal : 0xe55332, [0, side * .36, angle])
      }
    }
    b.rod([side * .36, 1.56, 0], [side * .51, 1.38, .2], .32, shirt)
    b.rod([side * .49, 1.4, .18], [side * .52, 1.36, .23], .33, cream)
    b.ball([.21, .21, .21], [side * .52, 1.36, .23], skin)
  }
  b.rod([.52, 1.36, .23], [.32, 1.35, .59], .17, skin)
  b.rod([.38, 1.35, .49], [.34, 1.35, .55], .2, teal)
  b.ball([.23, .15, .26], [.29, 1.335, .63], skin)
  b.ball([.1, .1, .15], [.19, 1.344, .61], cheek)
  b.finish('shopkeeper-body', group)
}

function face(b, group) {
  b.ball([.76, .78, .7], [0, 0, 0], skin)
  b.ball([.57, .33, .53], [0, -.206, .042], 0x462728)
  b.ball([.85, .56, .77], [0, .235, -.056], hair)
  for (const side of [-1, 1]) {
    for (const [x, y, z, size] of [[.35, .235, .006, .274], [.248, .355, .155, .295], [.098, .415, .113, .32]]) {
      b.ball([size, size, size], [side * x, y, z], hair)
    }
    b.ball([.14, .19, .135], [side * .361, -.029, .016], cheek)
    b.ball([.052, .052, .052], [side * .388, -.082, .076], gold)
    b.ball([.094, .123, .062], [side * .151, .023, .315], 0x211920)
    b.ball([.027, .027, .027], [side * .151 + .012, .043, .343], cream)
    b.rod([side * .093, .128, .325], [side * .213, .118, .273], .038, hair)
    b.rod([0, -.185, .313], [side * .115, -.146, .315], .038, cream)
  }
  b.ball([.114, .089, .092], [0, -.056, .346], cheek)
  const head = b.finish('shopkeeper-head', group)
  head.position.set(0, 2.06, .016)
  return head
}

function wavingHand(b, group) {
  // Local origin at the elbow. The palm lies flat on the counter at rest.
  b.round([.173, .37, .173], [0, .18, 0], skin)
  b.round([.201, .054, .201], [0, .306, 0], gold)
  b.ball([.235, .238, .137], [0, .435, 0], skin)
  b.ball([.088, .171, .095], [-.116, .437, .02], cheek, [0, 0, .57])
  for (const [i, length] of [.156, .18, .165, .132].entries()) {
    b.ball([.058, length, .073], [(i - 1.5) * .056, .475 + length / 2, 0], skin, [0, 0, (1.5 - i) * .085])
  }
  const hand = b.finish('shopkeeper-hand', group)
  hand.position.set(-.52, 1.36, .23)
  return hand
}

export function shopkeeper(b, scene, x, z) {
  const group = new THREE.Group()
  group.name = 'shopkeeper'
  group.position.set(x, 0, z)
  scene.add(group)
  body(b, group)
  const head = face(b, group), hand = wavingHand(b, group)
  function greet(t) {
    const lift = t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t) ** 2
    head.rotation.set(-.35 + lift * .13, .2, -.045 + lift * .135)
    hand.rotation.set(1.57 - lift * 1.49, 0, lift * (.34 + .23 * Math.sin(6 * Math.PI * t)))
  }
  greet(0)
  return { group, greet }
}
