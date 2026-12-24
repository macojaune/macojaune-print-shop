import { geography } from './jarry-geography.js'

// Additional authored landmarks. Coordinates use Jarry's local 20 m scene grid,
// but their sizes are deliberately unreal: this Jarry is a world of its own.
// `clears` is the area where mapped buildings give way to the landmark.
export const LANDMARK_SITES = {
  // Fictional moving-day house on mapped industrial land, never a private address.
  scolo: { x: -7.2, z: -22.4, angle: 0, scale: 6, clears: { width: 5.4, depth: 4.8 } },
  kokolo: { x: 63.5, z: 77, angle: -.45 },
  // A 600 m volcano swallows the blocks west of the boulevard, including the
  // small U identified by Marvin. The boulevard itself skirts its eastern flank.
  'maggma-studio': { x: 32.5, z: 15, angle: 0, model: { width: 28, depth: 28, height: 30 }, clears: { width: 27, depth: 27, round: true } },
  // A fictional local and courtyard in the area of VIM indicated by Marvin.
  // This does not identify the real group's exact premises.
  omasla: { x: 95.4, z: -56.6, angle: -.4, scale: 4.4, model: { width: 1, depth: .8, height: .35 }, clears: { width: 4.4, depth: 3.52 } },
  // North shoulder of the expressway, southwest of the La Jaille roundabout.
  'slop-ou-pwop': { x: -41.75, z: -84.75, angle: .2, scale: 8, clears: { width: 12, depth: 2.4 } },
  // From way/131124535/0 eastwards, stopping before the mangrove.
  disquaire: { x: -27.9, z: -39.2, angle: 0, clears: { width: 7.4, depth: 3.4 } },
}

function inRing(x, z, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j]
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside
  }
  return inside
}

/** Whether a mapped building stands in the area a landmark takes over. */
export function standsUnder({ x, z, angle = 0, clears }, ring) {
  if (!clears) return false
  const cos = Math.cos(angle), sin = Math.sin(angle)
  const local = ring.map(([px, pz]) => [((px - x) * cos - (pz - z) * sin) / clears.width * 2, ((px - x) * sin + (pz - z) * cos) / clears.depth * 2])
  const covers = ([u, v]) => clears.round ? u * u + v * v < 1 : Math.abs(u) < 1 && Math.abs(v) < 1
  // Sample the edges: a long warehouse can cross the area without a corner in it.
  return inRing(0, 0, local) || local.some((a, i) => {
    const b = local[(i + 1) % local.length]
    return Array.from({ length: 13 }, (_, step) => step / 12).some(t => covers([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]))
  })
}

export const REPLACED_BUILDING_IDS = new Set(geography.buildings
  .filter(building => Object.values(LANDMARK_SITES).some(site => standsUnder(site, building.outer)))
  .map(building => building.id))
