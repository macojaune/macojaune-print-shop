// The middle sleeve is always the one the visitor can put on the turntable.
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
