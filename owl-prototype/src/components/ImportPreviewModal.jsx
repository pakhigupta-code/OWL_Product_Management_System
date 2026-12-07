// Preview popup for one imported row (FR-FP-003/004, FR-MP-003): shows extracted values with confidence,
// highlights low-confidence / empty fields, lets the user edit, choose main image, add library photos, then "Keep".
import { Fragment, useState } from 'react'
import { useApp } from '../context/AppContext'
import { unassignedMedia } from '../services/mediaService'
import { getFieldDefs } from '../services/fieldService'
import Modal from './Modal'
import ProductImage from './ProductImage'
import ConfBadge from './ConfBadge'
import { janValid } from '../utils/format'

const input = 'w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-100'
const ORDER = ['maker', 'code', 'jan', 'name', 'nameEn', 'price', 'supplier', 'spec', 'specEn']

export default function ImportPreviewModal({ row, list, onNav, onKeep, onClose }) {
  const { t } = useApp()
  const ro = row.status === 'registered'
  const [form, setForm] = useState(() => Object.fromEntries(Object.entries(row.fields).map(([k, f]) => [k, f.v])))
  const [images, setImages] = useState(() => JSON.parse(JSON.stringify(row.images)))
  const [variants, setVariants] = useState(() => JSON.parse(JSON.stringify(row.variants)))
  const [cur, setCur] = useState(0)
  const [pick, setPick] = useState(false)
  const idx = list.findIndex(r => r.id === row.id)
  const used = new Set(images.map(i => i.mediaId).filter(Boolean))
  const code = String(row.fields.code.v)
  const lib = unassignedMedia().filter(m => m.type === 'image' && !used.has(m.id)).sort((a, b) => (b.suggest?.code === code) - (a.suggest?.code === code))
  const REQ = getFieldDefs().filter(f => f.required).map(f => f.key)

  const renderField = (k, area, type) => {
    const f = row.fields[k], empty = form[k] === '' || form[k] == null
    const lvl = empty ? 'low' : f.c
    const border = lvl === 'low' ? 'border-red-400 bg-red-50/40' : lvl === 'medium' ? 'border-amber-400 bg-amber-50/40' : 'border-line'
    return (
      <>
        <div className="pt-2 text-xs font-medium text-gray-500">{t('field.' + k)}{REQ.includes(k) && <span className="text-red-500"> *</span>}</div>
        <div>
          <div className="flex items-start gap-2">
            {area
              ? <textarea rows={6} readOnly={ro} className={`${input} ${border}`} value={form[k] ?? ''} onChange={e => setForm({ ...form, [k]: e.target.value })} />
              : <input type={type} readOnly={ro} className={`${input} ${border}`} value={form[k] ?? ''} onChange={e => setForm({ ...form, [k]: e.target.value })} />}
            <span className="pt-2"><ConfBadge level={empty ? 'low' : f.c} /></span>
          </div>
          {f.note && <div className="mt-0.5 text-[11px] text-gray-500">ⓘ {t(f.note, f.noteVars)}</div>}
        </div>
      </>
    )
  }

  const setMain = i => setImages(images.map((x, k) => ({ ...x, main: k === i })))
  const addLib = m => { setImages([...images, { file: m.file, src: m.src, media: !!m.file, name: m.name, mediaId: m.id, main: !images.length }]); setPick(false) }
  const keep = () => onKeep(row.id, form, images, variants)

  return (
    <Modal wide onClose={onClose} title={<span>{t('pv.title')} <span className="text-sm font-normal text-gray-500">{row.src}{row.page ? ' · p.' + row.page : ''}</span></span>}
      footer={<>
        <div className="mr-auto flex items-center gap-2 text-sm text-gray-500">
          <button disabled={idx <= 0} onClick={() => onNav(list[idx - 1].id)} className="rounded-lg border border-line px-2.5 py-1 hover:bg-gray-50 disabled:opacity-40">‹ {t('pv.prev')}</button>
          <span>{idx + 1} / {list.length}</span>
          <button disabled={idx >= list.length - 1} onClick={() => onNav(list[idx + 1].id)} className="rounded-lg border border-line px-2.5 py-1 hover:bg-gray-50 disabled:opacity-40">{t('pv.next')} ›</button>
        </div>
        <button onClick={onClose} className="rounded-lg border border-line px-4 py-2 text-sm hover:bg-gray-50">{t('pv.close')}</button>
        {!ro && <button onClick={keep} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">{t('pv.keep')}</button>}
      </>}>
      {row.errors.length > 0 && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{row.errors.map((e, i) => <div key={i}>{t('imp.err.' + e.k, { f: e.f ? t('field.' + e.f) : '', s: e.s })}</div>)}</div>}
      <div className="grid gap-6 md:grid-cols-[300px_1fr]">
        <div>
          <ProductImage image={images[Math.min(cur, images.length - 1)]} className="aspect-square w-full" rounded="rounded-xl" />
          {images.length > 1 && <div className="mt-2 grid grid-cols-5 gap-1.5">{images.map((im, i) => (
            <button key={i} onClick={() => setCur(i)} className={`relative overflow-hidden rounded-lg ring-2 ${i === cur ? 'ring-brand-500' : 'ring-transparent'}`}>
              <ProductImage image={im} className="aspect-square w-full" rounded="" />{im.main && <span className="absolute left-0 top-0 rounded-br bg-brand-600 px-1 text-[9px] font-semibold text-white">{t('pv.main')}</span>}
            </button>))}</div>}
          {!ro && images.length > 0 && !images[Math.min(cur, images.length - 1)]?.main && <button onClick={() => setMain(Math.min(cur, images.length - 1))} className="mt-2 rounded-lg border border-line px-2.5 py-1 text-xs hover:bg-gray-50">{t('pv.setMain')}</button>}
          {!ro && (
            <div className="mt-3">
              <button onClick={() => setPick(p => !p)} className="text-sm font-medium text-brand-700">＋ {t('pv.addImg')} <span className="text-gray-400">({lib.length})</span></button>
              {pick && <div className="mt-2 grid max-h-52 grid-cols-3 gap-1.5 overflow-y-auto">{lib.slice(0, 18).map(m => (
                <button key={m.id} onClick={() => addLib(m)} className="rounded-lg border border-line p-1 text-left hover:border-brand-500">
                  <ProductImage image={m} className="h-16 w-full" rounded="rounded" />
                  {m.suggest?.code === code && <div className="mt-0.5 flex items-center gap-1 text-[10px]"><ConfBadge level={m.suggest.conf} /> {t('pv.suggested')}</div>}
                </button>))}</div>}
            </div>
          )}
        </div>
        <div>
          <div className="grid grid-cols-[130px_1fr] gap-x-3 gap-y-2">
            {ORDER.map(k => <Fragment key={k}>{renderField(k, k === 'spec' || k === 'specEn', k === 'price' ? 'number' : 'text')}</Fragment>)}
          </div>
          {variants.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-semibold">{t('pv.variants')} ({variants.length})</h3>
              <table className="mt-1 w-full text-sm"><thead className="text-left text-xs text-gray-500"><tr><th className="py-1">{t('field.color')}</th><th>{t('field.size')}</th><th>JAN</th></tr></thead>
                <tbody>{variants.map((v, i) => (<tr key={i} className="border-t border-line"><td className="py-1">{v.color}</td><td>{v.size}</td>
                  <td><input readOnly={ro} className={`${input} ${janValid(v.jan) ? 'border-line' : 'border-red-400'} !py-1 font-mono text-xs`} value={v.jan} onChange={e => setVariants(variants.map((x, k) => (k === i ? { ...x, jan: e.target.value } : x)))} /></td></tr>))}</tbody></table>
            </div>
          )}
          <div className="mt-3 text-xs text-gray-500">{t('pv.legend')}</div>
        </div>
      </div>
    </Modal>
  )
}
