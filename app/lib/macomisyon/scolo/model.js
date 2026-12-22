// Only these two stations can be named before the source has unlocked a game.
export const weapons = [
  { id: 'sandale', label: 'Sandale', room: 'Le salon' },
  { id: 'coutelas', label: 'Coutelas', room: 'La cuisine' },
]
const stations = [...weapons.map(item => item.id), 'secret']
const storageKey = id => `macomisyon-scolo-v3:${id}`
function browserStorage() {
  try { return typeof window === 'undefined' ? null : window.localStorage; } catch { return null; }
}

export function createScoloStore({ storage = browserStorage() } = {}) {
  const used = new Set();
  function restore() {
    try {
      for (const id of stations) if (storage?.getItem(storageKey(id)) === '1') used.add(id);
    } catch { /* Local progress also works when storage is unavailable. */ }
  }
  function persist() {
    try {
      for (const id of stations) {
        if (used.has(id)) storage?.setItem(storageKey(id), '1');
        else storage?.removeItem?.(storageKey(id));
      }
    } catch { /* Keep the state in memory. */ }
  }
  function snapshot() {
    const completed = stations.filter(id => used.has(id));
    return { completed, ready: completed.length === stations.length };
  }
  return {
    getState() { restore(); return snapshot(); },
    /** Only the DEV panel writes local simulations. */
    validate(id) {
      restore();
      if (!stations.includes(id)) return snapshot();
      used.add(id);
      persist();
      return snapshot();
    },
    // Development tools only: forget every validated weapon on this device.
    reset() {
      used.clear();
      persist();
      return snapshot();
    },
  };
}

// The Nuxt endpoint allowlists game IDs. No name or game URL for the cupboard
// belongs in the client bundle. Its mesh uses an internal station key.
export function stationFor(id) {
  return weapons.some(weapon => weapon.id === id) ? id : 'secret'
}

export function scoloState(feed) {
  const completed = feed?.games.map(game => stationFor(game.id)) ?? []
  return { completed, ready: stations.every(id => completed.includes(id)) }
}

// Count local calendar boundaries, including a midnight just minutes ago.
const localDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Guadeloupe' })
export function daysWithoutScolo(lastEncounterAt, now = Date.now()) {
  const at = Date.parse(lastEncounterAt)
  if (!Number.isFinite(at) || at > now) return null
  return (Date.parse(localDay.format(now)) - Date.parse(localDay.format(at))) / 86400000
}
