// Product import (SCM only). Flow from the screen-transition diagram:
//   choose tab (PDF / Excel-CSV / Media) -> drop or pick files (size/page checks) -> AI reads them ->
//   results table (Importable n / Error n) -> click a row = preview popup -> Keep -> register.
import { Fragment, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import {
  getFields, SAMPLE_FILES, checkFiles, extractPdf, startSheet, applyMapping, startMedia, applyMedia, registerRows, revalidate,
  getSession, setSession, recordKpi,
} from '../services/importService'
import { addMedia, removeMedia } from '../services/mediaService'
import { CORE_FIELDS } from '../services/fieldService'
import { getSettings, getLimits } from '../services/settingsService'
import ConfBadge from '../components/ConfBadge'
import ProductImage from '../components/ProductImage'
import ImportPreviewModal from '../components/ImportPreviewModal'
import { allProducts } from '../services/productService'
import { yen } from '../utils/format'
import { IconImport, IconImage, IconFile, IconFiles, IconTable } from '../components/Icons'

const STEPS = ['s1', 's2', 's3', 's4', 's5']
const PER = 10
const card = 'rounded-xl border border-line bg-white p-5'
const btn = 'rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-40'
const primary = btn + ' bg-brand-600 text-white hover:bg-brand-700'
const ghost = btn + ' border border-line bg-white hover:bg-gray-50'
const sm = ' !px-3 !py-1.5'
const input = 'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'
const fmtSize = b => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB')

const STATUS_STYLE = { importable: 'bg-green-50 text-green-700 ring-green-600/20', edited: 'bg-blue-50 text-blue-700 ring-blue-600/20', error: 'bg-red-50 text-red-700 ring-red-600/20', registered: 'bg-gray-100 text-gray-600 ring-gray-500/20' }
const CAT_STYLE = { new: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', update: 'bg-violet-50 text-violet-700 ring-violet-600/20' }
const Pill = ({ cls, children }) => <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${cls}`}>{children}</span>

export default function ProductImport() {
  const { t, lang, user, toast } = useApp()
  const [session, setS] = useState(() => getSession())
  const loc = useLocation()
  const [tab, setTab] = useState(() => loc.state?.tab || getSession()?.kind || 'pdf')
  const [files, setFiles] = useState([])
  const [stage, setStage] = useState(() => (getSession() ? 'done' : 'idle'))   // idle | processing | done
  const [progress, setProgress] = useState(0)
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [sel, setSel] = useState(new Set())
  const [alsoSubmit, setAlsoSubmit] = useState(false)
  const [openId, setOpenId] = useState(null)
  const [drag, setDrag] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearInterval(timer.current), [])

  const commit = next => { setS(next); setSession(next) }
  const reset = () => { clearInterval(timer.current); commit(null); setFiles([]); setStage('idle'); setSel(new Set()); setFilter('all'); setPage(1) }
  const switchTab = k => { setTab(k); if (stage !== 'processing') { /* keep results of another type visible until a new import starts */ } }

  // ---------- files in ----------
  async function accept(list) {
    const checked = await checkFiles(list, tab)
    setFiles(checked)
    const ok = checked.filter(f => f.ok)
    if (!ok.length) { toast(t('imp.allFailed'), 'err'); return }
    if (tab === 'pdf') runPdf(ok)
    else if (tab === 'sheet') {
      const s = await startSheet(ok[0])
      if (!s) { toast(t('imp.err.read'), 'err'); return }
      commit(s); setStage('done'); setSel(new Set())
    } else { commit(await startMedia(ok)); setStage('done') }
  }
  function runPdf(ok) {
    setStage('processing'); setProgress(0); const t0 = performance.now(); let p = 0
    timer.current = setInterval(() => {
      p += 4 + Math.random() * 6; setProgress(p)
      if (p >= 100) {
        clearInterval(timer.current)
        commit(extractPdf(ok, (performance.now() - t0) / 1000)); setStage('done'); setPage(1); setFilter('all'); setSel(new Set())
      }
    }, 120)
  }
  const sampleList = keys => keys.map(k => ({ ...SAMPLE_FILES[k] }))
  const SAMPLES = {
    pdf: [['📄', 'imp.sampleSowa', ['sowa']], ['📄', 'imp.sample001', ['p001']], ['📚', 'imp.sampleMulti', ['sowa', 'p001']], ['⚠', 'imp.sampleBig', ['big'], 1], ['⚠', 'imp.sampleBroken', ['broken'], 1]],
    sheet: [['📊', 'imp.sample002', ['excel002']], ['📊', 'imp.sample003', ['csv003']], ['📊', 'imp.sample004', ['excel004']]],
    media: [['🖼', 'imp.sampleMedia', ['media1', 'media2', 'media3', 'media4']], ['⚠', 'imp.sampleMediaBad', ['mediaBad', 'media1'], 1]],
  }
  const onDrop = e => { e.preventDefault(); setDrag(false); const l = [...e.dataTransfer.files]; if (l.length) accept(tab === 'sheet' ? l.slice(0, 1) : l) }

  // ---------- results helpers ----------
  const rows = session?.rows || []
  const shown = rows.filter(r => filter === 'all' || (filter === 'importable' && ['importable', 'edited'].includes(r.status)) || r.status === filter || r.cat === filter)
  const pages = Math.max(1, Math.ceil(shown.length / PER)), cur = Math.min(page, pages)
  const slice = shown.slice((cur - 1) * PER, cur * PER)
  const nOk = rows.filter(r => ['importable', 'edited'].includes(r.status)).length, nErr = rows.filter(r => r.status === 'error').length, nReg = rows.filter(r => r.status === 'registered').length
  const selRows = rows.filter(r => sel.has(r.id))
  const toggle = id => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const errText = e => t('imp.err.' + e.k, { f: e.f ? t('field.' + e.f) : '', s: e.s })

  function keepRow(id, form, images, variants) {
    const s = { ...session, rows: session.rows.map(r => ({ ...r })) }, r = s.rows.find(x => x.id === id)
    let changed = 0, low = 0
    r.fields = { ...r.fields }
    Object.keys(r.fields).forEach(k => {
      let nv = form[k]; if (k === 'price' && nv !== '') nv = Number(nv)
      if (String(nv ?? '') !== String(r.fields[k].v ?? '')) { changed++; if (r.fields[k].c === 'low') low++; r.fields[k] = { v: nv, c: 'high', note: 'pv.noteUser' } }
    })
    if (JSON.stringify(images) !== JSON.stringify(r.images)) { removeMedia(images.map(i => i.mediaId).filter(Boolean)); r.images = images; changed++ }
    if (JSON.stringify(variants) !== JSON.stringify(r.variants)) { r.variants = variants; changed++ }
    if (changed) { r.edited = true; s.corrections = (s.corrections || 0) + changed; s.lowCorrected = (s.lowCorrected || 0) + low }
    revalidate(r, s.kind)
    commit(s); setOpenId(null)
    toast(changed ? t('pv.saved', { n: changed }) : t('pv.noChange'))
  }
  function register() {
    const bad = selRows.filter(r => r.status === 'error')
    if (bad.length) { toast(t('imp.regErr', { n: bad.length }), 'err'); return }
    const todo = selRows.filter(r => r.status !== 'registered')
    const { created, updated } = registerRows(todo, user, alsoSubmit)
    const s = { ...session, rows: session.rows.map(r => (todo.some(x => x.id === r.id) ? { ...r, registered: true, status: 'registered' } : r)) }
    recordKpi(s, created + updated)
    commit(s); setSel(new Set()); toast(t('imp.registeredToast', { c: created, u: updated }))
  }
  const discard = () => { commit({ ...session, rows: session.rows.filter(r => !sel.has(r.id)) }); setSel(new Set()) }

  // ---------- sheet mapping ----------
  const setMap = (i, key) => commit({ ...session, mapping: session.mapping.map((m, k) => (k === i ? { key, c: m.c || 'high' } : m)) })
  const mapped = new Set((session?.mapping || []).map(m => m.key))
  const missingReq = ['code', 'name', 'price'].filter(k => !mapped.has(k))

  // ---------- media ----------
  const setItem = (id, patch) => commit({ ...session, items: session.items.map(m => (m.id === id ? { ...m, ...patch } : m)) })
  const products = allProducts()
  function doApplyMedia() {
    const { session: s, linked, lib } = applyMedia(session, user, addMedia)
    commit(s); toast(t('media.applied', { n: linked, l: lib }))
  }

  const accepts = tab === 'pdf' ? '.pdf' : tab === 'sheet' ? '.xlsx,.xls,.csv' : 'image/*,video/mp4,.mov'
  const hint = tab === 'pdf' ? t('imp.limits', { mb: getLimits().mb, p: getLimits().pages }) : tab === 'sheet' ? t('imp.sheetHint') : t('imp.mediaHint')
  const showResults = stage === 'done' && session && ((tab === 'pdf' && session.kind === 'pdf') || (tab === 'sheet' && session.kind === 'sheet') || (tab === 'media' && session.kind === 'media'))
  const otherSession = stage === 'done' && session && !showResults

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-bold">{t('imp.title')}</h1><p className="mt-1 text-sm text-gray-500">{t('imp.subtitle')}</p></div>
        {session && <button onClick={reset} className={ghost}>↺ {t('imp.new')}</button>}
      </div>

      {/* Step 1: specify the file */}
      <div className={card + ' mt-9'}>
        <h2 className="font-semibold">{t('imp.specify')}</h2>
        <div className="mt-3 flex gap-1 border-b border-line text-sm">
          {[['pdf', 'PDF'], ['sheet', 'Excel / CSV'], ['media', t('imp.media')]].map(([k, label]) => (
            <button key={k} onClick={() => switchTab(k)} className={`-mb-px border-b-2 px-4 py-2 font-medium ${tab === k ? 'border-brand-600 text-brand-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>{label}</button>
          ))}
        </div>
        <div onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
          className={`mt-4 rounded-xl border-2 border-dashed p-8 text-center transition ${drag ? 'border-brand-500 bg-brand-50' : 'border-gray-300 bg-gray-50/50'}`}>
          <IconImport width={32} height={32} className="mx-auto text-brand-600" />
          <div className="mt-2 font-semibold">{t('imp.drop')}</div>
          <div className="mt-1 text-xs text-gray-500">{hint}</div>
          <label className={primary + ' mt-3 inline-block cursor-pointer'}>{t('imp.choose')}
            <input type="file" hidden accept={accepts} multiple={tab !== 'sheet'} onChange={e => { const l = [...e.target.files]; e.target.value = ''; if (l.length) accept(l) }} />
          </label>
          <div className="mt-4 text-xs text-gray-500">{t('imp.orSample')}</div>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            {SAMPLES[tab].filter(x => !x[3]).map(([ic, key, ks, bad]) => (   /* red error samples are hidden from the screen; file checks still run */
              <button key={key} onClick={() => accept(sampleList(ks))} className={`${btn}${sm} border ${bad ? 'border-red-200 text-red-600 hover:bg-red-50' : 'border-line bg-white hover:bg-gray-50'}`}><span className="inline-flex items-center gap-2">{(({ '📄': IconFile, '📚': IconFiles, '📊': IconTable, '🖼': IconImage })[ic] || (() => ic))({ width: 16, height: 16, className: 'text-brand-600' })} {t(key)}</span></button>
            ))}
          </div>
        </div>
        {files.length > 0 && (
          <ul className="mt-4 divide-y divide-line rounded-lg border border-line text-sm">
            {files.map((f, i) => (
              <li key={i} className={`flex flex-wrap items-center gap-3 px-3 py-2 ${f.ok ? '' : 'bg-red-50/50'}`}>
                <b className="break-all">{f.name}</b><span className="text-gray-500">{fmtSize(f.size)}{f.pages > 0 ? ' · ' + t('imp.pages', { n: f.pages }) : ''}</span>
                <span className="ml-auto flex items-center gap-2">{f.ok ? <Pill cls={STATUS_STYLE.importable}>OK</Pill> : <><Pill cls={STATUS_STYLE.error}>{t('imp.error')}</Pill><span className="text-xs text-red-700">{t('imp.err.' + f.reason.k, f.reason.vars)}</span></>}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Processing */}
      {stage === 'processing' && (
        <div className={card + ' mt-4'}>
          <h2 className="font-semibold">{t('imp.processing')}</h2>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100"><div className="h-full bg-brand-600 transition-all" style={{ width: Math.min(100, progress) + '%' }} /></div>
          <ul className="mt-3 space-y-1.5 text-sm">
            {STEPS.map((k, i) => { const step = Math.min(STEPS.length - 1, Math.floor(progress / (100 / STEPS.length))); return (
              <li key={k} className={`flex items-center gap-2 ${i < step ? 'text-brand-700' : i === step ? 'font-medium' : 'text-gray-400'}`}>
                <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${i < step ? 'bg-brand-600 text-white' : 'bg-gray-100'}`}>{i < step ? '✓' : i + 1}</span>{t('imp.' + k)}</li>) })}
          </ul>
          <div className="mt-3 text-xs text-gray-500">{t('imp.llm', { m: t('ai.' + getSettings().llm) })}</div>
        </div>
      )}
      {otherSession && <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{t('imp.otherSession')}</div>}

      {/* PDF / sheet results */}
      {showResults && session.kind !== 'media' && !(session.kind === 'sheet' && session.step === 'map') && (
        <div className={card + ' mt-4'}>
          {session.simulated && <div className="mb-3 rounded-lg bg-blue-50 p-2.5 text-xs text-blue-800">{t('imp.simNotice')}</div>}
          {session.kind === 'sheet' && session.sheet.simulated && <div className="mb-3 rounded-lg bg-blue-50 p-2.5 text-xs text-blue-800">{t('imp.simSheet')}</div>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <h2 className="font-semibold">{t('imp.results')}</h2>
              <div className="flex gap-3 text-sm">
                <span className="text-green-700">{t('imp.importable')}: <b>{nOk}</b></span>
                <span className="text-red-600">{t('imp.error')}: <b>{nErr}</b></span>
                {nReg > 0 && <span className="text-gray-600">{t('imp.registered')}: <b>{nReg}</b></span>}
              </div>
            </div>
            {session.kind === 'sheet' && <button onClick={() => commit({ ...session, step: 'map' })} className={ghost + sm}>← {t('sheet.back')}</button>}
          </div>
          <div className="mt-1 text-xs text-gray-500">{session.files.map(f => f.name).join(' / ')}{session.extractSecs ? ' · ' + t('imp.took', { s: session.extractSecs.toFixed(1), n: rows.length }) : ''}</div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1 rounded-lg bg-gray-100 p-0.5 text-sm">
              {[['all', t('imp.all') + ` (${rows.length})`], ['importable', t('imp.importable')], ['error', t('imp.error')], ['new', t('cat.new')], ['update', t('cat.update')], ['registered', t('imp.registered')]].map(([k, label]) => (
                <button key={k} onClick={() => { setFilter(k); setPage(1) }} className={`rounded-md px-3 py-1 ${filter === k ? 'bg-white font-medium shadow-sm' : 'text-gray-500'}`}>{label}</button>
              ))}
            </div>
            <button className={ghost + sm} onClick={() => setSel(new Set(rows.filter(r => ['importable', 'edited'].includes(r.status)).map(r => r.id)))}>{t('imp.selImportable')}</button>
          </div>

          <div className="mt-3 overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[1000px] text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                <tr><th className="w-10 px-3 py-2"><input type="checkbox" className="h-4 w-4 accent-green-700" checked={slice.length > 0 && slice.every(r => sel.has(r.id) || r.status === 'registered')} onChange={e => setSel(s => { const n = new Set(s); slice.forEach(r => r.status !== 'registered' && (e.target.checked ? n.add(r.id) : n.delete(r.id))); return n })} /></th>
                  {['preview', 'category', 'confidence', 'status'].map(c => <th key={c} className="px-3 py-2 font-medium">{t('col.' + c)}</th>)}
                  {['supplier', 'maker', 'code', 'jan', 'name', 'spec', 'price'].map(c => <th key={c} className="px-3 py-2 font-medium">{t('field.' + c)}</th>)}</tr>
              </thead>
              <tbody>
                {slice.map(r => (
                  <Fragment key={r.id}>
                    <tr onClick={() => setOpenId(r.id)} className={`cursor-pointer border-t border-line align-top hover:bg-brand-50/40 ${r.status === 'error' ? 'bg-red-50/40' : ''}`}>
                      <td className="px-3 py-2" onClick={e => e.stopPropagation()}><input type="checkbox" disabled={r.status === 'registered'} checked={sel.has(r.id)} onChange={() => toggle(r.id)} className="h-4 w-4 accent-green-700" /></td>
                      <td className="px-3 py-2"><ProductImage image={r.images.find(i => i.main) || r.images[0]} className="h-12 w-12" /></td>
                      <td className="px-3 py-2"><Pill cls={CAT_STYLE[r.cat]}>{t('cat.' + r.cat)}</Pill></td>
                      <td className="px-3 py-2"><ConfBadge level={r.conf} /></td>
                      <td className="px-3 py-2"><Pill cls={STATUS_STYLE[r.status]}>{t('ist.' + r.status)}</Pill>
                        {r.errors[0] && <div className="mt-1 max-w-[160px] text-xs text-red-600">{errText(r.errors[0])}</div>}
                        {r.variants.length > 0 && <div className="mt-1 text-xs text-gray-500">{t('imp.variants', { n: r.variants.length })}</div>}</td>
                      {['supplier', 'maker', 'code', 'jan', 'name', 'spec', 'price'].map(k => {
                        const v = k === 'name' && lang === 'en' && r.fields.nameEn?.v ? r.fields.nameEn.v : k === 'spec' && lang === 'en' && r.fields.specEn?.v ? r.fields.specEn.v : r.fields[k].v
                        const empty = v === '' || v == null
                        return <td key={k} className={`px-3 py-2 ${empty ? 'bg-red-50 text-red-500 outline outline-1 -outline-offset-1 outline-red-300' : ''} ${k === 'spec' ? 'max-w-[240px]' : ''} ${k === 'code' || k === 'jan' ? 'font-mono text-xs' : ''}`}>
                          {empty ? t('imp.empty') : k === 'price' ? yen(v) : k === 'spec' ? <span className="line-clamp-2 text-xs text-gray-600">{String(v)}</span> : String(v)}</td>
                      })}
                    </tr>
                    {r.variants.map((v, i) => (
                      <tr key={r.id + 'v' + i} className="bg-gray-50/60 text-xs text-gray-500"><td /><td /><td colSpan={3} className="px-3 py-1">↳ {t('imp.variant')}</td><td /><td /><td className="px-3 py-1 font-mono">{r.fields.code.v}</td><td className="px-3 py-1 font-mono">{v.jan}</td><td colSpan={2} className="px-3 py-1">{v.color} / {v.size}</td><td /></tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-gray-500">
            <span>{shown.length} {t('list.results')}</span>
            <div className="flex items-center gap-1">
              <button disabled={cur <= 1} onClick={() => setPage(cur - 1)} className="rounded-lg border border-line px-2.5 py-1 hover:bg-gray-50 disabled:opacity-40">‹</button>
              {Array.from({ length: pages }, (_, i) => i + 1).map(n => <button key={n} onClick={() => setPage(n)} className={`h-8 w-8 rounded-lg ${n === cur ? 'bg-brand-600 font-semibold text-white' : 'hover:bg-gray-100'}`}>{n}</button>)}
              <button disabled={cur >= pages} onClick={() => setPage(cur + 1)} className="rounded-lg border border-line px-2.5 py-1 hover:bg-gray-50 disabled:opacity-40">›</button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <div className="text-xs text-gray-500">{t('imp.legend')}</div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={alsoSubmit} onChange={e => setAlsoSubmit(e.target.checked)} className="h-4 w-4 accent-green-700" />{t('imp.alsoSubmit')}</label>
              <button disabled={!sel.size} onClick={discard} className={btn + ' border border-red-200 text-red-600 hover:bg-red-50'}>{t('imp.discard')}</button>
              <button disabled={!selRows.length} onClick={register} className={primary}>{t('imp.register', { n: selRows.length })}</button>
            </div>
          </div>
        </div>
      )}

      {/* Excel / CSV: column mapping (flexible column mapping, FR-FP-008) */}
      {showResults && session.kind === 'sheet' && session.step === 'map' && (
        <div className={card + ' mt-4'}>
          {session.sheet.simulated && <div className="mb-3 rounded-lg bg-blue-50 p-2.5 text-xs text-blue-800">{t('imp.simSheet')}</div>}
          <h2 className="font-semibold">{t('sheet.mapTitle')} <span className="text-sm font-normal text-gray-500">{session.sheet.file} · {t('sheet.rows', { n: session.sheet.rows.length })}</span></h2>
          <p className="mt-1 text-sm text-gray-500">{t('sheet.mapHint')}</p>
          <div className="mt-4 grid items-center gap-x-3 gap-y-2" style={{ gridTemplateColumns: 'minmax(0,1fr) 24px minmax(0,1fr) 90px' }}>
            <b className="text-xs">{t('sheet.srcCol')}</b><span /><b className="text-xs">{t('sheet.sysField')}</b><b className="text-xs">{t('col.confidence')}</b>
            {session.sheet.columns.map((c, i) => (
              <Fragment key={i}>
                <div key={'a' + i} className="min-w-0"><div className="truncate font-medium">{c}</div><div className="truncate text-xs text-gray-500">{t('sheet.eg')} {session.sheet.rows.slice(0, 2).map(r => r[i]).join(' / ')}</div></div>
                <span key={'b' + i} className="text-gray-400">→</span>
                <select key={'c' + i} className={input} value={session.mapping[i].key} onChange={e => setMap(i, e.target.value)}>
                  <option value="ignore">{t('sheet.ignore')}</option><option value="spec">{t('sheet.toSpec')}</option>
                  {getFields().filter(f => f.key !== 'spec').map(f => <option key={f.key} value={f.key}>{CORE_FIELDS.includes(f.key) ? t('field.' + f.key) : (lang === 'ja' ? f.ja : f.en)}</option>)}
                </select>
                <span key={'d' + i}>{session.mapping[i].key === 'ignore' ? <span className="text-gray-400">—</span> : <ConfBadge level={session.mapping[i].c || 'high'} />}</span>
              </Fragment>
            ))}
          </div>
          {(!mapped.has('maker') || !mapped.has('supplier')) && (
            <div className="mt-5 rounded-lg border border-line p-4">
              <h3 className="text-sm font-semibold">{t('sheet.bulkTitle')}</h3><p className="text-xs text-gray-500">{t('sheet.bulkHint')}</p>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {!mapped.has('maker') && <label className="text-xs font-medium text-gray-500">{t('field.maker')}<input className={input + ' mt-1'} value={session.bulk.maker} onChange={e => commit({ ...session, bulk: { ...session.bulk, maker: e.target.value } })} /></label>}
                {!mapped.has('supplier') && <label className="text-xs font-medium text-gray-500">{t('field.supplier')}<input className={input + ' mt-1'} value={session.bulk.supplier} onChange={e => commit({ ...session, bulk: { ...session.bulk, supplier: e.target.value } })} /></label>}
              </div>
            </div>
          )}
          {(mapped.has('size') || mapped.has('color')) && (
            <label className="mt-4 flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 accent-green-700" checked={session.group} onChange={e => commit({ ...session, group: e.target.checked })} />
              <span><b>{t('sheet.group')}</b><span className="block text-xs text-gray-500">{t('sheet.groupHint')}</span></span></label>
          )}
          {missingReq.length > 0 && <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{t('sheet.missingReq', { f: missingReq.map(k => t('field.' + k)).join(', ') })}</div>}
          <div className="mt-4 flex justify-end"><button className={primary} onClick={() => { commit(applyMapping(session)); setPage(1); setFilter('all'); setSel(new Set()) }}>{t('sheet.next')} →</button></div>
        </div>
      )}

      {/* Media: suggested matches, accept / change (FR-FP-009, FR-MP-002) */}
      {showResults && session.kind === 'media' && (
        <div className={card + ' mt-4'}>
          <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">{t('media.title')}</h2><button onClick={doApplyMedia} className={primary}>{t('media.apply')}</button></div>
          <p className="mt-1 text-sm text-gray-500">{t('media.hint')}</p>
          <div className="mt-3 overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500"><tr>{['file', 'suggest', 'conf', 'target', 'role', 'decision'].map(c => <th key={c} className="px-3 py-2 font-medium">{t('media.' + c)}</th>)}</tr></thead>
              <tbody>
                {session.items.map(m => {
                  const sp = m.suggest && products.find(p => p.id === m.suggest.pid), done = ['applied', 'library'].includes(m.decision)
                  return (
                    <tr key={m.id} className="border-t border-line align-middle">
                      <td className="px-3 py-2"><div className="flex items-center gap-3">
                        {m.type === 'video' ? <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-gray-800 text-white">▶</div> : <ProductImage image={m} className="h-12 w-12" />}
                        <div><b>{m.name}</b><div className="text-xs text-gray-500">{t(m.type === 'video' ? 'media.video' : 'media.image')} · {fmtSize(m.size || 0)}</div></div></div></td>
                      <td className="px-3 py-2">{sp ? <>{sp.partNumber} {lang === 'ja' ? sp.nameJa : sp.nameEn}<div className="text-xs text-gray-500">{t('media.by_' + m.suggest.by)}</div></> : <span className="text-gray-400">{t('media.noMatch')}</span>}</td>
                      <td className="px-3 py-2">{m.suggest && <ConfBadge level={m.suggest.conf} />}</td>
                      <td className="px-3 py-2"><select disabled={done} className={input} value={m.target} onChange={e => setItem(m.id, { target: e.target.value, decision: e.target.value ? 'pending' : 'unmatched' })}>
                        <option value="">{t('media.choose')}</option>{products.map(p => <option key={p.id} value={p.id}>{p.partNumber} {lang === 'ja' ? p.nameJa : p.nameEn}</option>)}</select></td>
                      <td className="px-3 py-2"><select disabled={done || m.type === 'video'} className={input} value={m.role} onChange={e => setItem(m.id, { role: e.target.value })}><option value="sub">{t('pv.sub')}</option><option value="main">{t('pv.main')}</option></select></td>
                      <td className="whitespace-nowrap px-3 py-2">
                        {done ? <Pill cls={STATUS_STYLE.registered}>{t('media.d_' + m.decision)}</Pill> : <div className="flex gap-1.5">
                          <button disabled={!m.target} onClick={() => setItem(m.id, { decision: 'accepted' })} className={`${btn}${sm} border ${m.decision === 'accepted' ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-white hover:bg-gray-50'}`}>✓ {t('media.accept')}</button>
                          <button onClick={() => setItem(m.id, { decision: 'rejected' })} className={`${btn}${sm} border ${m.decision === 'rejected' ? 'border-red-500 bg-red-600 text-white' : 'border-line bg-white hover:bg-gray-50'}`}>✕ {t('media.reject')}</button></div>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-gray-500">{t('media.libNote')}</p>
        </div>
      )}

      {openId && rows.find(r => r.id === openId) && (
        <ImportPreviewModal key={openId} row={rows.find(r => r.id === openId)} list={shown} onNav={setOpenId} onKeep={keepRow} onClose={() => setOpenId(null)} />
      )}
    </div>
  )
}
