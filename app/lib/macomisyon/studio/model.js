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
