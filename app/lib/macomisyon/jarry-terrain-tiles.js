import * as THREE from 'three'
import { WORLD_BOUNDS } from './jarry-geography.js'

const TILE_SIZE = 48
const columns = Math.ceil(WORLD_BOUNDS.width / TILE_SIZE)
const rows = Math.ceil(WORLD_BOUNDS.depth / TILE_SIZE)

// Keep triangles whole, including those crossing a cell edge. Three computes
// the culling sphere from the actual vertices, not the nominal cell bounds.
function tileId(position, a, b, c, castShadow) {
  const x = (position.getX(a) + position.getX(b) + position.getX(c)) / 3
  const z = (position.getZ(a) + position.getZ(b) + position.getZ(c)) / 3
  const column = THREE.MathUtils.clamp(Math.floor(x / TILE_SIZE + columns / 2), 0, columns - 1)
  const row = THREE.MathUtils.clamp(Math.floor(z / TILE_SIZE + rows / 2), 0, rows - 1)
  return 1 + (row * columns + column) * 2 + Number(castShadow)
}

/** Repack static layers in their original paint order, sharing vertices within each tile. */
export function tileTerrain(groups) {
  const tiles = new Map()
  let owner = new Uint32Array(0), localIndex = new Uint32Array(0)
  // Count first, then write directly into the final buffers. Avoid expanding
  // indexed roads and terrain into three independent vertices per triangle.
  function visit(write) {
    for (const { color, castShadow, geometries } of groups) {
      const tint = new THREE.Color(color)
      for (const source of geometries) {
        const { position, normal } = source.attributes
        const indices = source.index?.array
        const count = indices ? indices.length : position.count
        // A shared vertex on a boundary needs one copy in each touched tile.
        if (owner.length < position.count) {
          owner = new Uint32Array(position.count)
          localIndex = new Uint32Array(position.count)
        } else owner.fill(0, 0, position.count)
        for (let i = 0; i < count; i += 3) {
          const id = tileId(position, indices?.[i] ?? i, indices?.[i + 1] ?? i + 1, indices?.[i + 2] ?? i + 2, castShadow)
          let tile = tiles.get(id)
          if (!tile) {
            tile = { castShadow, vertices: 0, corners: 0 }
            tiles.set(id, tile)
          }
          for (let j = i; j < i + 3; j++) {
            const from = indices ? indices[j] : j
            if (owner[from] !== id) {
              owner[from] = id
              const to = tile.vertices++
              localIndex[from] = to
              if (write) {
                tile.geometry.attributes.position.copyAt(to, position, from)
                tile.geometry.attributes.normal.copyAt(to, normal, from)
                tile.geometry.attributes.color.setXYZ(to, tint.r, tint.g, tint.b)
              }
            }
            if (write) tile.geometry.index.setX(tile.corners, localIndex[from])
            tile.corners++
          }
        }
      }
    }
  }
  visit(false)
  for (const tile of tiles.values()) {
    tile.geometry = new THREE.BufferGeometry()
    for (const name of ['position', 'normal', 'color']) {
      tile.geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(tile.vertices * 3), 3))
    }
    const Index = tile.vertices < 65535 ? Uint16Array : Uint32Array
    tile.geometry.setIndex(new THREE.BufferAttribute(new Index(tile.corners), 1))
    tile.vertices = tile.corners = 0
  }
  visit(true)
  return tiles.values()
}
