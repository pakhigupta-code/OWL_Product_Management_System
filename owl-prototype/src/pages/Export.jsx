// Export and templates (FR-PG-001..005). All roles can export what they are allowed to see; EC and Admin manage templates.
//   Export tab   : filter products -> choose template (column order), format (CSV / Excel), text language, optional image ZIP.
//   Templates tab: list; EC/Admin can create, edit (add / remove / reorder columns) and delete.
import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import { can, canSeeProduct } from '../data/users'
import { getUser, getUsers } from '../services/userService'
import { allProducts, norm } from '../services/productService'
import { getTemplates, saveTemplate, deleteTemplate } from '../services/templateService'
import { EXPORT_COLS, colLabel, exportValue, exportProducts } from '../services/exportService'
import { SUPPLIERS } from '../data/suppliers'
import Modal from '../components/Modal'

const input = 'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'
const btn = 'rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-40'
const primary = btn + ' bg-brand-600 text-white hover:bg-brand-700'
const ghost = btn + ' border border-line bg-white hover:bg-gray-50'
const sm = ' !px-3 !py-1.5 !text-xs'
const danger = btn + ' border border-red-200 bg-white text-red-600 hover:bg-red-50'
const EMPTY = { supplier: '', maker: '', name: '', code: '', registrant: '', from: '', to: '', status: '' }

export default function ExportPage() {
  const { t, lang, user, rev, toast } = useApp()
  const manage = can(user, 'manageTemplates')
  const [tab, setTab] = useState('export')
  const [cond, setCond] = useState(EMPTY)
  const [tplId, setTplId] = useState(() => getTemplates()[0]?.id || '')
  const [fmt, setFmt] = useState('csv')
  const [zip, setZip] = useState(false)
  const [outLang, setOutLang] = useState(lang)
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)                 // refresh after template changes
  const [edit, setEdit] = useState(null)              // template being edited { id, name, columns, err }
  const [del, setDel] = useState(null)
  const templates = useMemo(() => getTemplates(), [tick])
  const tpl = templates.find(x => x.id === tplId) || templates[0]
  const cols = tpl ? tpl.columns : EXPORT_COLS
  const ctx = { lang: outLang, t }
  const uName = id => { const u = getUser(id); return u ? (lang === 'ja' ? u.nameJa : u.name) : id }

  // Rows the user may export = rows they may see, narrowed by the conditions (FR-PG-002)
  const rows = useMemo(() => {
    const has = (v, q) => !q || norm(v).includes(norm(q))
    return allProducts().filter(p => canSeeProduct(user, p)
      && has(supplierText(p), cond.supplier)
      && has(p.manufacturer, cond.maker) && has(p.nameEn + ' ' + p.nameJa, cond.name) && has(p.partNumber, cond.code)
      && (!cond.registrant || p.registrant === cond.registrant) && (!cond.from || p.updatedAt >= cond.from) && (!cond.to || p.updatedAt <= cond.to)
      && (!cond.status || p.status === cond.status))
  }, [rev, user, cond])
  const set = (k, v) => setCond(c => ({ ...c, [k]: v }))

  async function run() {
    setBusy(true)
    const r = await exportProducts(rows, cols, fmt, zip, tpl ? tpl.name : 'export', ctx, user)
    setBusy(false)
    toast(zip && r.skipped ? t('exp.doneSkipped', { n: r.skipped }) : t('exp.done'), zip && r.skipped && !r.zipped ? 'err' : 'ok')
  }

  // ---- templates ----
  const available = edit ? EXPORT_COLS.filter(c => !edit.columns.includes(c)) : []
  const move = (i, d) => setEdit(e => { const c = [...e.columns];[c[i], c[i + d]] = [c[i + d], c[i]]; return { ...e, columns: c } })
  function saveTpl() {
    const err = saveTemplate(edit, user)
    if (err) { setEdit(e => ({ ...e, err: t(err === 'required' ? 'pd.required' : 'tpl.' + err) })); return }
    setEdit(null); setTick(x => x + 1); toast(t('pd.saved'))
  }
  function removeTpl() { deleteTemplate(del.id, user); if (tplId === del.id) setTplId(''); setDel(null); setTick(x => x + 1); toast(t('tpl.deleted')) }

  const label = (text, node) => <label className="block text-xs font-medium text-gray-500">{text}{node}</label>
  const th = 'px-3 py-2 font-medium'

  return (
    <div>
      <h1 className="text-2xl font-bold">{t('exp.title')}</h1>
      <p className="mt-1 text-sm text-gray-500">{t('exp.subtitle')}</p>

      <div className="mt-9 rounded-xl border border-line bg-white p-5">
        <div className="flex gap-1 border-b border-line text-sm">
          {[['export', t('exp.tabExport')], ['templates', `${t('exp.tabTemplates')} (${templates.length})`]].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-4 py-2 font-medium ${tab === k ? 'border-brand-600 text-brand-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>{l}</button>
          ))}
        </div>

        {tab === 'templates' ? (
          <div className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-gray-500">{manage ? t('tpl.hintManage') : t('tpl.hintView')}</span>
              {manage && <button className={primary} onClick={() => setEdit({ id: null, name: '', columns: ['code', 'name', 'price'], err: '' })}>＋ {t('tpl.new')}</button>}
            </div>
            <div className="mt-3 overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500"><tr><th className={th}>{t('tpl.name')}</th><th className={th}>{t('tpl.columns')}</th><th className={th}>{t('tpl.owner')}</th><th /></tr></thead>
                <tbody>
                  {templates.map(x => (
                    <tr key={x.id} className="border-t border-line align-top">
                      <td className="px-3 py-2 font-medium">{x.name}</td>
                      <td className="px-3 py-2 text-xs text-gray-600">{x.columns.map((c, i) => `${i + 1}. ${colLabel(c, t)}`).join('   ')}</td>
                      <td className="px-3 py-2">{uName(x.owner)}</td>
                      <td className="whitespace-nowrap px-3 py-2"><div className="flex gap-1.5">
                        <button className={ghost + sm} onClick={() => { setTplId(x.id); setTab('export') }}>{t('tpl.use')}</button>
                        {manage && <><button className={ghost + sm} onClick={() => setEdit({ ...x, columns: [...x.columns], err: '' })}>{t('pd.edit')}</button><button className={danger + sm} onClick={() => setDel(x)}>{t('pd.delete')}</button></>}
                      </div></td>
                    </tr>
                  ))}
                  {!templates.length && <tr><td colSpan={4} className="px-3 py-10 text-center text-gray-500">{t('tpl.none')}</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="mt-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {label(t('field.supplier'), <input className={input + ' mt-1'} value={cond.supplier} onChange={e => set('supplier', e.target.value)} />)}
              {label(t('field.maker'), <input className={input + ' mt-1'} value={cond.maker} onChange={e => set('maker', e.target.value)} />)}
              {label(t('field.name'), <input className={input + ' mt-1'} value={cond.name} onChange={e => set('name', e.target.value)} />)}
              {label(t('exp.productNo'), <input className={input + ' mt-1'} value={cond.code} onChange={e => set('code', e.target.value)} />)}
              {label(t('list.registrant'), <select className={input + ' mt-1'} value={cond.registrant} onChange={e => set('registrant', e.target.value)}><option value="">{t('list.all')}</option>{getUsers().filter(u => u.role === 'scm').map(u => <option key={u.id} value={u.id}>{lang === 'ja' ? u.nameJa : u.name}</option>)}</select>)}
              {label(t('list.from'), <input type="date" className={input + ' mt-1'} value={cond.from} onChange={e => set('from', e.target.value)} />)}
              {label(t('list.to'), <input type="date" className={input + ' mt-1'} value={cond.to} onChange={e => set('to', e.target.value)} />)}
              {can(user, 'seeStatus') && label(t('list.colStatus'), <select className={input + ' mt-1'} value={cond.status} onChange={e => set('status', e.target.value)}><option value="">{t('list.all')}</option>{['draft', 'pending', 'approved', 'rejected'].map(s => <option key={s} value={s}>{t('status.' + s)}</option>)}</select>)}
            </div>

            <div className="mt-4 grid gap-4 rounded-lg border border-line bg-gray-50/50 p-4 sm:grid-cols-2 lg:grid-cols-4">
              {label(t('exp.template'), <select className={input + ' mt-1'} value={tpl?.id || ''} onChange={e => setTplId(e.target.value)}>{templates.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>)}
              <div><div className="text-xs font-medium text-gray-500">{t('exp.format')}</div>
                <div className="mt-1 flex gap-1 rounded-lg bg-gray-100 p-0.5 text-sm">{[['csv', 'CSV'], ['xls', 'Excel']].map(([k, l]) => <button key={k} onClick={() => setFmt(k)} className={`flex-1 rounded-md px-3 py-1.5 ${fmt === k ? 'bg-white font-medium shadow-sm' : 'text-gray-500'}`}>{l}</button>)}</div></div>
              <div><div className="text-xs font-medium text-gray-500">{t('exp.language')}</div>
                <div className="mt-1 flex gap-1 rounded-lg bg-gray-100 p-0.5 text-sm">{[['en', 'English'], ['ja', '日本語']].map(([k, l]) => <button key={k} onClick={() => setOutLang(k)} className={`flex-1 rounded-md px-3 py-1.5 ${outLang === k ? 'bg-white font-medium shadow-sm' : 'text-gray-500'}`}>{l}</button>)}</div></div>
              <div><div className="text-xs font-medium text-gray-500">{t('exp.images')}</div>
                <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-green-700" checked={zip} onChange={e => setZip(e.target.checked)} />{t('exp.zip')}</label></div>
              <div className="text-xs text-gray-500 sm:col-span-2 lg:col-span-4">{t('exp.colsOrder')}: {cols.map(c => colLabel(c, t)).join(' → ')}</div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <b>{t('exp.matches', { n: rows.length })}</b>
              <button disabled={!rows.length || busy} onClick={run} className={primary}>⬇ {t('exp.run')}</button>
            </div>
            {(user.role === 'sp' || user.role === 'ec') && <div className="mt-1 text-xs text-gray-500">{t(user.role === 'sp' ? 'exp.scopeSP' : 'exp.scopeEC')}</div>}

            <div className="mt-3 overflow-x-auto rounded-lg border border-line">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500"><tr>{cols.map(c => <th key={c} className={th + ' whitespace-nowrap'}>{colLabel(c, t)}</th>)}</tr></thead>
                <tbody>{rows.slice(0, 8).map(p => (
                  <tr key={p.id} className="border-t border-line">{cols.map(c => <td key={c} className="max-w-[240px] truncate px-3 py-2">{String(exportValue(p, c, ctx)).slice(0, 60)}</td>)}</tr>))}
                  {!rows.length && <tr><td colSpan={cols.length} className="px-3 py-10 text-center text-gray-500">{t('list.empty')}</td></tr>}</tbody>
              </table>
            </div>
            {rows.length > 8 && <div className="mt-1 text-xs text-gray-500">{t('exp.previewNote', { n: rows.length - 8 })}</div>}
          </div>
        )}
      </div>

      {/* Template editor (FR-PG-003/004) */}
      {edit && (
        <Modal wide onClose={() => setEdit(null)} title={t(edit.id ? 'tpl.edit' : 'tpl.new')}
          footer={<><button className={ghost} onClick={() => setEdit(null)}>{t('pd.cancel')}</button><button className={primary} onClick={saveTpl}>{t('pd.save')}</button></>}>
          <label className="block text-xs font-medium text-gray-500">{t('tpl.name')} <span className="text-red-500">*</span>
            <input className={input + ' mt-1 ' + (edit.err ? 'border-red-400' : '')} value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value, err: '' })} />
            {edit.err && <span className="text-red-600">{edit.err}</span>}</label>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div><h3 className="text-sm font-semibold">{t('tpl.available')}</h3>
              <ul className="mt-1 max-h-72 divide-y divide-line overflow-y-auto rounded-lg border border-line text-sm">
                {available.map(c => <li key={c} className="flex items-center justify-between px-3 py-1.5">{colLabel(c, t)}<button className={ghost + sm} onClick={() => setEdit({ ...edit, columns: [...edit.columns, c], err: '' })}>{t('tpl.add')} →</button></li>)}
                {!available.length && <li className="px-3 py-4 text-center text-gray-400">—</li>}</ul></div>
            <div><h3 className="text-sm font-semibold">{t('tpl.selected')}</h3>
              <ul className="mt-1 max-h-72 divide-y divide-line overflow-y-auto rounded-lg border border-line text-sm">
                {edit.columns.map((c, i) => <li key={c} className="flex items-center justify-between px-3 py-1.5"><span>{i + 1}. {colLabel(c, t)}</span>
                  <span className="flex gap-1"><button disabled={i === 0} className={ghost + sm} onClick={() => move(i, -1)}>↑</button><button disabled={i === edit.columns.length - 1} className={ghost + sm} onClick={() => move(i, 1)}>↓</button>
                    <button className={danger + sm} onClick={() => setEdit({ ...edit, columns: edit.columns.filter(x => x !== c), err: '' })}>✕</button></span></li>)}</ul></div>
          </div>
        </Modal>
      )}
      {del && (
        <Modal onClose={() => setDel(null)} title={t('pd.delete')} footer={<><button className={ghost} onClick={() => setDel(null)}>{t('pd.cancel')}</button><button className={btn + ' bg-red-600 text-white hover:bg-red-700'} onClick={removeTpl}>{t('pd.delete')}</button></>}>
          <p className="text-sm">{t('tpl.delMsg', { n: del.name })}</p>
        </Modal>
      )}
    </div>
  )
}

// Supplier text used by the supplier condition: registered supplier names (EN + JA) or the free text kept on the product
function supplierText(p) { const s = SUPPLIERS.find(x => x.id === p.supplierId); return s ? s.name + ' ' + s.nameJa : p.supplierName || '' }
