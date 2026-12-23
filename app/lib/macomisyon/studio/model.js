const storageKey = 'macomisyon-studio-simulation-v1'
function browserStorage() {
  try { return typeof window === 'undefined' ? null : window.localStorage } catch { return null }
}

// Unknown counts stay null: a missing counter never reads as zero progress.
export function studioStages(stages, counts) {
  return stages.map(stage => {
    const count = counts?.[stage.id] ?? null
    return { ...stage, count, completed: count !== null && count >= stage.goal }
  })
}

export function studioReady(stages) {
  return stages.length > 0 && stages.every(stage => stage.completed)
}

/** Development-only counts, kept in this browser. `null` means no simulation. */
export function createStudioSimulation({ storage = browserStorage() } = {}) {
  let counts = null
  try {
    const saved = JSON.parse(storage?.getItem(storageKey) ?? 'null')
    if (saved && typeof saved === 'object' && Object.values(saved).every(value => value === null || (Number.isSafeInteger(value) && value >= 0))) counts = saved
  } catch { /* Unreadable or disabled storage: no simulation. */ }
  function save(next) {
    counts = next
    try {
      if (next) storage?.setItem(storageKey, JSON.stringify(next))
      else storage?.removeItem(storageKey)
    } catch { /* The simulation also works in memory. */ }
    return counts
  }
  return {
    getCounts: () => counts,
    replace: save,
    clear: () => save(null),
  }
}

/**
 * An endless supply of photos. `more(offset)` reads the following ones. While
 * it is slow or offline, the photos already seen come back.
 */
export function createPhotoRoll(first, more = async () => []) {
  const known = new Map(first.map(photo => [photo.id, photo]))
  const queue = [...first]
  let offset = first.length
  let loading = null
  function refill() {
    if (queue.length > 6 || loading) return loading
    loading = more(offset).then(photos => {
      offset += photos.length
      for (const photo of photos) known.set(photo.id, photo)
      queue.push(...photos)
    }).catch(() => { /* Next shot tries again. */ }).finally(() => { loading = null })
    return loading
  }
  // A new print never repeats one that still hangs, unless there is no other.
  function pick(hung) {
    const fresh = photo => !hung.includes(photo.id)
    if (!queue.some(fresh)) queue.push(...[...known.values()].filter(fresh))
    if (!queue.length) queue.push(...known.values())
    return Math.max(0, queue.findIndex(fresh))
  }
  return {
    next(hung = []) {
      const [photo] = queue.splice(pick(hung), 1)
      refill()
      return photo
    },
    peek: (hung = []) => queue[pick(hung)],
    refill,
  }
}
