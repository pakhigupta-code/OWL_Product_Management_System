// Home / Product list (FR-PM-001, FR-SH-001/002): search (Name or Fuzzy), collapsible filter panel,
// List view or Card view, pagination, bulk flag actions, detail popup on click.
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { can } from '../data/users'
import { listProducts, getSuppliers, setFlags, allProducts } from '../services/productService'
import { getTemplates } from '../services/templateService'
import { EXPORT_COLS, exportProducts } from '../services/exportService'
import { getUsers } from '../services/userService'
import ProductImage from '../components/ProductImage'
import StatusBadge from '../components/StatusBadge'
import ProductModal from '../components/ProductModal'
import { IconSearch, IconFilter, IconChevron, IconList, IconGrid, IconImport, IconPlus } from '../components/Icons'
import { yen, fmtDate } from '../utils/format'

const EMPTY = { supplierId: '', manufacturer: '', partNumber: '', name: '', jan: '', registrant: '', from: '', to: '', status: '' }

export default function ProductList() {
  const { t, pick, lang, user, rev, toast } = useApp()
  const [q, setQ] = useState('')
  const [fuzzy, setFuzzy] = useState(false)
  const [filters, setFilters] = useState(EMPTY)
  const [applied, setApplied] = useState({ q: '', fuzzy: false, ...EMPTY })
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [view, setView] = useState(() => localStorage.getItem('owl.listView2') || 'card')
  const [data, setData] = useState({ total: 0, items: [] })
  const [loading, setLoading] = useState(true)
  const [sel, setSel] = useState(new Set())
  const [openId, setOpenId] = useState(null)
  const loc = useLocation(), navigate = useNavigate()
  useEffect(() => { if (loc.state?.open) { setOpenId(loc.state.open); navigate(loc.pathname, { replace: true, state: null }) } }, [loc.state])
  const suppliers = getSuppliers()
  const supplierName = p => { const s = suppliers.find(x => x.id === p.supplierId); return s ? (lang === 'ja' ? s.nameJa : s.name) : (p.supplierName || '') }
  const showStatus = can(user, 'seeStatus')
  const canFlag = can(user, 'setFlags')   // EC / Admin: bulk flags
  const bulk = true                        // everyone can select rows (to export them)
  const PAGE_SIZE = view === 'card' ? 12 : 8

  useEffect(() => {
    setLoading(true)
    listProducts(applied, page, PAGE_SIZE, user).then(r => { setData(r); setLoading(false) })
  }, [applied, page, view, rev])

  const changeView = v => { localStorage.setItem('owl.listView2', v); setView(v); setPage(1) }
  useEffect(() => { const id = setTimeout(() => setApplied(a => { if (a.q === q) return a; setPage(1); return { ...a, q, fuzzy: false } }), 250); return () => clearTimeout(id) }, [q])   // search as you type
  const search = mode => { setFuzzy(mode); setApplied(a => ({ ...a, q, fuzzy: mode })); setPage(1) }
  const applyFilters = () => { setApplied(a => ({ ...a, ...filters })); setPage(1) }
  const clear = () => { setQ(''); setFilters(EMPTY); setApplied({ q: '', fuzzy: false, ...EMPTY }); setPage(1) }
  const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE))
  const input = 'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'

  const toggle = id => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const allOnPage = data.items.length > 0 && data.items.every(p => sel.has(p.id))
  const togglePage = () => setSel(s => { const n = new Set(s); data.items.forEach(p => allOnPage ? n.delete(p.id) : n.add(p.id)); return n })
  const exportSel = async () => {
    const rows = allProducts().filter(p => sel.has(p.id))
    await exportProducts(rows, getTemplates()[0]?.columns || EXPORT_COLS, 'csv', false, 'selection', { lang, t }, user)
    toast(t('exp.done'))
  }
  const bulkFlag = async patch => { await setFlags([...sel], patch, user); toast(t('list.bulkDone')); setSel(new Set()) }

  const Missing = () => <span className="rounded bg-red-50 px-1.5 py-0.5 text-red-600 ring-1 ring-red-200">{t('list.missing')}</span>
  const Check = ({ id }) => bulk && (
    <input type="checkbox" checked={sel.has(id)} onChange={() => toggle(id)} onClick={e => e.stopPropagation()} className="h-4 w-4 accent-green-700" />
  )

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t('list.title')}</h1>
          <p className="mt-1 text-sm text-gray-500">{t('list.sub')}</p>
        </div>
        {(can(user, 'upload') || can(user, 'addProduct')) && (
          <div className="flex flex-wrap gap-2">
            {can(user, 'addProduct') && (
              <Link to="/add" className="flex items-center gap-2 rounded-lg border border-line2 bg-white px-4 py-2.5 text-sm font-semibold text-brand-700 shadow-sm transition hover:border-brand-500 hover:bg-brand-50">
                <IconPlus width={16} height={16} /> {t('nav.add')}
              </Link>
            )}
            {can(user, 'upload') && (
              <Link to="/import" className="flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700">
                <IconImport width={16} height={16} /> {t('list.import')}
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Search bar + view toggle */}
      <div className="mt-9 flex flex-wrap gap-2">
        <div className="relative min-w-[240px] flex-1">
          <IconSearch className="absolute left-3 top-2.5 text-gray-400" />
          <input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && search(false)}
            placeholder={t('list.searchPh')} className={input + ' pl-10'} />
        </div>
        <button onClick={() => setOpen(o => !o)} className="flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50">
          <IconFilter /> {t('list.filters')} <IconChevron className={`transition ${open ? 'rotate-180' : ''}`} />
        </button>
        <div className="flex rounded-lg border border-line bg-white p-0.5" role="group" aria-label={t('list.view')}>
          {[['list', IconList, 'list.viewList'], ['card', IconGrid, 'list.viewCard']].map(([k, Ic, label]) => (
            <button key={k} onClick={() => changeView(k)} title={t(label)} aria-pressed={view === k}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${view === k ? 'bg-brand-600 text-white' : 'text-gray-500 hover:bg-gray-50'}`}><Ic width={16} height={16} /><span className="hidden sm:inline">{t(label)}</span></button>
          ))}
        </div>
      </div>

      {/* Collapsible filter panel */}
      {open && (
        <div className="mt-3 rounded-xl border border-line bg-white p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-medium text-gray-500">{t('list.supplier')}
              <select className={input + ' mt-1'} value={filters.supplierId} onChange={e => setFilters({ ...filters, supplierId: e.target.value })}>
                <option value="">{t('list.all')}</option>{suppliers.map(s => <option key={s.id} value={s.id}>{lang === 'ja' ? s.nameJa : s.name}</option>)}
              </select></label>
            {[['manufacturer', 'manufacturer'], ['partNumber', 'partNumber'], ['name', 'productName'], ['jan', 'jan']].map(([k, label]) => (
              <label key={k} className="text-xs font-medium text-gray-500">{t('list.' + label)}
                <input className={input + ' mt-1'} value={filters[k]} onChange={e => setFilters({ ...filters, [k]: e.target.value })} /></label>
            ))}
            <label className="text-xs font-medium text-gray-500">{t('list.registrant')}
              <select className={input + ' mt-1'} value={filters.registrant} onChange={e => setFilters({ ...filters, registrant: e.target.value })}>
                <option value="">{t('list.all')}</option>{getUsers().map(u => <option key={u.id} value={u.id}>{lang === 'ja' ? u.nameJa : u.name}</option>)}
              </select></label>
            {showStatus && (
              <label className="text-xs font-medium text-gray-500">{t('list.colStatus')}
                <select className={input + ' mt-1'} value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}>
                  <option value="">{t('list.all')}</option>{['approved', 'pending', 'rejected', 'draft'].map(s => <option key={s} value={s}>{t('status.' + s)}</option>)}
                </select></label>
            )}
            <label className="text-xs font-medium text-gray-500">{t('list.from')}
              <input type="date" className={input + ' mt-1'} value={filters.from} onChange={e => setFilters({ ...filters, from: e.target.value })} /></label>
            <label className="text-xs font-medium text-gray-500">{t('list.to')}
              <input type="date" className={input + ' mt-1'} value={filters.to} onChange={e => setFilters({ ...filters, to: e.target.value })} /></label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button onClick={clear} className="rounded-lg border border-line px-4 py-2 text-sm hover:bg-gray-50">{t('list.clear')}</button>
            <button onClick={applyFilters} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">{t('list.apply')}</button>
          </div>
        </div>
      )}

      {/* Bulk flag bar (FR-PM-005: individual and bulk) */}
      {sel.size > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-brand-500/30 bg-brand-50 px-4 py-2.5 text-sm">
          <b>{sel.size} {t('list.selected')}</b>
          {canFlag && <span className="text-gray-500">{t('list.bulkNote')}</span>}
          <div className="ml-auto flex flex-wrap gap-2">
            <button onClick={exportSel} className="rounded-lg border border-line bg-white px-3 py-1.5 hover:bg-gray-50">⬇ {t('list.exportSel')}</button>
            {canFlag && <>
            <button onClick={() => bulkFlag({ public: true })} className="rounded-lg border border-line bg-white px-3 py-1.5 hover:bg-gray-50">{t('list.setPublic')}</button>
            <button onClick={() => bulkFlag({ public: false })} className="rounded-lg border border-line bg-white px-3 py-1.5 hover:bg-gray-50">{t('list.setPrivate')}</button>
            <button onClick={() => bulkFlag({ ecUsable: true })} className="rounded-lg border border-line bg-white px-3 py-1.5 hover:bg-gray-50">{t('list.setEc')}</button>
            <button onClick={() => bulkFlag({ ecUsable: false })} className="rounded-lg border border-line bg-white px-3 py-1.5 hover:bg-gray-50">{t('list.unsetEc')}</button>
            </>}
            <button onClick={() => setSel(new Set())} className="px-2 text-gray-500 hover:text-gray-800">{t('pd.cancel')}</button>
          </div>
        </div>
      )}

      {/* Results */}
      <div className={`mt-4 ${loading ? 'opacity-50' : ''}`}>
        {view === 'list' ? (
          <div className="overflow-hidden rounded-xl border border-line bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    {bulk && <th className="w-10 px-4 py-3"><input type="checkbox" checked={allOnPage} onChange={togglePage} className="h-4 w-4 accent-green-700" /></th>}
                    {['colProduct', 'colPart', 'colJan', 'colSupplier', 'colPrice', ...(showStatus ? ['colStatus'] : []), 'colUpdated'].map(c => <th key={c} className="px-4 py-3 font-medium">{t('list.' + c)}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {data.items.map(p => (
                    <tr key={p.id} onClick={() => setOpenId(p.id)} className="cursor-pointer border-t border-line transition hover:bg-brand-50/40">
                      {bulk && <td className="px-4 py-3"><Check id={p.id} /></td>}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <ProductImage product={p} className="h-12 w-12 shrink-0" />
                          <div className="min-w-0"><div className="truncate font-medium">{pick(p, 'name')}</div>
                            <div className="truncate text-xs text-gray-500">{p.manufacturer}</div></div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{p.partNumber}</td>
                      <td className="px-4 py-3 font-mono text-xs">{p.jan || <Missing />}</td>
                      <td className="px-4 py-3 text-gray-600">{supplierName(p)}</td>
                      <td className="px-4 py-3 font-medium">{yen(p.price)}</td>
                      {showStatus && <td className="px-4 py-3"><StatusBadge status={p.status} /></td>}
                      <td className="px-4 py-3 text-gray-600">{fmtDate(p.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {data.items.map(p => (
              <div key={p.id} onClick={() => setOpenId(p.id)} className="group relative cursor-pointer overflow-hidden rounded-xl border border-line bg-white transition hover:border-brand-500 hover:shadow-md">
                <ProductImage product={p} className="aspect-[4/3] w-full" rounded="" />
                {bulk && <div className="absolute left-2 top-2 rounded bg-white/90 p-1"><Check id={p.id} /></div>}
                {showStatus && <div className="absolute right-2 top-2"><StatusBadge status={p.status} /></div>}
                <div className="p-3">
                  <div className="truncate font-medium">{pick(p, 'name')}</div>
                  <div className="mt-0.5 flex items-center justify-between text-xs text-gray-500"><span className="font-mono">{p.partNumber}</span><span>{p.manufacturer}</span></div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-semibold">{yen(p.price)}</span>
                    {p.jan ? <span className="font-mono text-[11px] text-gray-500">{p.jan}</span> : <span className="text-[11px]"><Missing /></span>}
                  </div>
                  <div className="mt-1 text-[11px] text-gray-400">{fmtDate(p.updatedAt)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
        {!loading && data.items.length === 0 && <div className="rounded-xl border border-line bg-white px-4 py-16 text-center text-gray-500">{t('list.empty')}</div>}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-gray-500">
          <span>{data.total} {t('list.results')}</span>
          <div className="flex items-center gap-2">
            <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-line bg-white px-3 py-1.5 disabled:opacity-40 hover:bg-gray-50">{t('list.prev')}</button>
            {Array.from({ length: pages }, (_, i) => i + 1).map(n => (
              <button key={n} onClick={() => setPage(n)} className={`h-8 w-8 rounded-lg ${n === page ? 'bg-brand-600 font-semibold text-white' : 'hover:bg-gray-100'}`}>{n}</button>
            ))}
            <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="rounded-lg border border-line bg-white px-3 py-1.5 disabled:opacity-40 hover:bg-gray-50">{t('list.next')}</button>
          </div>
        </div>
      </div>

      {openId && <ProductModal id={openId} onClose={() => setOpenId(null)} />}
    </div>
  )
}
