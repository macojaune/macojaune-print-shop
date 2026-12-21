// Defaults for new campaigns. The stored rules remain authoritative after activation.
export const depotGoals = Object.freeze({ inscrits: 10, boutiques: 3, retours: 5 })
export const depotRequires = Object.freeze({ inscrits: null, boutiques: 'inscrits', retours: 'boutiques' })
