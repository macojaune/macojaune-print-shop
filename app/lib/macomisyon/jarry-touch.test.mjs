import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createGroundPan } from './jarry-touch.js'

function setup(zoom, inset = 0) {
  const offset = new THREE.Vector3(90, 215, 280)
  const width = 390, height = 738, top = 65
  const camera = new THREE.OrthographicCamera(-195, 195, 369, -369, .1, 1000)
  camera.zoom = zoom
  camera.setViewOffset(width, height, 0, inset / 2, width, height)
  const origin = new THREE.Vector3(3, 1.5, 6)
  camera.position.copy(origin).add(offset)
  const controls = new OrbitControls(camera)
  controls.target.copy(origin)
  controls.minZoom = .6
  controls.maxZoom = 48
  controls.update()
  const pan = createGroundPan(offset)
  const center = { x: width / 2, y: top + (height - inset) / 2, width }
  const screen = point => {
    camera.updateMatrixWorld()
    const projected = point.clone().project(camera)
    return { x: (1 + projected.x) * width / 2, y: top + (1 - projected.y) * height / 2 }
  }
  return {
    camera, controls, origin, screen,
    move: (from, to, other) => pan(camera, controls, from, to, other, center),
  }
}

function near(value, expected) {
  assert.ok(Math.abs(value - expected) < 1e-6, `${value} should equal ${expected}`)
}

test('even the first subpixel drag follows the finger at every scale without changing target height', () => {
  for (const zoom of [.6, 1, 4.3, 22, 48, 192]) {
    const { controls, origin, move, screen } = setup(zoom)
    const start = screen(origin)
    for (const [dx, dy] of [[.25, -.5], [80, 64]]) {
      const current = screen(origin)
      move(current, { x: current.x + dx, y: current.y + dy })
      near(screen(origin).x, current.x + dx)
      near(screen(origin).y, current.y + dy)
      near(controls.target.y, origin.y)
    }
    move(screen(origin), start)
    near(controls.target.distanceTo(origin), 0)
  }
})

test('pinching away from the centre keeps the map under both fingers, including above the bottom panel', () => {
  for (const inset of [0, 340]) {
    const { camera, origin, move, screen } = setup(4, inset)
    const other = { x: 95, y: 170 }, first = { x: 175, y: 230 }
    const start = screen(origin)
    move(first, { x: 255, y: 290 }, other)
    near(camera.zoom, 8)
    near(screen(origin).x, other.x + 2 * (start.x - other.x))
    near(screen(origin).y, other.y + 2 * (start.y - other.y))
  }
})

test('at the zoom limit only the midpoint moves, and coincident fingers cannot corrupt the view', () => {
  const { camera, origin, move, screen } = setup(48)
  const start = screen(origin), other = { x: 40, y: 220 }
  move({ x: 100, y: 220 }, { x: 140, y: 220 }, other)
  near(screen(origin).x, start.x + 20)
  move(other, { x: 42, y: 220 }, other)
  near(camera.zoom, 48)
  near(screen(origin).x, start.x + 21)
})
