// Thin localStorage wrapper. Demo data is seeded once; edits persist across refreshes.
// "Reset demo" (Settings, later phase) calls resetAll() to restore the seed data.
const PREFIX = 'owl.'
const SEED_VERSION = '2'

export const load = (key, fallback) => {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw ? JSON.parse(raw) : fallback
  } catch { return fallback }
}
export const save = (key, value) => localStorage.setItem(PREFIX + key, JSON.stringify(value))

/** Seed a collection the first time (or when SEED_VERSION changes). */
export function seed(key, data) {
  if (localStorage.getItem(PREFIX + 'seedVersion') !== SEED_VERSION) resetAll()
  if (localStorage.getItem(PREFIX + key) === null) save(key, data)
}

export function resetAll() {
  Object.keys(localStorage).filter(k => k.startsWith(PREFIX)).forEach(k => localStorage.removeItem(k))
  localStorage.setItem(PREFIX + 'seedVersion', SEED_VERSION)
}

/** Restore all sample data but keep the signed-in user and the language, then reload so every service reseeds. */
export function resetDemo() {
  const keep = { session: load('session', null), lang: load('lang', 'en') }
  resetAll()
  Object.entries(keep).forEach(([k, v]) => v !== null && save(k, v))
  sessionStorage.setItem('owl.resetDone', '1')
  window.location.reload()
}
