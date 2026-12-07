// Image Mapping (SCM and EC; FR-MP-001..003): link library photos to products, choose main / sub images.
//  SCM works on all products; EC only on approved ones (e.g. swapping the EC listing photo), product data stays read-only.
//  Tabs: "By product" (pick a product, drag or link photos) and "Auto-match suggestions" (accept / change / dismiss).
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { can } from '../data/users'
import { allProducts, norm } from '../services/productService'
import { unassignedMedia, linkMedia, unlinkImage, setMainImage, moveImage, setSuggestion, dismissSuggestion } from '../services/mediaService'
import ProductImage from '../components/ProductImage'
import ConfBadge from '../components/ConfBadge'

const input = 'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'
const btn = 'rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:opacity-40'
const primary = btn + ' bg-brand-600 text-white hover:bg-brand-700'
const ghost = btn + ' border border-line bg-white hover:bg-gray-50'
const danger = btn + ' border border-red-200 bg-white text-red-600 hover:bg-red-50'

export default function ImageMapping() {
  const { t, lang, user, rev, toast } = useApp()
  const loc = useLocation()
  const [tab, setTab] = useState('product')
  const [pid, setPid] = useState(loc.state?.pid || null)
  const [filter, setFilter] = useState(loc.state?.pid ? 'all' : 'few')
  const [q, setQ] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const nm = p => (lang === 'ja' ? p.nameJa || p.nameEn : p.nameEn || p.nameJa)

  // rev: reload after any write (link, unlink, order, approval changes elsewhere)
  const lib = useMemo(() => unassignedMedia(), [rev])
  const products = useMemo(() => allProducts().filter(p => user.role !== 'ec' || p.status === 'approved'), [rev, user.role])
  let list = products
  if (filter === 'few') list = list.filter(p => p.images.length < 2)
  if (q.trim()) { const n = norm(q); list = list.filter(p => norm([p.partNumber, p.nameEn, p.nameJa, p.manufacturer].join(' ')).includes(n)) }
  const p = products.find(x => x.id === pid) || list[0]
  useEffect(() => { if (p && p.id !== pid) setPid(p.id) }, [p?.id])
  const sugFor = p ? lib.filter(m => m.suggest && m.suggest.code === p.partNumber) : []
  const withSuggest = lib.filter(m => m.suggest)

  const link = async (mid, asMain) => { if (await linkMedia(mid, p.id, asMain, user)) toast(t('map.linkedTo', { c: p.partNumber })) }
  const unlink = async i => { await unlinkImage(p.id, i, user); toast(t('map.unlinkedToast')) }
  const onDrop = e => { e.preventDefault(); setDragOver(false); const id = e.dataTransfer.getData('text/plain'); if (id && lib.some(m => m.id === id)) link(id, false) }

  const MediaCard = ({ m, sug }) => (
    <div draggable onDragStart={e => e.dataTransfer.setData('text/plain', m.id)} className="cursor-grab rounded-lg border border-line bg-white p-1.5 active:cursor-grabbing">
      {m.type === 'video' ? <div className="flex h-24 items-center justify-center rounded bg-gray-800 text-white">▶</div> : <ProductImage image={m} className="h-24 w-full" rounded="rounded" />}
      <div className="mt-1 truncate text-xs font-medium" title={m.name}>{m.name}</div>
      <div className="truncate text-[11px] text-gray-500">{m.source}</div>
      {m.suggest && <div className="mt-0.5 flex items-center gap-1 text-[11px]">→ {m.suggest.code} <ConfBadge level={m.suggest.conf} /></div>}
      <div className="mt-1.5 flex gap-1">
        <button className={sug ? primary : ghost} onClick={() => link(m.id, false)}>{t('map.link')}</button>
        <button className={ghost} onClick={() => link(m.id, true)}>★ {t('map.linkMain')}</button>
      </div>
    </div>
  )

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-bold">{t('map.title')}</h1><p className="mt-1 text-sm text-gray-500">{t('map.subtitle')}</p></div>
        {can(user, 'upload') && <Link to="/import" state={{ tab: 'media' }} className="rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50">{t('map.uploadMedia')}</Link>}
      </div>
      {user.role === 'ec' && <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{t('map.ecNote')}</div>}

      <div className="mt-4 rounded-xl border border-line bg-white p-5">
        <div className="flex gap-1 border-b border-line text-sm">
          {[['product', t('map.byProduct')], ['suggest', `${t('map.suggestions')} (${withSuggest.length})`]].map(([k, label]) => (
            <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-4 py-2 font-medium ${tab === k ? 'border-brand-600 text-brand-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>{label}</button>
          ))}
        </div>

        {tab === 'suggest' ? (
          <div className="mt-4">
            <p className="text-sm text-gray-500">{t('map.suggestHint')}</p>
            <div className="mt-3 overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[820px] text-sm">
                <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500"><tr>{[t('media.file'), t('map.source'), t('media.suggest'), t('media.conf'), t('media.target'), ''].map((c, i) => <th key={i} className="px-3 py-2 font-medium">{c}</th>)}</tr></thead>
                <tbody>
                  {withSuggest.map(m => {
                    const sp = products.find(x => x.partNumber === m.suggest.code)
                    return (
                      <tr key={m.id} className="border-t border-line align-middle">
                        <td className="px-3 py-2"><div className="flex items-center gap-2"><ProductImage image={m} className="h-12 w-12" /><span className="text-xs">{m.name}</span></div></td>
                        <td className="px-3 py-2 text-xs">{m.source}</td>
                        <td className="px-3 py-2">{sp ? <div className="flex items-center gap-2"><ProductImage product={sp} className="h-10 w-10" /><span>{sp.partNumber} {nm(sp)}</span></div> : <>{m.suggest.code} <span className="text-xs text-gray-400">{t('map.notInDb')}</span></>}
                          <div className="text-xs text-gray-500">{t('media.by_' + (m.suggest.by || 'layout'))}</div></td>
                        <td className="px-3 py-2"><ConfBadge level={m.suggest.conf} /></td>
                        <td className="px-3 py-2"><select className={input} value={m.suggest.code} onChange={e => setSuggestion(m.id, e.target.value)}>
                          {!sp && <option value={m.suggest.code}>{m.suggest.code}</option>}{products.map(x => <option key={x.id} value={x.partNumber}>{x.partNumber} {nm(x)}</option>)}</select></td>
                        <td className="whitespace-nowrap px-3 py-2"><div className="flex gap-1.5">
                          <button disabled={!sp} className={primary} onClick={async () => { if (await linkMedia(m.id, sp.id, !sp.images.length, user)) toast(t('map.linkedTo', { c: sp.partNumber })) }}>✓ {t('media.accept')}</button>
                          <button className={ghost} onClick={() => dismissSuggestion(m.id)}>{t('map.dismiss')}</button></div></td>
                      </tr>
                    )
                  })}
                  {!withSuggest.length && <tr><td colSpan={6} className="px-3 py-12 text-center text-gray-500">{t('map.noSuggestions')}</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="mt-4 grid gap-6 lg:grid-cols-[300px_1fr]">
            {/* Product picker */}
            <div>
              <input className={input} placeholder={t('map.search')} value={q} onChange={e => setQ(e.target.value)} />
              <div className="mt-2 flex gap-1 rounded-lg bg-gray-100 p-0.5 text-xs">
                {[['few', t('map.fewImages')], ['all', t('imp.all')]].map(([k, label]) => <button key={k} onClick={() => setFilter(k)} className={`flex-1 rounded-md px-2 py-1 ${filter === k ? 'bg-white font-medium shadow-sm' : 'text-gray-500'}`}>{label}</button>)}
              </div>
              <div className="mt-2 max-h-[560px] space-y-1 overflow-y-auto pr-1">
                {list.map(x => (
                  <button key={x.id} onClick={() => setPid(x.id)} className={`flex w-full items-center gap-2.5 rounded-lg border p-2 text-left ${p && x.id === p.id ? 'border-brand-500 bg-brand-50' : 'border-transparent hover:bg-gray-50'}`}>
                    <ProductImage product={x} className="h-11 w-11 shrink-0" />
                    <span className="min-w-0"><span className="block truncate text-[13px] font-semibold">{nm(x)}</span><span className="block text-xs text-gray-500">{x.partNumber} · {t('map.nImages', { n: x.images.length })}</span></span>
                  </button>
                ))}
                {!list.length && <div className="py-10 text-center text-sm text-gray-500">{t('map.noProducts')}</div>}
              </div>
            </div>

            {/* Selected product */}
            <div className="min-w-0">
              {p && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-semibold">{nm(p)} <span className="text-sm font-normal text-gray-500">{p.partNumber}</span></h2>
                    <Link to="/products" state={{ open: p.id }} className={ghost}>{t('map.openProduct')}</Link>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold">{t('map.linked')} <span className="font-normal text-gray-400">{t('map.linkedHint')}</span></h3>
                  <div onDragOver={e => { e.preventDefault(); setDragOver(true) }} onDragLeave={() => setDragOver(false)} onDrop={onDrop}
                    className={`mt-2 min-h-[140px] rounded-xl border-2 border-dashed p-3 transition ${dragOver ? 'border-brand-500 bg-brand-50' : 'border-gray-200'}`}>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                      {p.images.map((im, k) => (
                        <div key={k} className={`rounded-lg border bg-white p-1.5 ${im.main ? 'border-brand-500 ring-1 ring-brand-500' : 'border-line'}`}>
                          {im.type === 'video' ? <div className="flex h-24 items-center justify-center rounded bg-gray-800 text-white">▶</div> : <ProductImage image={im} className="h-24 w-full" rounded="rounded" />}
                          <div className="mt-1 truncate text-xs">{im.main ? '★ ' + t('pv.main') : t('pv.sub')} · {im.name || im.file}</div>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {!im.main && <button className={ghost} title={t('pv.setMain')} onClick={() => setMainImage(p.id, k, user)}>★</button>}
                            <button className={ghost} disabled={k === 0} onClick={() => moveImage(p.id, k, -1, user)}>←</button>
                            <button className={ghost} disabled={k === p.images.length - 1} onClick={() => moveImage(p.id, k, 1, user)}>→</button>
                            <button className={danger} onClick={() => unlink(k)}>{t('map.unlink')}</button>
                          </div>
                        </div>
                      ))}
                    </div>
                    {!p.images.length && <div className="py-8 text-center text-sm text-gray-400">{t('map.noLinked')}</div>}
                  </div>

                  {sugFor.length > 0 && (<>
                    <h3 className="mt-5 text-sm font-semibold">{t('map.suggestedFor')}</h3>
                    <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{sugFor.map(m => <MediaCard key={m.id} m={m} sug />)}</div>
                  </>)}

                  <h3 className="mt-5 text-sm font-semibold">{t('map.library')} <span className="font-normal text-gray-400">({lib.length}) {t('map.libraryHint')}</span></h3>
                  <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{lib.map(m => <MediaCard key={m.id} m={m} />)}</div>
                  {!lib.length && <div className="py-6 text-sm text-gray-400">{t('map.libEmpty')}</div>}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
