// Product import logic (FR-FP-001..009): file checks, simulated AI extraction, Excel/CSV mapping,
// media matching, validation and registration. The AI step is SIMULATED with the real sample catalog;
// swap extractPdf() for a backend call that runs the LLM when one exists.
//
// Session shape (persisted in localStorage so a refresh does not lose work):
//   { kind: 'pdf'|'sheet'|'media', files, rows[], step?, sheet?, mapping?, items?, startedAt, extractSecs, corrections, lowCorrected }
// Row: { id, fields:{key:{v,c(high|medium|low),note,noteVars}}, images[], variants[], page, src, extra, status, errors[], cat, conf, edited, registered }
import SAMPLES from '../data/importSamples.json'
import { catalogItems, specsFromCatalog, SOWA_FILE, MAKER } from '../data/products'
import { enName } from '../data/translate'
import { SUPPLIERS } from '../data/suppliers'
import { allProducts, commitProducts, norm } from './productService'
import { load, save } from './storage'
import { addLog } from './logService'
import { janValid } from '../utils/format'
import { getLimits } from './settingsService'
import { getFieldDefs, CORE_FIELDS } from './fieldService'

export const getFields = getFieldDefs                       // system fields + synonyms used for column matching (NFR-OR-003, Admin can edit)
const SKEY = 'importSession'
export const getSession = () => load(SKEY, null)
export const setSession = s => (s ? save(SKEY, s) : localStorage.removeItem('owl.' + SKEY))
const uid = p => p + '_' + Math.random().toString(36).slice(2, 9)
const clone = o => JSON.parse(JSON.stringify(o))
const isJa = s => /[぀-ヿ一-鿿]/.test(String(s || ''))
const RANK = { low: 0, medium: 1, high: 2 }
const minConf = (...cs) => cs.filter(Boolean).reduce((a, c) => (RANK[c] < RANK[a] ? c : a), 'high')

// ---------------- Sample files for the demo ----------------
export const SAMPLE_FILES = {
  sowa: { name: SOWA_FILE, size: 1683260, pages: 4, sample: 'sowa' },
  p001: { name: 'Sample_001_84656.pdf', size: 912400, pages: 1, sample: 'p001' },
  big: { name: 'catalog_all_2025.pdf', size: 126 * 1048576, pages: 212, sample: 'big' },
  broken: { name: 'scan_broken.pdf', size: 2411000, pages: -1, sample: 'broken' },
  excel002: { name: SAMPLES.excel002.file, size: SAMPLES.excel002.size, sample: 'excel002' },
  csv003: { name: SAMPLES.csv003.file, size: SAMPLES.csv003.size, sample: 'csv003' },
  excel004: { name: SAMPLES.excel004.file, size: SAMPLES.excel004.size, sample: 'excel004' },
  media1: { name: '7110_05.jpg', size: 9836, truth: '7110' },
  media2: { name: '1022-00_03.jpg', size: 8590, truth: '1022-00' },
  media3: { name: 'IMG_0412.jpg', size: 11123, truth: '9511' },
  media4: { name: 'IMG_0413.jpg', size: 12262, truth: '7303' },
  mediaBad: { name: 'drawing.dwg', size: 52000 },
}

// ---------------- File validation (FR-FP-005/006/007) ----------------
async function countPdfPages(file) {
  try {
    const txt = new TextDecoder('latin1').decode(new Uint8Array(await file.arrayBuffer()))
    if (!txt.startsWith('%PDF')) return -1
    return (txt.match(/\/Type\s*\/Page(?!s)/g) || []).length
  } catch { return -1 }
}
const EXT = { pdf: ['pdf'], sheet: ['xlsx', 'xls', 'csv'], media: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'mp4', 'mov'] }
const KIND = { pdf: 'PDF', sheet: 'Excel / CSV', media: 'jpg / png / mp4' }

/** Returns [{name,size,pages,ok,reason:{k,vars},raw,sample,truth}]. reason keys map to i18n `imp.err.*`. */
export async function checkFiles(list, tab) {
  const LIMITS = getLimits(), max = LIMITS.mb * 1048576, out = []
  for (const f of list) {
    const e = { name: f.name, size: f.size, ok: true, reason: null, pages: f.pages, sample: f.sample, truth: f.truth, raw: f instanceof File ? f : null }
    const ext = f.name.split('.').pop().toLowerCase()
    if (!EXT[tab].includes(ext)) { e.ok = false; e.reason = { k: 'type', vars: { t: KIND[tab] } } }
    else if (tab === 'pdf') {
      if (e.raw) e.pages = await countPdfPages(e.raw)
      if (e.pages === -1) { e.ok = false; e.reason = { k: 'read' } }
      else if (e.size > max) { e.ok = false; e.reason = { k: 'size', vars: { mb: LIMITS.mb } } }
      else if (e.pages > LIMITS.pages) { e.ok = false; e.reason = { k: 'pages', vars: { n: e.pages, max: LIMITS.pages } } }
    } else if (e.size > max) { e.ok = false; e.reason = { k: 'size', vars: { mb: LIMITS.mb } } }
    out.push(e)
  }
  // Total per upload (FR-FP-006)
  const ok = out.filter(x => x.ok)
  if (ok.reduce((a, b) => a + b.size, 0) > max || ok.reduce((a, b) => a + (b.pages > 0 ? b.pages : 0), 0) > LIMITS.pages)
    ok.forEach(x => { x.ok = false; x.reason = { k: 'total', vars: { mb: LIMITS.mb, p: LIMITS.pages } } })
  out.filter(x => !x.ok).forEach(x => addLog('error', `Import read/size error: ${x.name} (${x.reason.k})`))
  return out
}

// ---------------- Rows, validation ----------------
const existingFor = r => {
  const c = r.fields.code.v, j = r.fields.jan.v
  return allProducts().find(p => (c && p.partNumber === String(c)) || (j && p.jan === String(j)))
}
export function validateRow(r, kind) {
  const errors = []
  const ex = existingFor(r)   // an update of a registered product may leave name empty (it keeps the existing one)
  getFieldDefs().filter(f => f.required && r.fields[f.key]).forEach(({ key: k }) => { if (!String(r.fields[k].v ?? '').trim() && !(ex && k === 'name')) errors.push({ k: 'missing', f: k }) })
  if (r.fields.price.v !== '' && isNaN(r.fields.price.v)) errors.push({ k: 'price' })
  if (r.fields.jan.v && !janValid(String(r.fields.jan.v))) errors.push({ k: 'jan' })
  ;(r.variants || []).forEach(v => { if (v.jan && !janValid(v.jan)) errors.push({ k: 'janVar', s: v.size || v.color }) })
  if (kind === 'pdf' && !r.images.length) errors.push({ k: 'noImage' })
  r.errors = errors
  r.conf = minConf(r.fields.code.c, r.fields.name.c, r.fields.price.c, r.fields.spec.c)
  r.cat = ex ? 'update' : 'new'
  if (!r.registered) r.status = errors.length ? 'error' : r.edited ? 'edited' : 'importable'
  return r
}
const mkRow = (o, kind) => {
  const f = o.fields
  f.nameEn = f.nameEn || { v: isJa(f.name.v) ? enName(f.name.v) : f.name.v, c: 'medium', note: 'pv.noteTranslated' }
  f.specEn = f.specEn || { v: '', c: 'medium', note: isJa(f.spec.v) ? 'pv.noteNoTranslation' : null }
  return validateRow({ id: uid('r'), fields: f, images: o.images || [], variants: o.variants || [], page: o.page, src: o.src, extra: o.extra || {}, status: 'importable', errors: [], edited: false, registered: false }, kind)
}

// ---------------- PDF extraction (simulated) ----------------
function specConf(c) {
  if (!c.material || !c.size) return { c: 'low', note: 'pv.noteSpecMissing' }
  if ((c.material.match(/[%％]/g) || []).length > 3 && !/表|裏|中綿|本体/.test(c.material)) return { c: 'medium', note: 'pv.noteSpecMerged' }
  return { c: 'high' }
}
const yen = n => '¥' + Number(n).toLocaleString('en-US')
function pdfRowsFromCatalog(fileName) {
  return catalogItems.map(c => {
    const sc = specConf(c), sp = specsFromCatalog(c)
    const nameC = /^（/.test(c.name) ? { c: 'medium', note: 'pv.noteNameLayout' } : { c: 'high' }
    return mkRow({
      fields: {
        supplier: { v: MAKER, c: 'medium', note: 'pv.noteFromFile' }, maker: { v: MAKER, c: 'medium', note: 'pv.noteFromFile' },
        code: { v: c.code, c: 'high' }, jan: { v: '', c: 'low', note: 'pv.noteNoJan' }, name: { v: c.name, ...nameC },
        price: { v: c.price, c: 'high', note: 'pv.notePrice', noteVars: { p: yen(c.priceTax) } }, spec: { v: sp.specsJa, c: sc.c, note: sc.note },
        specEn: { v: sp.specsEn, c: 'medium', note: 'pv.noteTranslated' },
      },
      images: c.imgs.map((x, k) => ({ file: x, main: k === 0 })), page: c.page, src: fileName,
      extra: { material: c.material, size: c.size, colors: c.colors, priceTax: c.priceTax },
    }, 'pdf')
  })
}
function pdf001Rows(fileName) {
  const e = SAMPLES.pdf001Example
  return [mkRow({
    fields: {
      supplier: { v: '', c: 'low', note: 'pv.noteNotFound' }, maker: { v: '', c: 'low', note: 'pv.noteNotFound' }, code: { v: e.code, c: 'high' },
      jan: { v: '', c: 'low', note: 'pv.noteNoJan' }, name: { v: e.name, c: 'high' }, price: { v: e.price, c: 'high' }, spec: { v: e.spec, c: 'high' },
    },
    images: ['01', '02', '03', '04', '05', '06', '07'].map((n, k) => ({ file: `84656_${n}.jpg`, main: k === 0 })), page: 1, src: fileName, extra: { priceTax: Math.round(e.price * 1.1) },
  }, 'pdf')]
}

/** Run the (simulated) extraction for the accepted PDFs. */
export function extractPdf(files, extractSecs) {
  let rows = [], simulated = false
  files.forEach(f => {
    if (f.sample === 'p001') rows = rows.concat(pdf001Rows(f.name))
    else { if (f.sample !== 'sowa') simulated = true; rows = rows.concat(pdfRowsFromCatalog(f.name)) }
  })
  const s = { kind: 'pdf', files: files.map(f => ({ name: f.name, size: f.size, pages: f.pages, sample: f.sample })), rows, simulated, startedAt: Date.now(), shownAt: Date.now(), extractSecs, corrections: 0, lowCorrected: 0 }
  addLog('operation', `PDF import: ${s.files.map(f => f.name).join(', ')} — ${rows.length} items extracted (${rows.filter(r => r.status === 'error').length} errors)`)
  return s
}

// ---------------- Excel / CSV ----------------
export function parseCSV(text) {
  const rows = []; let row = [], cur = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += c }
    else if (c === '"') q = true
    else if (c === ',') { row.push(cur); cur = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = '' }
    else cur += c
  }
  if (cur || row.length) { row.push(cur); rows.push(row) }
  return rows.filter(r => r.some(x => String(x).trim()))
}
function suggestField(col) {
  const n = norm(col)
  const FIELDS = getFieldDefs()
  for (const f of FIELDS) if (f.syn.some(s => norm(s) === n)) return { key: f.key, c: ['得意先コード', '下代'].includes(col) ? 'medium' : 'high' }
  for (const f of FIELDS) if (f.syn.some(s => norm(s).length > 1 && (n.includes(norm(s)) || norm(s).includes(n)))) return { key: f.key, c: 'medium' }
  return { key: 'ignore', c: null }
}
/** Read a sheet (real CSV, sample, or simulated Excel) and suggest a column mapping. Returns a session at step 'map', or null if unreadable. */
export async function startSheet(f) {
  let sheet
  if (f.sample) sheet = clone(SAMPLES[f.sample])
  else if (f.raw && f.name.toLowerCase().endsWith('.csv')) {
    const buf = await f.raw.arrayBuffer()
    let txt = new TextDecoder('utf-8').decode(buf)
    if (txt.includes('�')) { try { txt = new TextDecoder('shift_jis').decode(buf) } catch { /* keep utf-8 */ } }  // Japanese CSVs are often Shift-JIS
    const rows = parseCSV(txt.replace(/^﻿/, ''))
    if (rows.length < 2) return null
    sheet = { file: f.name, kind: 'csv', size: f.size, columns: rows[0], rows: rows.slice(1) }
  } else if (f.raw && f.name.toLowerCase().endsWith('.xlsx')) {
    try {
      const { readSheet } = await import('read-excel-file/universal-single-thread')   // loaded only when an Excel file is used
      const data = (await readSheet(await f.raw.arrayBuffer())).filter(r => r.some(c => c !== null && String(c).trim() !== ''))
      if (data.length < 2) return null
      const cell = c => (c == null ? '' : c instanceof Date ? c.toISOString().slice(0, 10) : typeof c === 'number' ? c : String(c).trim())
      const columns = data[0].map(c => String(cell(c))), n = columns.length
      sheet = { file: f.name, kind: 'xlsx', size: f.size, columns, rows: data.slice(1).map(r => Array.from({ length: n }, (_, i) => cell(r[i]))) }
    } catch { return null }
  } else { sheet = clone(SAMPLES.excel004); sheet.file = f.name; sheet.simulated = true }   // old .xls files are still simulated
  // exact name matches first, then partial; each system field is suggested for one column only
  const mapping = sheet.columns.map(() => ({ key: 'ignore', c: null })), taken = new Set()
  ;[true, false].forEach(exactPass => sheet.columns.forEach((c, i) => {
    if (mapping[i].key !== 'ignore') return
    const g = suggestField(c); if (g.key === 'ignore' || taken.has(g.key)) return
    const exact = g.c === 'high' || getFieldDefs().some(x => x.syn.some(s => norm(s) === norm(c)))
    if (exact === exactPass) { mapping[i] = g; taken.add(g.key) }
  }))
  return { kind: 'sheet', sheet, mapping, group: true, bulk: { maker: '', supplier: '' }, step: 'map', rows: [], startedAt: Date.now(), corrections: 0, lowCorrected: 0, files: [{ name: sheet.file, size: sheet.size }] }
}

/** Turn mapped columns into import rows. Rows with the same part number + size/colour are grouped into one product with variants. */
export function applyMapping(s) {
  const m = s.mapping, idx = k => m.findIndex(x => x.key === k)
  const get = (row, k) => { const i = idx(k); return i < 0 ? '' : row[i] }
  const cf = k => { const i = idx(k); return i < 0 ? null : m[i].c }
  const items = s.sheet.rows.map(row => {
    // columns mapped to 'spec' or to an Admin-added custom field are appended to the specification info
    const spec = m.map((x, i) => (x.key === 'spec' || (x.key !== 'ignore' && !CORE_FIELDS.includes(x.key)) ? `${s.sheet.columns[i]}：${row[i]}` : null)).filter(Boolean)
    const name = String(get(row, 'name') || ''), nn = name.normalize('NFKC')   // half-width kana -> full-width
    return { supplier: get(row, 'supplier') || s.bulk.supplier, maker: get(row, 'maker') || s.bulk.maker, code: String(get(row, 'code') || ''), jan: String(get(row, 'jan') || ''),
      name: nn, normalized: nn !== name, price: get(row, 'price'), spec: spec.join('　'), color: String(get(row, 'color') || '').normalize('NFKC'), size: String(get(row, 'size') || '') }
  })
  const mk = (it, variants) => mkRow({
    fields: {
      supplier: { v: it.supplier, c: it.supplier ? (cf('supplier') || 'high') : 'low', note: !cf('supplier') && it.supplier ? 'pv.noteBulk' : null },
      maker: { v: it.maker, c: it.maker ? (cf('maker') || 'high') : 'low', note: it.maker ? (!cf('maker') ? 'pv.noteBulk' : null) : 'pv.noteNotFound' },
      code: { v: it.code, c: cf('code') || 'low' },
      jan: { v: variants.length ? '' : it.jan, c: variants.length ? 'high' : (cf('jan') || 'low'), note: variants.length ? 'pv.noteJanVariants' : null },
      name: { v: it.name, c: it.name ? (it.normalized ? 'medium' : (cf('name') || 'high')) : 'low', note: it.normalized ? 'pv.noteKana' : (!it.name ? 'pv.noteNotFound' : null) },
      price: { v: it.price === '' ? '' : Number(it.price), c: cf('price') || 'low', note: cf('price') === 'medium' ? 'pv.notePriceCol' : null },
      spec: { v: [it.spec, variants.length ? `カラー：${[...new Set(variants.map(v => v.color))].join('／')}　サイズ：${variants.map(v => v.size).join('・')}` : ''].filter(Boolean).join('　'), c: 'high' },
    }, variants, src: s.sheet.file,
  }, 'sheet')
  let rows
  if (s.group && idx('code') >= 0 && (idx('size') >= 0 || idx('color') >= 0)) {
    const groups = {}; items.forEach(it => (groups[it.code] = groups[it.code] || []).push(it))
    rows = Object.values(groups).map(g => mk(g[0], g.length > 1 ? g.map(it => ({ color: it.color, size: it.size, jan: it.jan })) : []))
  } else rows = items.map(it => mk(it, []))
  addLog('operation', `Sheet import: ${s.sheet.file} — ${items.length} rows → ${rows.length} products (${rows.filter(r => r.status === 'error').length} errors)`)
  return { ...s, rows, step: 'preview', shownAt: Date.now() }
}

// ---------------- Media ----------------
/** Build media items with automatic product suggestions (by file name, else by the sample's "visual" truth). */
export async function startMedia(files) {
  const all = allProducts()
  const items = []
  for (const f of files) {
    const isVid = /\.(mp4|mov)$/i.test(f.name), base = f.name.replace(/\.[^.]+$/, '')
    let img = {}
    if (f.raw && !isVid) img = { src: await shrinkImage(f.raw) }                          // persisted as a small data URL
    else if (!f.raw && !isVid) img = { file: f.name, media: true }                       // sample photo shipped in public/assets/media
    let suggest = null
    const hit = all.find(p => base === p.partNumber || base.startsWith(p.partNumber + '_') || base.startsWith(p.partNumber + '-'))
    if (hit) suggest = { pid: hit.id, conf: 'high', by: 'filename' }
    else if (f.truth) { const p = all.find(x => x.partNumber === f.truth); if (p) suggest = { pid: p.id, conf: 'medium', by: 'visual' } }
    items.push({ id: uid('m'), name: f.name, ...img, size: f.size, type: isVid ? 'video' : 'image', suggest, target: suggest ? suggest.pid : '', role: 'sub', decision: suggest ? 'pending' : 'unmatched' })
  }
  addLog('operation', `Media import: ${files.length} files — ${items.filter(i => i.suggest).length} auto-matched`)
  return { kind: 'media', items, files: files.map(f => ({ name: f.name, size: f.size })), startedAt: Date.now() }
}
export function shrinkImage(file, max = 640) {
  return new Promise(res => {
    const r = new FileReader()
    r.onload = () => {
      const im = new Image()
      im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.75)) }
      im.onerror = () => res(r.result); im.src = r.result
    }
    r.readAsDataURL(file)
  })
}

// ---------------- Register ----------------
const supplierIdFor = name => {
  const n = String(name || '').toLowerCase(); if (!n) return ''
  return SUPPLIERS.find(s => s.name.toLowerCase().includes(n) || n.includes(s.name.toLowerCase().split(' ')[0]) || s.nameJa.includes(name))?.id || ''
}
function productFromRow(r, user, submit) {
  const F = Object.fromEntries(Object.entries(r.fields).map(([k, f]) => [k, f.v]))
  const now = new Date().toISOString()
  const ja = isJa(F.name)
  const price = Number(F.price), tax = r.extra.priceTax || Math.round(price * 1.1)
  const p = {
    partNumber: String(F.code), jan: F.jan || '', supplierId: supplierIdFor(F.supplier), supplierName: F.supplier || '', manufacturer: F.maker || '',
    nameJa: ja ? F.name : '', nameEn: ja ? (F.nameEn || '') : F.name,
    price, priceTax: tax, specsJa: isJa(F.spec) ? F.spec : '', specsEn: isJa(F.spec) ? (F.specEn || '') : F.spec,
    material: r.extra.material || '', size: r.extra.size || '', colors: r.extra.colors || [...new Set(r.variants.map(v => v.color))].filter(Boolean),
    images: r.images.map(i => ({ ...i })), variants: r.variants, status: submit ? 'pending' : 'draft', source: r.src + (r.page ? ' p.' + r.page : ''),
  }
  return { p, now }
}

/** Register selected rows: new products are created, existing ones (same part number or JAN) are updated. Returns {created, updated}. */
export function registerRows(rows, user, submit) {
  let created = 0, updated = 0
  commitProducts(all => {
    rows.forEach(r => {
      const { p, now } = productFromRow(r, user, submit)
      const ex = all.find(x => (p.partNumber && x.partNumber === p.partNumber) || (p.jan && x.jan === p.jan))
      if (ex) {
        // blank values never overwrite what is already registered
        const given = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== '' && !(typeof v === 'number' && isNaN(v)) && !(Array.isArray(v) && !v.length)))
        Object.assign(ex, { ...given,
          flags: { public: false, approved: false, ecUsable: false }, updatedBy: user.id, updatedAt: now.slice(0, 10) })
        ex.history.push({ at: now, by: user.id, action: 'registered', comment: r.src })
        if (submit) ex.history.push({ at: now, by: user.id, action: 'submitted', comment: '' })
        ex.versions.push({ v: (ex.versions.at(-1)?.v || 0) + 1, at: now, by: user.id, note: 'Updated by import: ' + r.src })
        updated++
      } else {
        const id = all.some(x => x.id === 'p_' + p.partNumber) ? uid('p') : 'p_' + p.partNumber
        all.unshift({ id, ...p, ecDescEn: '', ecDescJa: '', flags: { public: false, approved: false, ecUsable: false }, createdBy: user.id, createdAt: now, updatedBy: user.id, updatedAt: now.slice(0, 10), registrant: user.id,
          history: [{ at: now, by: user.id, action: 'registered', comment: r.src }, ...(submit ? [{ at: now, by: user.id, action: 'submitted', comment: '' }] : [])],
          versions: [{ v: 1, at: now, by: user.id, note: 'Import: ' + r.src }] })
        created++
      }
    })
    return all
  })
  addLog('operation', `Registered from import: ${created} new, ${updated} updated${submit ? ' (submitted for approval)' : ''}`, user.id)
  return { created, updated }
}

/** Link accepted media to products; everything else not rejected goes to the media library. */
export function applyMedia(s, user, addToLibrary) {
  let linked = 0, lib = 0
  const items = s.items.map(m => ({ ...m }))
  const toLib = []
  commitProducts(all => {
    items.forEach(m => {
      if (['applied', 'library'].includes(m.decision)) return
      const p = m.decision === 'accepted' && m.target ? all.find(x => x.id === m.target) : null
      if (p) {
        if (m.role === 'main') p.images.forEach(i => (i.main = false))
        p.images.push({ file: m.file, src: m.src, media: !!m.file, name: m.name, type: m.type, main: m.role === 'main' || !p.images.length })
        p.updatedBy = user.id; p.updatedAt = new Date().toISOString().slice(0, 10)
        p.history.push({ at: new Date().toISOString(), by: user.id, action: 'registered', comment: 'Media: ' + m.name })
        p.versions.push({ v: (p.versions.at(-1)?.v || 0) + 1, at: new Date().toISOString(), by: user.id, note: 'Media linked: ' + m.name })
        m.decision = 'applied'; linked++
      } else if (m.decision !== 'rejected') {
        const target = all.find(x => x.id === m.target)
        toLib.push({ id: m.id, file: m.file, src: m.src, media: !!m.file, name: m.name, type: m.type, origin: 'upload', source: 'Upload', status: 'unassigned', suggest: target ? { code: target.partNumber, conf: m.suggest?.conf || 'low', by: m.suggest?.by || 'manual' } : null })
        m.decision = 'library'; lib++
      }
    })
    return all
  })
  if (toLib.length) addToLibrary(toLib)
  addLog('operation', `Media linked: ${linked}, moved to library: ${lib}`, user.id)
  return { session: { ...s, items }, linked, lib }
}

// ---------------- KPI record (PoC Goals 1 and 2) ----------------
export const getKpi = () => load('kpi', [])
export function recordKpi(s, items) {
  const lowTotal = s.rows.reduce((a, r) => a + Object.values(r.fields).filter(f => f.c === 'low' || f.note === 'pv.noteUser').length, 0)
  save('kpi', [...getKpi(), { at: new Date().toISOString(), kind: s.kind, file: s.files.map(f => f.name).join(', '), items, extractSecs: s.extractSecs || 0, reviewSecs: (Date.now() - (s.shownAt || s.startedAt)) / 1000, corrections: s.corrections || 0, lowCorrected: s.lowCorrected || 0, lowTotal }])
}
export { validateRow as revalidate }
