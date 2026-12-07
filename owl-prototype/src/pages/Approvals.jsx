// Approvals (FR-UM-004..006). One screen, tabs depend on the role:
//   SCM approver : Waiting for approval | My submissions | History      SCM : My submissions | History
//   EC / Admin   : History only (read-only)                             SP  : no access
import { useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { can, canSeeProduct } from '../data/users'
import { getUser } from '../services/userService'
import { allProducts, norm, submitProduct, decideMany } from '../services/productService'
import { addLog } from '../services/logService'
import ProductImage from '../components/ProductImage'
import ProductModal from '../components/ProductModal'
import StatusBadge from '../components/StatusBadge'
import Modal from '../components/Modal'
import { yen, fmtDate, fmtDateTime, localComment } from '../utils/format'

const input = 'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'
const btn = 'rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:opacity-40'
const primary = btn + ' bg-brand-600 text-white hover:bg-brand-700'
const ghost = btn + ' border border-line bg-white hover:bg-gray-50'
const danger = btn + ' border border-red-200 bg-white text-red-600 hover:bg-red-50'
const ACTION_STYLE = { approved: 'bg-green-50 text-green-700 ring-green-600/20', rejected: 'bg-red-50 text-red-700 ring-red-600/20', submitted: 'bg-amber-50 text-amber-700 ring-amber-600/20', resubmitted: 'bg-amber-50 text-amber-700 ring-amber-600/20' }
const ORDER = { rejected: 0, draft: 1, pending: 2 }

export default function Approvals() {
  const { t, lang, user, rev, toast } = useApp()
  const loc = useLocation()
  const isApprover = can(user, 'approve'), isScm = user.role === 'scm'
  const tabs = [...(isApprover ? [['pending']] : []), ...(isScm ? [['mine']] : []), ['history']].map(x => x[0])
  const [tab, setTab] = useState(() => (tabs.includes(loc.state?.tab) ? loc.state.tab : tabs[0]))
  const [sel, setSel] = useState(new Set())
  const [dlg, setDlg] = useState(null)             // { kind: 'approve'|'reject', ids }
  const [comment, setComment] = useState('')
  const [err, setErr] = useState('')
  const [open, setOpen] = useState(null)           // { id, edit }
  const [q, setQ] = useState('')
  const [act, setAct] = useState('')
  const uName = id => { const u = getUser(id); return u ? (lang === 'ja' ? u.nameJa : u.name) : id }
  const nm = p => (lang === 'ja' ? p.nameJa || p.nameEn : p.nameEn || p.nameJa)

  const products = useMemo(() => allProducts().filter(p => canSeeProduct(user, p)), [rev, user])
  const pending = products.filter(p => p.status === 'pending')
  const mine = products.filter(p => p.createdBy === user.id && p.status !== 'approved').sort((a, b) => ORDER[a.status] - ORDER[b.status])
  const events = useMemo(() => {
    const ev = []
    products.forEach(p => p.history.forEach(h => { if (['submitted', 'resubmitted', 'approved', 'rejected'].includes(h.action)) ev.push({ ...h, p }) }))
    return ev.sort((a, b) => new Date(b.at) - new Date(a.at))
  }, [products])
  const hist = events.filter(e => (!act || e.action === act) && (!q.trim() || norm([e.p.partNumber, e.p.nameEn, e.p.nameJa, e.p.manufacturer].join(' ')).includes(norm(q))))

  const label = { pending: `${t('appr.pending')} (${pending.length})`, mine: t('appr.mine'), history: t('appr.history') }
  const lastBy = (p, action) => [...p.history].reverse().find(h => h.action === action) || {}
  const toggle = id => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })

  const ask = (kind, ids) => { setDlg({ kind, ids }); setComment(''); setErr('') }
  async function confirm() {
    const ok = dlg.kind === 'approve'
    if (!ok && !comment.trim()) { setErr(t('pd.commentReq')); return }
    const n = await decideMany(dlg.ids, ok, comment.trim(), user)
    addLog('operation', `${ok ? 'Approved' : 'Rejected'} ${n} product(s)`, user.id)
    toast(ok ? t('appr.approved', { n }) : t('appr.rejected')); setDlg(null); setSel(new Set())
  }
  async function submit(id) { await submitProduct(id, user); toast(t('pd.submittedToast')) }

  const Thumb = ({ p }) => <ProductImage product={p} className="h-11 w-11" />
  const empty = text => <div className="rounded-lg border border-dashed border-gray-300 py-14 text-center text-sm text-gray-500">{text}</div>
  const Th = ({ children }) => <th className="px-3 py-2 font-medium">{children}</th>
  const table = 'mt-3 overflow-x-auto rounded-lg border border-line'
  const thead = 'bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500'

  return (
    <div>
      <h1 className="text-2xl font-bold">{isScm ? t('nav.approvals') : t('nav.history')}</h1>
      <p className="mt-1 text-sm text-gray-500">{t('appr.subtitle')}</p>

      <div className="mt-9 rounded-xl border border-line bg-white p-5">
        <div className="flex gap-1 border-b border-line text-sm">
          {tabs.map(k => <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-4 py-2 font-medium ${tab === k ? 'border-brand-600 text-brand-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>{label[k]}</button>)}
        </div>

        {/* Approver queue */}
        {tab === 'pending' && (pending.length ? (
          <div className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm text-gray-500">{t('appr.pendingHint')}</span>
              <button disabled={!sel.size} onClick={() => ask('approve', [...sel])} className={primary}>{t('appr.bulkApprove', { n: sel.size })}</button></div>
            <div className={table}><table className="w-full min-w-[940px] text-sm">
              <thead className={thead}><tr><th className="w-10 px-3 py-2"><input type="checkbox" className="h-4 w-4 accent-green-700" checked={sel.size === pending.length} onChange={e => setSel(e.target.checked ? new Set(pending.map(p => p.id)) : new Set())} /></th><th /><Th>{t('field.code')}</Th><Th>{t('field.name')}</Th><Th>{t('field.maker')}</Th><Th>JAN</Th><Th>{t('field.price')}</Th><Th>{t('appr.submittedBy')}</Th><Th>{t('appr.submittedAt')}</Th><th /></tr></thead>
              <tbody>
                {pending.map(p => { const s = lastBy(p, 'submitted').at ? lastBy(p, 'submitted') : lastBy(p, 'resubmitted'); return (
                  <tr key={p.id} className="border-t border-line align-middle">
                    <td className="px-3 py-2"><input type="checkbox" className="h-4 w-4 accent-green-700" checked={sel.has(p.id)} onChange={() => toggle(p.id)} /></td>
                    <td className="px-1 py-2"><Thumb p={p} /></td>
                    <td className="px-3 py-2 font-mono text-xs">{p.partNumber}</td>
                    <td className="px-3 py-2"><button onClick={() => setOpen({ id: p.id })} className="text-left font-medium text-brand-700 hover:underline">{nm(p)}</button></td>
                    <td className="px-3 py-2">{p.manufacturer}</td>
                    <td className="px-3 py-2 font-mono text-xs">{p.jan || <span className="text-red-500">{t('imp.empty')}</span>}</td>
                    <td className="px-3 py-2">{yen(p.price)}</td>
                    <td className="px-3 py-2">{s.by ? uName(s.by) : ''}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-gray-600">{s.at ? fmtDateTime(s.at) : ''}</td>
                    <td className="whitespace-nowrap px-3 py-2"><div className="flex gap-1.5"><button className={danger} onClick={() => ask('reject', [p.id])}>{t('pd.reject')}</button><button className={primary} onClick={() => ask('approve', [p.id])}>{t('pd.approve')}</button></div></td>
                  </tr>) })}
              </tbody></table></div>
          </div>
        ) : <div className="mt-4">{empty('✓ ' + t('appr.none'))}</div>)}

        {/* SCM: own submissions, returned items first */}
        {tab === 'mine' && (mine.length ? (
          <div className={table}><table className="w-full min-w-[820px] text-sm">
            <thead className={thead}><tr><th /><Th>{t('field.code')}</Th><Th>{t('field.name')}</Th><Th>{t('col.status')}</Th><Th>{t('appr.comment')}</Th><Th>{t('appr.updated')}</Th><th /></tr></thead>
            <tbody>
              {mine.map(p => { const rj = p.status === 'rejected' ? lastBy(p, 'rejected') : null; return (
                <tr key={p.id} className={`border-t border-line align-middle ${p.status === 'rejected' ? 'bg-red-50/40' : ''}`}>
                  <td className="px-3 py-2"><Thumb p={p} /></td>
                  <td className="px-3 py-2 font-mono text-xs">{p.partNumber}</td>
                  <td className="px-3 py-2"><button onClick={() => setOpen({ id: p.id })} className="text-left font-medium text-brand-700 hover:underline">{nm(p)}</button></td>
                  <td className="px-3 py-2"><StatusBadge status={p.status} /></td>
                  <td className="max-w-[280px] px-3 py-2 text-xs">{rj && <><b>{uName(rj.by)}:</b> {localComment(rj.comment, lang)}</>}</td>
                  <td className="px-3 py-2 text-gray-600">{fmtDate(p.updatedAt)}</td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {p.status === 'rejected' ? <button className={primary} onClick={() => setOpen({ id: p.id, edit: true })}>{t('appr.fix')}</button>
                      : p.status === 'draft' ? <button className={primary} onClick={() => submit(p.id)}>{t('pd.submit')}</button>
                        : <span className="text-xs text-gray-500">{t('appr.waiting')}</span>}
                  </td>
                </tr>) })}
            </tbody></table></div>
        ) : <div className="mt-4">{empty(t('appr.mineNone'))}</div>)}

        {/* Approval / rejection history (all roles except SP) */}
        {tab === 'history' && (
          <div className="mt-4">
            <div className="flex flex-wrap items-center gap-2">
              <input className={input + ' max-w-[280px]'} placeholder={t('map.search')} value={q} onChange={e => setQ(e.target.value)} />
              <select className={input + ' max-w-[200px]'} value={act} onChange={e => setAct(e.target.value)}>
                <option value="">{t('imp.all')}</option>{['submitted', 'resubmitted', 'approved', 'rejected'].map(a => <option key={a} value={a}>{t('hist.' + a)}</option>)}</select>
              <span className="text-sm text-gray-500">{t('appr.count', { n: hist.length })}</span>
            </div>
            <div className={table}><table className="w-full min-w-[820px] text-sm">
              <thead className={thead}><tr><Th>{t('appr.when')}</Th><Th>{t('field.code')}</Th><Th>{t('field.name')}</Th><Th>{t('appr.action')}</Th><Th>{t('appr.by')}</Th><Th>{t('appr.comment')}</Th></tr></thead>
              <tbody>
                {hist.slice(0, 200).map((e, i) => (
                  <tr key={i} onClick={() => setOpen({ id: e.p.id })} className="cursor-pointer border-t border-line hover:bg-brand-50/40">
                    <td className="whitespace-nowrap px-3 py-2 text-gray-600">{fmtDateTime(e.at)}</td>
                    <td className="px-3 py-2 font-mono text-xs">{e.p.partNumber}</td>
                    <td className="px-3 py-2">{nm(e.p)}</td>
                    <td className="px-3 py-2"><span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${ACTION_STYLE[e.action]}`}>{t('hist.' + e.action)}</span></td>
                    <td className="px-3 py-2">{uName(e.by)}</td>
                    <td className="max-w-[320px] px-3 py-2 text-xs text-gray-600">{localComment(e.comment, lang)}</td>
                  </tr>
                ))}
                {!hist.length && <tr><td colSpan={6} className="px-3 py-12 text-center text-gray-500">{t('appr.noEvents')}</td></tr>}
              </tbody></table></div>
          </div>
        )}
      </div>

      {dlg && (
        <Modal onClose={() => setDlg(null)} title={t(dlg.kind === 'approve' ? 'pd.approve' : 'pd.reject')}
          footer={<><button className={ghost + ' !px-4 !py-2 !text-sm'} onClick={() => setDlg(null)}>{t('pd.cancel')}</button>
            <button className={(dlg.kind === 'approve' ? primary : 'rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-40 font-medium') + ' !px-4 !py-2 !text-sm'} onClick={confirm}>{t(dlg.kind === 'approve' ? 'pd.approve' : 'pd.reject')}</button></>}>
          <p className="text-sm">{dlg.kind === 'approve' ? t('appr.approveMsg', { n: dlg.ids.length }) : t('appr.rejectMsg')}</p>
          <label className="mt-3 block text-xs font-medium text-gray-500">{dlg.kind === 'approve' ? t('appr.commentOpt') : t('appr.reason') + ' *'}
            <textarea rows={3} className={input + ' mt-1 ' + (err ? 'border-red-400' : '')} value={comment} onChange={e => setComment(e.target.value)} />
            {err && <span className="text-red-600">{err}</span>}</label>
        </Modal>
      )}
      {open && <ProductModal key={open.id + (open.edit ? 'e' : '')} id={open.id} edit={!!open.edit} onClose={() => setOpen(null)} />}
    </div>
  )
}
