// Shared weapon progression for live encounters and local DEV simulations.
export const weapons = Object.freeze([
  Object.freeze({ id: 'sandale', label: 'Sandale', with: 'à la Sandale', room: 'Le salon' }),
  Object.freeze({ id: 'coutelas', label: 'Coutelas', with: 'au Coutelas', room: 'La cuisine' }),
  Object.freeze({ id: 'digrain', label: 'Digrain', with: 'au Digrain', room: 'La galerie' }),
]);

const storageKey = id => `macomisyon-scolo-v2:${id}`;
const ids = new Set(weapons.map(weapon => weapon.id));

function browserStorage() {
  try { return typeof window === 'undefined' ? null : window.localStorage; } catch { return null; }
}

export function createScoloStore({ storage = browserStorage() } = {}) {
  const used = new Set();
  function restore() {
    try {
      for (const weapon of weapons) if (storage?.getItem(storageKey(weapon.id)) === '1') used.add(weapon.id);
    } catch { /* Local progress also works when storage is unavailable. */ }
  }
  function persist() {
    try {
      for (const weapon of weapons) {
        if (used.has(weapon.id)) storage?.setItem(storageKey(weapon.id), '1');
        else storage?.removeItem?.(storageKey(weapon.id));
      }
    } catch { /* Keep the state in memory. */ }
  }
  function snapshot() {
    const completed = weapons.filter(weapon => used.has(weapon.id)).map(weapon => weapon.id);
    return { completed, ready: completed.length === weapons.length };
  }
  return {
    getState() { restore(); return snapshot(); },
    /** Records a real kill with this weapon. Repeated kills change nothing. */
    validate(id) {
      restore();
      if (!ids.has(id)) return snapshot();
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

// Scolo reports the latest use of each weapon. With a campaign start, only
// weapons used on or after that instant count; an invalid start is ignored.
export function encountersSince(encounters, start) {
  if (!Array.isArray(encounters)) return encounters;
  const since = Date.parse(start);
  if (!start || !Number.isFinite(since)) return encounters;
  return encounters.filter(encounter => Date.parse(encounter?.occurredAt) >= since);
}

// A missing feed is different from a valid feed with no encounters yet.
// Never merge real encounters with the browser's development simulation.
export function scoloStateFromEncounters(encounters) {
  if (!Array.isArray(encounters)) return null;
  const store = createScoloStore({ storage: null });
  for (const encounter of encounters) {
    if (Number.isFinite(Date.parse(encounter?.occurredAt))) store.validate(encounter.weapon);
  }
  return store.getState();
}
