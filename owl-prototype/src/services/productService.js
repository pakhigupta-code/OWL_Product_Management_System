// ALL product data access goes through here. Replace the bodies with fetch() calls
// to a real backend later; the UI never touches localStorage directly.
import { PRODUCTS } from '../data/products'
import { SUPPLIERS } from '../data/suppliers'
import { load, save, seed } from './storage'
import { canSeeProduct } from '../data/users'

const KEY = 'products'
seed(KEY, PRODUCTS)

const wait = (ms = 120) => new Promise(r => setTimeout(r, ms)) // mimic network latency

// Change notification so lists/popups refresh after any write (used by AppContext).
const listeners = new Set()
export const onProductsChange = fn => { listeners.add(fn); return () => listeners.delete(fn) }
const emit = () => listeners.forEach(f => f())

export const getSuppliers = () => SUPPLIERS
export const allProducts = () => load(KEY, [])

// ---------- Fuzzy search (FR-SH-002) ----------
// Ignores case, hyphens, spaces, full-width and hiragana/katakana, tolerates one typo,
// and maps English terms to Japanese (blouson -> ブルゾン) so EN and JP both work.
const SYNONYMS = { blouson: 'ブルゾン', jacket: 'ジャケット', pants: 'パンツ', cargo: 'カーゴ', slacks: 'スラックス', vest: 'ベスト', shirt: 'シャツ', polo: 'ポロ', fastener: 'ファスナー', jogger: 'ジョガー', coat: 'コート', coverall: 'つなぎ', hoodie: 'パーカー', black: 'ブラック', navy: 'ネイビー', gray: 'グレー', grey: 'グレー' }
export const norm = s => String(s || '').normalize('NFKC').toLowerCase()
  .replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60)).replace(/[\s\-_()（）・／/ー]/g, '')
function withinOneEdit(a, b) { // true if a is within 1 edit of some substring of b
  if (b.includes(a)) return true
  if (a.length < 4) return false
  for (let i = 0; i + a.length - 1 <= b.length; i++)
    for (const len of [a.length - 1, a.length, a.length + 1]) {
      const sub = b.substr(i, len); if (!sub) continue
      let d = 0, x = 0, y = 0
      while (x < a.length && y < sub.length) { if (a[x] === sub[y]) { x++; y++ } else if (++d > 1) break; else if (a.length > sub.length) x++; else if (a.length < sub.length) y++; else { x++; y++ } }
      if (d + (a.length - x) + (sub.length - y) <= 1) return true
    }
  return false
}
const haystack = p => [p.partNumber, p.jan, p.manufacturer, p.nameEn, p.nameJa, p.specsEn, p.specsJa, (p.colors || []).join(' ')]
function fuzzyMatch(p, q) {
  const hay = norm(haystack(p).join(' '))
  return q.split(/\s+/).filter(Boolean).every(tok => {
    const n = norm(tok)
    return withinOneEdit(n, hay) || (SYNONYMS[n] && hay.includes(norm(SYNONYMS[n])))
  })
}

/**
 * List products with optional filters and paging.
 * filters: { q, fuzzy, supplierId, manufacturer, partNumber, name, jan, registrant, from, to, status }
 */
export async function listProducts(filters = {}, page = 1, pageSize = 8, viewer = null) {
  await wait()
  const has = (v, s) => !s || String(v || '').toLowerCase().includes(String(s).toLowerCase())
  const all = allProducts().filter(p =>
    (!viewer || canSeeProduct(viewer, p)) &&
    (!filters.q || (filters.fuzzy ? fuzzyMatch(p, filters.q) : haystack(p).some(v => has(v, filters.q)))) &&
    (!filters.supplierId || p.supplierId === filters.supplierId) &&
    has(p.manufacturer, filters.manufacturer) && has(p.partNumber, filters.partNumber) &&
    (!filters.name || has(p.nameEn, filters.name) || has(p.nameJa, filters.name)) &&
    has(p.jan, filters.jan) &&
    (!filters.registrant || p.registrant === filters.registrant) &&
    (!filters.from || p.updatedAt >= filters.from) && (!filters.to || p.updatedAt <= filters.to) &&
    (!filters.status || p.status === filters.status)
  ).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.partNumber.localeCompare(b.partNumber))
  return { total: all.length, items: all.slice((page - 1) * pageSize, page * pageSize) }
}

export async function getProduct(id) { await wait(40); return allProducts().find(p => p.id === id) }

// ---------- Writes ----------
const today = () => new Date().toISOString().slice(0, 10)
function mutate(id, user, fn, note, action, comment = '') {
  const all = allProducts()
  const p = all.find(x => x.id === id)
  if (!p) return null
  const now = new Date().toISOString()
  fn(p)
  p.updatedAt = today(); p.updatedBy = user.id
  p.flags.approved = p.status === 'approved'
  if (action) p.history.push({ at: now, by: user.id, action, comment })
  if (note) p.versions.push({ v: (p.versions.at(-1)?.v || 0) + 1, at: now, by: user.id, note })
  save(KEY, all); emit()
  return p
}

/** Save edits to fields. If an approved product is edited by SCM it goes back to draft (needs re-approval). */
export async function updateProduct(id, patch, user, note = 'Edited') {
  await wait()
  return mutate(id, user, p => {
    Object.assign(p, patch)
    if (user.role === 'scm' && p.status === 'approved') { p.status = 'draft'; p.flags.public = false; p.flags.ecUsable = false }
  }, note)
}

export async function createProduct(product, user) {
  await wait()
  const all = allProducts(); const now = new Date().toISOString()
  const p = { ...product, status: 'draft', createdBy: user.id, createdAt: now, updatedBy: user.id, updatedAt: today(), registrant: user.id,
    history: [{ at: now, by: user.id, action: 'registered', comment: product.source || '' }], versions: [{ v: 1, at: now, by: user.id, note: product.source || 'Manual entry' }] }
  p.flags = { public: false, approved: false, ecUsable: false }
  save(KEY, [p, ...all.filter(x => x.id !== p.id)]); emit(); return p
}

export async function deleteProduct(id) { await wait(); save(KEY, allProducts().filter(p => p.id !== id)); emit() }

/** Individual or bulk flag change (public / ecUsable). Only approved products can be published. */
export async function setFlags(ids, patch, user) {
  await wait()
  ids.forEach(id => mutate(id, user, p => { if (p.status === 'approved') Object.assign(p.flags, patch) }, 'Flags changed', 'flags', JSON.stringify(patch)))
}

export async function setImages(id, images, user, note = 'Images changed') { await wait(); return mutate(id, user, p => { p.images = images }, note) }

// ---------- Approval workflow (FR-UM-004 to 006) ----------
export async function submitProduct(id, user, comment = '') {
  await wait()
  const was = allProducts().find(p => p.id === id)?.status
  const again = was === 'rejected'                      // corrected after a rejection = resubmitted (FR-UM-005)
  return mutate(id, user, p => { p.status = 'pending' }, again ? 'Resubmitted' : 'Submitted', again ? 'resubmitted' : 'submitted', comment)
}
export async function decideProduct(id, approve, comment, user) {
  await wait()
  return mutate(id, user, p => { p.status = approve ? 'approved' : 'rejected' }, approve ? 'Approved' : 'Rejected', approve ? 'approved' : 'rejected', comment)
}

/** Apply a bulk change in one write (used by import/register). updater(all) returns the new array. */
export function commitProducts(updater) { save(KEY, updater(allProducts())); emit() }

/** Approve or reject several pending products in one write (bulk approval). Returns how many changed. */
export async function decideMany(ids, approve, comment, user) {
  await wait()
  let n = 0; const now = new Date().toISOString()
  commitProducts(all => {
    all.forEach(p => {
      if (!ids.includes(p.id) || p.status !== 'pending') return
      p.status = approve ? 'approved' : 'rejected'; p.flags.approved = approve
      p.updatedAt = now.slice(0, 10); p.updatedBy = user.id
      p.history.push({ at: now, by: user.id, action: approve ? 'approved' : 'rejected', comment })
      p.versions.push({ v: (p.versions.at(-1)?.v || 0) + 1, at: now, by: user.id, note: approve ? 'Approved' : 'Rejected' })
      n++
    })
    return all
  })
  return n
}
