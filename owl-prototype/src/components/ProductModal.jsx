// Product detail popup (FR-PM-001..005, FR-UM-004..006). Same popup for every role; what you can do depends on role.
//  SCM: edit all fields, submit drafts, delete own drafts   EC: edit EC fields + images, set flags
//  SCM approver: approve / reject (pending)                  SP: read only   Admin: edit, flags, delete
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { unlinkImage } from '../services/mediaService'
import { getTemplates } from '../services/templateService'
import { EXPORT_COLS, exportProducts } from '../services/exportService'
import { useApp } from '../context/AppContext'
import { can } from '../data/users'
import { getUser } from '../services/userService'
import { getProduct, getSuppliers, updateProduct, deleteProduct, setFlags, setImages, submitProduct, decideProduct } from '../services/productService'
import { yen, fmtDate, fmtDateTime, janValid, localComment } from '../utils/format'
import Modal from './Modal'
import StatusBadge from './StatusBadge'
import ProductImage from './ProductImage'

const input = 'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'
const btn = 'rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-40'
const primary = btn + ' bg-brand-600 text-white hover:bg-brand-700'
const ghost = btn + ' border border-line bg-white hover:bg-gray-50'

export default function ProductModal({ id, onClose, edit = false }) {
  const { t, pick, lang, user, rev, toast } = useApp()
  const [p, setP] = useState(null)
  const [tab, setTab] = useState('details')
  const [form, setForm] = useState(null)   // non-null = edit mode
  const [errs, setErrs] = useState({})
  const [img, setImg] = useState(0)
  const [ask, setAsk] = useState(null)     // 'delete' | 'reject' | 'approve' | 'submit'
  const [comment, setComment] = useState('')
  const suppliers = getSuppliers()
  const navigate = useNavigate()

  useEffect(() => { getProduct(id).then(x => { setP(x); if (!x) onClose() }) }, [id, rev])
  const [autoEdited, setAutoEdited] = useState(false)   // 'Fix and resubmit' from Approvals opens straight in edit mode
  useEffect(() => { if (edit && p && !autoEdited && can(user, 'edit')) { setAutoEdited(true); startEdit() } }, [p])
  if (!p) return null

  const uName = uid => { const u = getUser(uid); return u ? (lang === 'ja' ? u.nameJa : u.name) : uid }
  const supplier = suppliers.find(s => s.id === p.supplierId)
  const isAll = user.role === 'scm' || user.role === 'admin'   // may edit every field
  const canEdit = can(user, 'edit')
  const canImages = can(user, 'mapImages')
  const showStatus = can(user, 'seeStatus')
  const showHistory = can(user, 'viewApprovalHistory')
  const showVersions = user.role === 'scm' || user.role === 'ec'
  const lastReject = [...p.history].reverse().find(h => h.action === 'rejected')
  const images = p.images
  const cur = images[Math.min(img, images.length - 1)]

  // ----- edit -----
  const startEdit = () => { setForm({ supplierId: p.supplierId, manufacturer: p.manufacturer, partNumber: p.partNumber, jan: p.jan, nameEn: p.nameEn, nameJa: p.nameJa, price: p.price, specsEn: p.specsEn, specsJa: p.specsJa, ecDescEn: p.ecDescEn || '', ecDescJa: p.ecDescJa || '' }); setErrs({}); setTab('details') }
  const validate = f => {
    const e = {}
    if (!f.partNumber.trim()) e.partNumber = t('pd.required')
    if (!f.nameEn.trim() && !f.nameJa.trim()) e.nameEn = t('pd.required')
    if (f.price === '' || isNaN(f.price) || Number(f.price) < 0) e.price = t('pd.priceInvalid')
    if (!janValid(f.jan)) e.jan = t('pd.janInvalid')
    return e
  }
  const save = async () => {
    const e = validate(form); setErrs(e); if (Object.keys(e).length) return
    await updateProduct(p.id, { ...form, price: Number(form.price) }, user, 'Edited')
    setForm(null); toast(t('pd.saved'))
  }
  const F = (k, label, o = {}) => {
    const disabled = !isAll && !o.ec
    return (
      <label className={`block text-xs font-medium text-gray-500 ${o.span ? 'sm:col-span-2' : ''}`}>{label}{o.req && <span className="text-red-500"> *</span>}
        {o.select
          ? <select disabled={disabled} className={input + ' mt-1'} value={form[k]} onChange={e => setForm({ ...form, [k]: e.target.value })}><option value="">—</option>{suppliers.map(s => <option key={s.id} value={s.id}>{lang === 'ja' ? s.nameJa : s.name}</option>)}</select>
          : o.area
            ? <textarea rows={4} disabled={disabled} className={input + ' mt-1'} value={form[k]} onChange={e => setForm({ ...form, [k]: e.target.value })} />
            : <input disabled={disabled} className={input + ' mt-1' + (errs[k] ? ' border-red-400' : '')} value={form[k]} onChange={e => setForm({ ...form, [k]: e.target.value })} />}
        {errs[k] && <span className="mt-0.5 block text-red-600">{errs[k]}</span>}
      </label>
    )
  }

  // ----- actions -----
  const doDelete = async () => { await deleteProduct(p.id); toast(t('pd.deleted')); onClose() }
  const doSubmit = async () => { await submitProduct(p.id, user); setAsk(null); toast(t('pd.submittedToast')) }
  const doDecide = async ok => {
    if (!ok && !comment.trim()) { setErrs({ comment: t('pd.commentReq') }); return }
    await decideProduct(p.id, ok, comment.trim(), user); setAsk(null); setComment(''); setErrs({}); toast(ok ? t('pd.approvedToast') : t('pd.rejectedToast'))
  }
  const toggleFlag = async k => { await setFlags([p.id], { [k]: !p.flags[k] }, user); toast(t('pd.saved')) }
  const setMain = async i => { await setImages(p.id, images.map((x, k) => ({ ...x, main: k === i })), user); setImg(0) }
  const removeImg = async i => { await unlinkImage(p.id, i, user); setImg(0); toast(t('map.unlinkedToast')) }   // goes back to the media library

  const Row = ({ label, children, span }) => (
    <div className={span ? 'sm:col-span-2' : ''}><div className="text-xs font-medium text-gray-500">{label}</div><div className="mt-0.5 text-sm">{children || <span className="text-gray-400">—</span>}</div></div>
  )
  const ACT = { registered: 'pd.aRegistered', submitted: 'pd.aSubmitted', resubmitted: 'pd.aResubmitted', approved: 'pd.aApproved', rejected: 'pd.aRejected', flags: 'pd.aFlags' }

  const footer = form ? (
    <><button className={ghost} onClick={() => setForm(null)}>{t('pd.cancel')}</button><button className={primary} onClick={save}>{t('pd.save')}</button></>
  ) : (
    <>
      {can(user, 'delete', p) && <button className={btn + ' mr-auto border border-red-200 text-red-600 hover:bg-red-50'} onClick={() => setAsk('delete')}>{t('pd.delete')}</button>}
      <button className={ghost} onClick={async () => { await exportProducts([p], EXPORT_COLS, 'csv', false, p.partNumber, { lang, t }, user); toast(t('exp.done')) }}>⬇ {t('pd.export')}</button>
      {canEdit && <button className={ghost} onClick={startEdit}>{t('pd.edit')}</button>}
      {can(user, 'submit', p) && <button className={primary} onClick={() => setAsk('submit')}>{p.status === 'rejected' ? t('pd.resubmit') : t('pd.submit')}</button>}
    </>
  )

  return (
    <Modal wide onClose={onClose} title={pick(p, 'name')} footer={footer}>
      <div className="grid gap-6 md:grid-cols-[320px_1fr]">
        {/* Gallery: main image + sub images (FR-MP-003) */}
        <div>
          <ProductImage image={cur} className="aspect-square w-full" rounded="rounded-xl" />
          {images.length > 1 && (
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {images.map((im, i) => (
                <button key={i} onClick={() => setImg(i)} className={`relative overflow-hidden rounded-lg ring-2 ${i === img ? 'ring-brand-500' : 'ring-transparent'}`}>
                  <ProductImage image={im} className="aspect-square w-full" rounded="" />
                  {im.main && <span className="absolute left-0 top-0 rounded-br bg-brand-600 px-1 text-[9px] font-semibold text-white">{t('pd.main')}</span>}
                </button>
              ))}
            </div>
          )}
          {canImages && !form && (
            <div className="mt-2 flex gap-2 text-xs">
              {cur && !cur.main && <button className={ghost + ' !px-2.5 !py-1'} onClick={() => setMain(Math.min(img, images.length - 1))}>{t('pd.setMain')}</button>}
              <button className={ghost + ' !px-2.5 !py-1'} onClick={() => navigate('/mapping', { state: { pid: p.id } })}>{t('map.manage')}</button>
              {cur && <button className={ghost + ' !px-2.5 !py-1 text-red-600'} onClick={() => removeImg(Math.min(img, images.length - 1))}>{t('pd.remove')}</button>}
            </div>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500">
            <span className="font-mono">{p.partNumber}</span>
            {showStatus && <StatusBadge status={p.status} />}
          </div>
          {p.status === 'rejected' && lastReject && showStatus && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><b>{t('pd.rejectNote')}</b> {localComment(lastReject.comment, lang)}</div>
          )}

          <div className="mt-4 flex gap-1 border-b border-line text-sm">
            {[['details', 'pd.details', true], ['history', 'pd.history', showHistory], ['versions', 'pd.versions', showVersions]].filter(x => x[2]).map(([k, label]) => (
              <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-3 py-2 font-medium ${tab === k ? 'border-brand-600 text-brand-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>{t(label)}</button>
            ))}
          </div>

          {tab === 'details' && !form && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Row label={t('pd.supplier')}>{supplier ? (lang === 'ja' ? supplier.nameJa : supplier.name) : p.supplierName}</Row>
              <Row label={t('pd.manufacturer')}>{p.manufacturer}</Row>
              <Row label={t('pd.partNumber')}><span className="font-mono">{p.partNumber}</span></Row>
              <Row label={t('pd.jan')}>{p.jan ? <span className="font-mono">{p.jan}</span> : <span className="rounded bg-red-50 px-1.5 py-0.5 text-red-600 ring-1 ring-red-200">{t('list.missing')}</span>}</Row>
              <Row label={t('pd.price')}>{yen(p.price)}{p.priceTax ? <span className="ml-2 text-xs text-gray-500">({t('pd.priceTax')} {yen(p.priceTax)})</span> : null}</Row>
              <Row label={t('pd.lastUpdated')}>{fmtDate(p.updatedAt)} · {uName(p.updatedBy)}</Row>
              <Row label={t('pd.specs')} span><span className="whitespace-pre-wrap">{pick(p, 'specs')}</span></Row>
              <Row label={t('pd.ecDesc')} span>{pick(p, 'ecDesc')}</Row>
              <Row label={t('pd.source')} span><span className="text-gray-500">{p.source}</span></Row>
              {/* Flags (FR-PM-005): EC/Admin toggle, others see read-only chips */}
              <div className="sm:col-span-2">
                <div className="text-xs font-medium text-gray-500">{t('pd.flags')}</div>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {[['public', 'pd.public'], ['ecUsable', 'pd.ecUsable']].map(([k, label]) => {
                    const on = p.flags[k], editable = can(user, 'setFlags') && p.status === 'approved'
                    return <button key={k} disabled={!editable} onClick={() => toggleFlag(k)} className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${on ? 'bg-brand-50 text-brand-700 ring-brand-500/30' : 'bg-gray-50 text-gray-500 ring-gray-300'} ${editable ? 'cursor-pointer hover:ring-brand-500' : 'cursor-default'}`}>{on ? '✓ ' : ''}{t(label)}</button>
                  })}
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${p.flags.approved ? 'bg-brand-50 text-brand-700 ring-brand-500/30' : 'bg-gray-50 text-gray-500 ring-gray-300'}`}>{p.flags.approved ? '✓ ' : ''}{t('status.approved')}</span>
                </div>
                {can(user, 'setFlags') && p.status !== 'approved' && <div className="mt-1 text-xs text-gray-400">{t('pd.flagsHint')}</div>}
              </div>
            </div>
          )}

          {tab === 'details' && form && (
            <div className="mt-4">
              {!isAll && <div className="mb-3 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-800">{t('pd.ecOnly')}</div>}
              {user.role === 'scm' && p.status === 'approved' && <div className="mb-3 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-800">{t('pd.reapprove')}</div>}
              <div className="grid gap-3 sm:grid-cols-2">
                {F('supplierId', t('pd.supplier'), { select: true })}
                {F('manufacturer', t('pd.manufacturer'))}
                {F('partNumber', t('pd.partNumber'), { req: true })}
                {F('jan', t('pd.jan'))}
                {F('nameEn', t('pd.nameEn'), { req: true })}
                {F('nameJa', t('pd.nameJa'))}
                {F('price', t('pd.price'), { req: true })}
                <span className="hidden sm:block" />
                {F('specsEn', t('pd.specsEn'), { area: true, ec: true, span: true })}
                {F('specsJa', t('pd.specsJa'), { area: true, ec: true, span: true })}
                {F('ecDescEn', t('pd.ecDescEn'), { area: true, ec: true })}
                {F('ecDescJa', t('pd.ecDescJa'), { area: true, ec: true })}
              </div>
            </div>
          )}

          {tab === 'history' && (
            <ol className="mt-4 space-y-3">
              {[...p.history].reverse().map((h, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${h.action === 'rejected' ? 'bg-red-500' : h.action === 'approved' ? 'bg-brand-500' : 'bg-gray-400'}`} />
                  <div><div><b>{t(ACT[h.action] || 'pd.aFlags')}</b> · {uName(h.by)} <span className="text-gray-400">· {fmtDateTime(h.at)}</span></div>
                    {h.comment && h.action !== 'flags' && <div className="text-gray-600">{localComment(h.comment, lang)}</div>}</div>
                </li>
              ))}
              {!p.history.length && <li className="text-sm text-gray-400">{t('pd.noHistory')}</li>}
            </ol>
          )}

          {tab === 'versions' && (
            <ol className="mt-4 space-y-3">
              {[...p.versions].reverse().map(v => (
                <li key={v.v} className="flex gap-3 text-sm"><span className="mt-0.5 rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs">v{v.v}</span>
                  <div>{v.note} · {uName(v.by)} <span className="text-gray-400">· {fmtDateTime(v.at)}</span></div></li>
              ))}
            </ol>
          )}

          {/* Approver panel (FR-UM-004) */}
          {p.status === 'pending' && can(user, 'approve') && !form && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
              <div className="text-sm font-semibold">{t('pd.reviewTitle')}</div>
              <textarea rows={2} value={comment} onChange={e => setComment(e.target.value)} placeholder={t('pd.comment')} className={input + ' mt-2'} />
              {errs.comment && <div className="mt-1 text-xs text-red-600">{errs.comment}</div>}
              <div className="mt-3 flex gap-2">
                <button className={primary} onClick={() => doDecide(true)}>{t('pd.approve')}</button>
                <button className={btn + ' border border-red-300 bg-white text-red-600 hover:bg-red-50'} onClick={() => doDecide(false)}>{t('pd.reject')}</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {ask && (
        <Modal onClose={() => setAsk(null)} title={t(ask === 'delete' ? 'pd.delete' : 'pd.submit')}
          footer={<><button className={ghost} onClick={() => setAsk(null)}>{t('pd.cancel')}</button>
            <button className={ask === 'delete' ? btn + ' bg-red-600 text-white hover:bg-red-700' : primary} onClick={ask === 'delete' ? doDelete : doSubmit}>{t(ask === 'delete' ? 'pd.delete' : 'pd.submit')}</button></>}>
          <p className="text-sm">{t(ask === 'delete' ? 'pd.deleteConfirm' : 'pd.submitConfirm')}</p>
        </Modal>
      )}
    </Modal>
  )
}
