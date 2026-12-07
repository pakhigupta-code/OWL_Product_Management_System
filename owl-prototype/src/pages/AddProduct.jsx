// Add Product (SCM only): register a product by hand, without a file import (FR-PM-001, workflow 20).
// Same validation as the preview popup. Save as draft, or save and send straight to the approver.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { getSuppliers, allProducts, createProduct, submitProduct } from '../services/productService'
import { unassignedMedia, removeMedia } from '../services/mediaService'
import { shrinkImage } from '../services/importService'
import { addLog } from '../services/logService'
import { janValid } from '../utils/format'
import ProductImage from '../components/ProductImage'

const input = 'w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'
const btn = 'rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-40'
const primary = btn + ' bg-brand-600 text-white hover:bg-brand-700'
const ghost = btn + ' border border-line bg-white hover:bg-gray-50'
const BLANK = { manufacturer: '', partNumber: '', jan: '', nameEn: '', nameJa: '', price: '', supplierId: '', specsEn: '', specsJa: '' }

export default function AddProduct() {
  const { t, lang, user, toast } = useApp()
  const nav = useNavigate()
  const [form, setForm] = useState(BLANK)
  const [images, setImages] = useState([])
  const [errs, setErrs] = useState({})
  const [cur, setCur] = useState(0)
  const [busy, setBusy] = useState(false)
  const suppliers = getSuppliers()
  const lib = unassignedMedia().filter(m => m.type === 'image' && !images.some(i => i.mediaId === m.id)).slice(0, 24)
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const validate = () => {
    const e = {}
    if (!form.partNumber.trim()) e.partNumber = t('add.required')
    else if (allProducts().some(p => p.partNumber === form.partNumber.trim())) e.partNumber = t('add.dupCode')
    if (!form.nameEn.trim() && !form.nameJa.trim()) e.nameEn = t('add.nameReq')
    if (form.price === '' || isNaN(form.price) || Number(form.price) <= 0) e.price = t('add.priceInvalid')
    if (!janValid(form.jan.trim())) e.jan = t('add.janInvalid')
    return e
  }

  async function save(submit) {
    const e = validate(); setErrs(e)
    if (Object.keys(e).length) { toast(t('add.fixErrors'), 'err'); return }
    setBusy(true)
    const price = Number(form.price), code = form.partNumber.trim()
    const sup = suppliers.find(s => s.id === form.supplierId)
    const p = await createProduct({
      id: 'p_' + code, partNumber: code, jan: form.jan.trim(), supplierId: form.supplierId, supplierName: sup ? sup.name : '', manufacturer: form.manufacturer.trim(),
      nameEn: form.nameEn.trim(), nameJa: form.nameJa.trim(), price, priceTax: Math.round(price * 1.1), specsEn: form.specsEn, specsJa: form.specsJa,
      material: '', size: '', colors: [], ecDescEn: '', ecDescJa: '', variants: [], source: t('add.manual'),
      images: images.map(({ file, src, media, name, type, main }) => ({ file, src, media, name, type, main })),
    }, user)
    removeMedia(images.map(i => i.mediaId).filter(Boolean))
    if (submit) await submitProduct(p.id, user)
    addLog('operation', `Manual entry: ${code}${submit ? ' (submitted)' : ''}`, user.id)
    toast(t('add.saved'))
    nav('/products', { state: { open: p.id } })   // open the new product like the prototype does
  }

  async function onFiles(e) {
    const list = [...e.target.files]; e.target.value = ''
    const added = []
    for (const f of list) if (f.type.startsWith('image/')) added.push({ src: await shrinkImage(f), name: f.name, type: 'image' })
    setImages(im => { const all = [...im, ...added]; if (all.length && !all.some(x => x.main)) all[0].main = true; return all })
  }
  const addLib = m => setImages(im => [...im, { file: m.file, src: m.src, media: m.media, name: m.name, type: m.type, mediaId: m.id, main: !im.length }])
  const setMain = i => setImages(im => im.map((x, k) => ({ ...x, main: k === i })))
  const removeImg = i => { setImages(im => { const r = im.filter((_, k) => k !== i); if (r.length && !r.some(x => x.main)) r[0] = { ...r[0], main: true }; return r }); setCur(0) }

  const F = (k, label, o = {}) => (
    <label className={`block text-xs font-medium text-gray-500 ${o.span ? 'sm:col-span-2' : ''}`}>{label}{o.req && <span className="text-red-500"> *</span>}
      {o.select
        ? <select className={input + ' mt-1 border-line'} value={form[k]} onChange={e => set(k, e.target.value)}><option value="">—</option>{suppliers.map(s => <option key={s.id} value={s.id}>{lang === 'ja' ? s.nameJa : s.name}</option>)}</select>
        : o.area
          ? <textarea rows={5} className={input + ' mt-1 border-line'} value={form[k]} onChange={e => set(k, e.target.value)} />
          : <input type={o.type || 'text'} placeholder={o.ph} className={`${input} mt-1 ${errs[k] ? 'border-red-400' : 'border-line'}`} value={form[k]} onChange={e => set(k, e.target.value)} />}
      {errs[k] && <span className="mt-0.5 block text-red-600">{errs[k]}</span>}
    </label>
  )

  return (
    <div>
      <h1 className="text-2xl font-bold">{t('add.title')}</h1>
      <p className="mt-1 text-sm text-gray-500">{t('add.subtitle')}</p>

      <div className="mt-9 grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* Images (main + sub) */}
        <div className="rounded-xl border border-line bg-white p-4">
          <h2 className="text-sm font-semibold">{t('add.images')}</h2>
          <ProductImage image={images[Math.min(cur, images.length - 1)]} className="mt-2 aspect-square w-full" rounded="rounded-xl" />
          {images.length > 1 && <div className="mt-2 grid grid-cols-5 gap-1.5">{images.map((im, i) => (
            <button key={i} onClick={() => setCur(i)} className={`relative overflow-hidden rounded-lg ring-2 ${i === cur ? 'ring-brand-500' : 'ring-transparent'}`}>
              <ProductImage image={im} className="aspect-square w-full" rounded="" />{im.main && <span className="absolute left-0 top-0 rounded-br bg-brand-600 px-1 text-[9px] font-semibold text-white">{t('pv.main')}</span>}</button>))}</div>}
          {images.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {!images[Math.min(cur, images.length - 1)]?.main && <button className={ghost + ' !px-2.5 !py-1'} onClick={() => setMain(Math.min(cur, images.length - 1))}>{t('pv.setMain')}</button>}
              <button className={ghost + ' !px-2.5 !py-1 text-red-600'} onClick={() => removeImg(Math.min(cur, images.length - 1))}>{t('add.remove')}</button>
              <button className={ghost + ' !px-2.5 !py-1'} onClick={() => { setImages([]); setCur(0) }}>{t('add.clearImg')}</button>
            </div>
          )}
          <label className={ghost + ' mt-3 inline-block cursor-pointer !px-3 !py-1.5'}>＋ {t('add.addImg')}<input type="file" hidden multiple accept="image/*" onChange={onFiles} /></label>
          <h3 className="mt-4 text-sm font-semibold">{t('add.fromLib')}</h3>
          {lib.length ? (
            <div className="mt-2 grid grid-cols-4 gap-1.5">{lib.map(m => (
              <button key={m.id} onClick={() => addLib(m)} title={m.name} className="rounded-lg border border-line p-0.5 hover:border-brand-500"><ProductImage image={m} className="h-14 w-full" rounded="rounded" /></button>))}</div>
          ) : <p className="mt-1 text-xs text-gray-400">{t('add.libEmpty')}</p>}
        </div>

        {/* Fields */}
        <div className="rounded-xl border border-line bg-white p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            {F('manufacturer', t('field.maker'))}
            {F('partNumber', t('field.code'), { req: true, ph: t('add.phCode') })}
            {F('jan', t('field.jan'), { ph: t('add.phJan') })}
            {F('supplierId', t('field.supplier'), { select: true })}
            {F('nameEn', t('field.nameEn'), { req: true })}
            {F('nameJa', t('add.nameJa'))}
            {F('price', t('field.price'), { req: true, type: 'number' })}
            <span className="hidden sm:block" />
            {F('specsEn', t('field.specEn'), { area: true, span: true })}
            {F('specsJa', t('add.specJa'), { area: true, span: true })}
          </div>
          <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-line pt-4">
            <button className={ghost} disabled={busy} onClick={() => { setForm(BLANK); setImages([]); setErrs({}); setCur(0) }}>{t('add.clear')}</button>
            <button className={ghost} disabled={busy} onClick={() => save(false)}>{t('add.saveDraft')}</button>
            <button className={primary} disabled={busy} onClick={() => save(true)}>{t('add.saveSubmit')}</button>
          </div>
        </div>
      </div>
    </div>
  )
}
