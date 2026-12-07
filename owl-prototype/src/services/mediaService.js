// Media library: photos extracted from PDFs or uploaded but not yet linked to a product (FR-FP-009, FR-MP-001..003).
// Linking moves a photo from the library onto a product; unlinking sends it back.
import { load, save, seed } from './storage'
import { extractedMedia } from '../data/products'
import { allProducts, setImages } from './productService'
import { addLog } from './logService'

const KEY = 'media'
// Seed: photos the AI pulled out of the SOWA PDF without a clear product, each with a suggested model number.
seed(KEY, extractedMedia.map(m => ({ id: 'm_' + m.file, file: m.file, media: true, name: m.file, type: 'image', origin: 'pdf', source: `p.${m.page}`, suggest: { code: m.suggest, conf: m.conf, by: 'layout' }, status: 'unassigned' })))

const listeners = new Set()
export const onMediaChange = fn => { listeners.add(fn); return () => listeners.delete(fn) }
const write = list => { save(KEY, list); listeners.forEach(f => f()) }

export const getMedia = () => load(KEY, [])
export const unassignedMedia = () => getMedia().filter(m => m.status === 'unassigned')
export const addMedia = items => write([...getMedia(), ...items])
export const removeMedia = ids => write(getMedia().filter(m => !ids.includes(m.id)))

/** Change the suggested product of a library photo (user override). code '' keeps the old suggestion. */
export const setSuggestion = (id, code) => write(getMedia().map(m => (m.id === id && code ? { ...m, suggest: { code, conf: 'high', by: 'manual' } } : m)))
export const dismissSuggestion = id => write(getMedia().map(m => (m.id === id ? { ...m, suggest: null } : m)))

const toImage = (m, main) => ({ file: m.file, src: m.src, media: m.media, name: m.name, type: m.type, main })

/** Link a library photo to a product (as main or sub image). */
export async function linkMedia(mid, pid, asMain, user) {
  const m = getMedia().find(x => x.id === mid), p = allProducts().find(x => x.id === pid)
  if (!m || !p) return false
  const images = [...p.images.map(i => (asMain ? { ...i, main: false } : i)), toImage(m, asMain || !p.images.length)]
  await setImages(pid, images, user, 'Image linked: ' + m.name)
  removeMedia([mid])
  addLog('operation', `Image linked: ${m.name} → ${p.partNumber}${asMain ? ' (main)' : ''}`, user.id)
  return true
}

/** Unlink a product image; it returns to the library so it can be linked elsewhere. */
export async function unlinkImage(pid, index, user) {
  const p = allProducts().find(x => x.id === pid); if (!p) return
  const im = p.images[index], rest = p.images.filter((_, k) => k !== index)
  if (im.main && rest.length) rest[0] = { ...rest[0], main: true }
  const name = im.name || im.file || 'image'
  await setImages(pid, rest, user, 'Image unlinked: ' + name)
  addMedia([{ id: 'm_' + Math.random().toString(36).slice(2, 9), file: im.file, src: im.src, media: im.media, name, type: im.type || 'image', origin: 'unlinked', source: p.partNumber, suggest: null, status: 'unassigned' }])
  addLog('operation', `Image unlinked: ${name} ← ${p.partNumber}`, user.id)
}

export async function setMainImage(pid, index, user) {
  const p = allProducts().find(x => x.id === pid); if (!p) return
  await setImages(pid, p.images.map((i, k) => ({ ...i, main: k === index })), user, 'Main image changed')
}
export async function moveImage(pid, index, delta, user) {
  const p = allProducts().find(x => x.id === pid); if (!p) return
  const imgs = [...p.images], j = index + delta; if (j < 0 || j >= imgs.length) return
  ;[imgs[index], imgs[j]] = [imgs[j], imgs[index]]
  await setImages(pid, imgs, user, 'Image order changed')
}
