import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { tileTerrain } from './jarry-terrain-tiles.js'

test('tiles retain whole triangles, smooth normals, layer order, colours and shadow flags', () => {
  // Two faces sharing an edge, with centroids on opposite sides of X = 0.
  const ground = new THREE.BufferGeometry()
  ground.setAttribute('position', new THREE.Float32BufferAttribute([-3, 0, 3, 1, 0, 3, -1, 1, 6, 3, 0, 6], 3))
  ground.setIndex([0, 2, 1, 1, 2, 3])
  ground.computeVertexNormals()
  const overlay = ground.toNonIndexed()
  const tiles = [...tileTerrain([
    { color: 0xbbc3a6, castShadow: false, geometries: [ground] },
    { color: 0x606966, castShadow: false, geometries: [overlay] },
    { color: 0xc6d3bc, castShadow: true, geometries: [ground] },
  ])]
  assert.equal(tiles.length, 4)
  const seen = new Set()
  for (const { geometry, castShadow } of tiles) {
    geometry.computeBoundingSphere()
    const side = geometry.boundingSphere.center.x < 0 ? 0 : 1
    seen.add(`${side}:${castShadow}`)
    const colors = castShadow ? [0xc6d3bc] : [0xbbc3a6, 0x606966]
    assert.equal(geometry.index.count, colors.length * 3)
    for (let i = 0; i < geometry.index.count; i++) {
      const actual = geometry.index.getX(i)
      const expected = ground.index.getX(3 * side + i % 3)
      const vertex = name => new THREE.Vector3().fromBufferAttribute(geometry.attributes[name], actual)
      assert.deepEqual(vertex('position'), new THREE.Vector3().fromBufferAttribute(ground.attributes.position, expected))
      assert.deepEqual(vertex('normal'), new THREE.Vector3().fromBufferAttribute(ground.attributes.normal, expected))
      assert.deepEqual(vertex('color').toArray(), new THREE.Color(colors[Math.floor(i / 3)]).toArray().map(Math.fround))
      assert.ok(geometry.boundingSphere.center.distanceTo(vertex('position')) <= geometry.boundingSphere.radius + 1e-10)
    }
  }
  assert.equal(seen.size, 4)
})

test('local indexed meshes reuse shared vertices without aliasing adjacent sources', () => {
  const first = new THREE.PlaneGeometry(2, 2).translate(10, 0, 10)
  const second = first.clone().translate(1, 0, 0)
  const tiles = [...tileTerrain([{ color: 0xffffff, castShadow: false, geometries: [first, second] }])]
  assert.equal(tiles.length, 1)
  const [{ geometry }] = tiles
  assert.equal(geometry.attributes.position.count, 8)
  assert.equal(geometry.index.count, 12)
  assert.deepEqual(geometry.toNonIndexed().attributes.position.array,
    Float32Array.of(...first.toNonIndexed().attributes.position.array, ...second.toNonIndexed().attributes.position.array))
})
