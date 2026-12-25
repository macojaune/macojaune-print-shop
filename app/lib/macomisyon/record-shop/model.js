// Request the chosen cover first, then prefetch its two neighbours.
export function crate(releases, index) {
  const size = releases.length
  if (!size) return []
  const at = delta => releases[(index + delta + size) % size]
  return [at(0), size > 1 ? at(1) : null, size > 2 ? at(-1) : null]
}

export function lights({ newsletter, stages }) {
  const goal = stages[0].goal
  const count = newsletter.count
  return count === null ? null : Math.min(count / goal, 1)
}

export function milestone(placed) {
  return [1, 5, 10, 25].includes(placed) ? 'vinyl-' + placed : null
}

// Start just inside the entrance and turn at the end of each row.
export function binPosition(index) {
  const row = Math.floor(index / 6)
  const column = row % 2 ? 5 - index % 6 : index % 6
  return {
    x: (column - 2.5) * 1.49 + (column < 3 ? -.84 : .84),
    z: [5.68, 3.57, .98, -1.13][row],
  }
}
