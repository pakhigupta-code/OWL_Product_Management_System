// Export products to CSV / Excel with an optional ZIP of images (FR-PG-001..005). Runs entirely in the browser.
// Text columns (name, specs, EC description) are exported in the language the user chooses (decision 2: both stored).
import { SUPPLIERS } from '../data/suppliers'
import { imgUrl, mediaUrl } from '../data/products'
import { enColor, enMaterial, enSize } from '../data/translate'
import { getUser } from './userService'
import { addLog } from './logService'
import { fmtDate } from '../utils/format'

export const EXPORT_COLS = ['supplier', 'maker', 'code', 'name', 'jan', 'price', 'priceTax', 'spec', 'material', 'size', 'colors', 'ecDescription', 'mainImage', 'status', 'public', 'ecUsable', 'updatedAt', 'updatedBy']
// Column label keys: the first group reuses the field names, the rest live under `xcol`
const FIELD_COLS = ['supplier', 'maker', 'code', 'name', 'jan', 'price', 'spec']
export const colLabel = (c, t) => t((FIELD_COLS.includes(c) ? 'field.' : 'xcol.') + c)

const imageUrl = im => (im.src ? im.src : im.media ? mediaUrl(im.file) : imgUrl(im.file))

/** Value of one column for one product. ctx = { lang, t }. */
export function exportValue(p, c, { lang, t }) {
  const ja = lang === 'ja', txt = (a, b) => (ja ? a || b : b || a) || ''
  switch (c) {
    case 'supplier': { const s = SUPPLIERS.find(x => x.id === p.supplierId); return s ? (ja ? s.nameJa : s.name) : p.supplierName || '' }
    case 'maker': return p.manufacturer || ''
    case 'code': return p.partNumber
    case 'name': return txt(p.nameJa, p.nameEn)
    case 'spec': return txt(p.specsJa, p.specsEn)
    case 'ecDescription': return txt(p.ecDescJa, p.ecDescEn)
    case 'material': return ja ? p.material || '' : enMaterial(p.material)
    case 'size': return ja ? p.size || '' : enSize(p.size)
    case 'colors': return (p.colors || []).map(x => (ja ? x : enColor(x))).join(ja ? '／' : ' / ')
    case 'mainImage': { const m = p.images.find(i => i.main) || p.images[0]; return m ? m.name || m.file || '' : '' }
    case 'status': return t('status.' + p.status)
    case 'public': return t(p.flags.public ? 'pd.public' : 'xcol.private')
    case 'ecUsable': return t(p.flags.ecUsable ? 'xcol.yes' : 'xcol.no')
    case 'updatedAt': return fmtDate(p.updatedAt)
    case 'updatedBy': { const u = getUser(p.updatedBy); return u ? (ja ? u.nameJa : u.name) : p.updatedBy }
    default: return p[c] ?? ''
  }
}

const esc = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]))
export function toCSV(rows, cols, ctx) {
  const q = v => { v = String(v ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v }
  return '﻿' + [cols.map(c => q(colLabel(c, ctx.t))).join(','), ...rows.map(p => cols.map(c => q(exportValue(p, c, ctx))).join(','))].join('\r\n')   // BOM so Excel reads Japanese
}
export function toXLS(rows, cols, ctx) {   // SpreadsheetML: opens in Excel without a library
  const cell = v => `<Cell><Data ss:Type="${typeof v === 'number' ? 'Number' : 'String'}">${esc(v)}</Data></Cell>`
  return `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="OWL"><Table>
<Row>${cols.map(c => cell(colLabel(c, ctx.t))).join('')}</Row>
${rows.map(p => `<Row>${cols.map(c => cell(exportValue(p, c, ctx))).join('')}</Row>`).join('\n')}
</Table></Worksheet></Workbook>`
}

function download(name, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type })
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click()
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1000)
}

// Minimal ZIP writer (store, no compression)
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })()
const crc32 = u8 => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0 }
export function makeZip(files) {   // files: [{ name, data: Uint8Array }]
  const enc = new TextEncoder(), parts = [], central = []; let off = 0
  files.forEach(f => {
    const nm = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length
    const h = new DataView(new ArrayBuffer(30))
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true)
    h.setUint32(14, crc, true); h.setUint32(18, sz, true); h.setUint32(22, sz, true); h.setUint16(26, nm.length, true)
    parts.push(new Uint8Array(h.buffer), nm, f.data)
    const c = new DataView(new ArrayBuffer(46))
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true)
    c.setUint32(16, crc, true); c.setUint32(20, sz, true); c.setUint32(24, sz, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true)
    central.push(new Uint8Array(c.buffer), nm)
    off += 30 + nm.length + sz
  })
  const e = new DataView(new ArrayBuffer(22))
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true)
  e.setUint32(12, central.reduce((a, b) => a + b.length, 0), true); e.setUint32(16, off, true)
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' })
}

/** Download the file (and the image ZIP). Returns { zipped, skipped } so the UI can tell the user if images were unreadable. */
export async function exportProducts(rows, cols, fmt, withZip, label, ctx, user) {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, ''), safe = String(label).replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40)
  if (fmt === 'csv') download(`OWL_${safe}_${stamp}.csv`, toCSV(rows, cols, ctx), 'text/csv;charset=utf-8')
  else download(`OWL_${safe}_${stamp}.xls`, toXLS(rows, cols, ctx), 'application/vnd.ms-excel')
  let zipped = 0, skipped = 0
  if (withZip) {
    const files = []
    for (const p of rows) for (const [k, im] of p.images.entries()) {
      if (im.type === 'video') { skipped++; continue }
      try {
        const buf = await fetch(imageUrl(im)).then(r => { if (!r.ok) throw new Error('x'); return r.arrayBuffer() })
        files.push({ name: `${p.partNumber}/${String(k + 1).padStart(2, '0')}_${im.name || im.file || 'image.jpg'}`, data: new Uint8Array(buf) })
      } catch { skipped++ }
    }
    zipped = files.length
    if (files.length) download(`OWL_${safe}_${stamp}_images.zip`, makeZip(files), 'application/zip')
  }
  addLog('operation', `Export ${fmt.toUpperCase()}${withZip ? ' + images ZIP' : ''}: ${rows.length} products`, user?.id)
  return { zipped, skipped }
}
