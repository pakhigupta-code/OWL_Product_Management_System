// Demo products built from the real sample catalog (SOWA FADEOUT 2025-26 AW). Pages 1-2 are "already registered";
// pages 3-4 are held back so importing the PDF has something new to add (Import phase).
// Model: every text value is stored in English (xxxEn) and Japanese (xxxJa), see PROJECT_CONTEXT decision 2.
// status: approved | pending | rejected | draft. jan '' = missing (shown red).
import CAT from './catalog.json'
import { enName, enColor, enMaterial, enSize } from './translate'

export const SOWA_FILE = 'SOWA_FADEOUT（2025-26秋・冬）.pdf'
export const MAKER = 'SOWA'
const BASE = import.meta.env.BASE_URL
export const imgUrl = f => `${BASE}assets/img/${f}`
export const mediaUrl = f => `${BASE}assets/media/${f}`
export const catalogItems = CAT.catalog
export const extractedMedia = CAT.extractedUnassigned
export const mediaSamples = CAT.mediaSamples

const yen = n => '¥' + Number(n).toLocaleString('en-US')

export function specsFromCatalog(c) {
  const ja = [c.material && '素材：' + c.material, c.size && 'サイズ：' + c.size, c.colors?.length && 'カラー：' + c.colors.join('／'), c.priceTax && '税込価格：' + yen(c.priceTax), 'FADEOUT（現品限り）'].filter(Boolean).join('　')
  const en = [c.material && 'Material: ' + enMaterial(c.material), c.size && 'Sizes: ' + enSize(c.size), c.colors?.length && 'Colors: ' + c.colors.map(enColor).join(' / '), c.priceTax && 'Price incl. tax: ' + yen(c.priceTax), 'FADEOUT (while stocks last)'].filter(Boolean).join('. ')
  return { specsJa: ja, specsEn: en }
}

/** Convert a catalog item to the app's product shape. Used for seeding and by the PDF import (register step). */
export function productFromCatalog(c, { status = 'draft', by = 'u2', createdAt = new Date(), flags = { public: false, ecUsable: false } } = {}) {
  const s = specsFromCatalog(c)
  const iso = createdAt.toISOString()
  return {
    id: 'p_' + c.code, partNumber: c.code, jan: '', supplierId: 's1', manufacturer: MAKER,
    nameJa: c.name, nameEn: enName(c.name), price: c.price, priceTax: c.priceTax, ...s,
    material: c.material, size: c.size, colors: c.colors || [], ecDescEn: '', ecDescJa: '',
    images: c.imgs.map((f, k) => ({ file: f, main: k === 0 })),
    status, flags: { public: flags.public, approved: status === 'approved', ecUsable: flags.ecUsable },
    createdBy: by, createdAt: iso, updatedBy: by, updatedAt: iso.slice(0, 10), registrant: by,
    source: `${SOWA_FILE} p.${c.page}`, history: [], versions: [{ v: 1, at: iso, by, note: 'PDF import' }],
  }
}

const APPROVER = 'u3'
const REJECT_NOTE = { ja: 'JANコードが未入力です。メーカーに確認のうえ入力してください。', en: 'JAN code is missing. Please confirm with the manufacturer and fill it in.' }

function seedProduct(c, i, now) {
  const cycle = i % 12
  let status = 'approved', pub = true, ecu = true
  if (cycle === 3) status = 'pending'
  else if (cycle === 7) status = 'rejected'
  else if (cycle === 10) status = 'draft'
  else if (cycle === 5) pub = false
  else if (cycle === 9) ecu = false
  if (status !== 'approved') { pub = false; ecu = false }
  const day = new Date(now); day.setDate(day.getDate() - (40 - (i % 34)))
  const created = new Date(day); created.setDate(created.getDate() - 3)
  const by = status === 'approved' ? ['u2', 'u3'][i % 2] : 'u2'
  const p = productFromCatalog(c, { status, by, createdAt: created, flags: { public: pub, ecUsable: ecu } })
  p.jan = seedJan(i)
  p.updatedAt = day.toISOString().slice(0, 10)
  p.history.push({ at: created.toISOString(), by, action: 'registered', comment: SOWA_FILE })
  if (status !== 'draft') p.history.push({ at: new Date(+created + 36e5).toISOString(), by, action: 'submitted', comment: '' })
  if (status === 'approved') { p.history.push({ at: day.toISOString(), by: APPROVER, action: 'approved', comment: '' }); p.updatedBy = APPROVER }
  if (status === 'rejected') { p.history.push({ at: day.toISOString(), by: APPROVER, action: 'rejected', comment: REJECT_NOTE.en + ' / ' + REJECT_NOTE.ja }); p.updatedBy = APPROVER }
  return p
}

// Valid JAN-13 codes for the products that are already registered (first one is 4901234567894; each is unique).
// Products added later through the PDF import keep an empty JAN, which is what the "Missing" demo is for.
function seedJan(i) {
  const b12 = i === 0 ? '490123456789' : '490123456' + String(790 + i).padStart(3, '0')
  const sum = [...b12].reduce((a, d, k) => a + Number(d) * (k % 2 ? 3 : 1), 0)
  return b12 + ((10 - (sum % 10)) % 10)
}

export const buildProducts = () => {
  const now = Date.now()
  return CAT.catalog.filter(c => c.page <= 2).map((c, i) => seedProduct(c, i, now))
}
export const PRODUCTS = buildProducts()
