// PoC Metrics (Admin only): the KPIs the PoC is judged on, computed from real activity in the prototype.
import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import { allProducts } from '../services/productService'
import { getKpi } from '../services/importService'
import { fmtDateTime } from '../utils/format'


// Count-up number: animates from 0 to `to` on mount (respects reduced motion).
function useCount(to, ms = 1100) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(to); return }
    let raf, t0
    const step = ts => { t0 ??= ts; const k = Math.min(1, (ts - t0) / ms); setV(to * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(step) }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [to, ms])
  return v
}
function Count({ to, fmt = n => Math.round(n) }) { return <>{fmt(useCount(to))}</> }

// Small (i) icon with a hover / focus tooltip.
function Info({ text }) {
  return (
    <span className="group relative inline-flex align-middle">
      <button type="button" aria-label="info" className="ml-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full border border-gray-400 text-[10px] font-semibold leading-none text-gray-500 hover:border-brand-600 hover:text-brand-600 focus:border-brand-600 focus:text-brand-600 focus:outline-none">i</button>
      <span role="tooltip" className="pointer-events-none absolute left-1/2 top-6 z-20 w-64 -translate-x-1/2 rounded-lg bg-gray-900 px-3 py-2 text-xs font-normal leading-relaxed text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">{text}</span>
    </span>
  )
}

const SLICES = [['approved', '#002ad7'], ['pending', '#2955ff'], ['draft', '#5a8aff'], ['rejected', '#a9bfff']]
function Donut({ data, total, label, go }) {
  const R = 52, C = 2 * Math.PI * R
  let acc = 0
  return (
    <svg viewBox="0 0 140 140" className="h-44 w-44 shrink-0 -rotate-90">
      <circle cx="70" cy="70" r={R} fill="none" stroke="#f0f3ff" strokeWidth="18" />
      {total > 0 && data.map(d => {
        const len = d.n / total * C, off = acc; acc += len
        return <circle key={d.k} cx="70" cy="70" r={R} fill="none" stroke={d.color} strokeWidth="18" strokeLinecap="butt"
          strokeDasharray={`${go ? Math.max(0, len - 1.5) : 0} ${C}`} strokeDashoffset={-off}
          style={{ transition: 'stroke-dasharray 1.1s cubic-bezier(.22,.8,.3,1) .15s' }} />
      })}
      <g className="rotate-90" style={{ transformOrigin: '70px 70px' }}>
        <text x="70" y="68" textAnchor="middle" className="fill-gray-900 text-[26px] font-bold"><Count to={total} /></text>
        <text x="70" y="86" textAnchor="middle" className="fill-gray-400 text-[10px]">{label}</text>
      </g>
    </svg>
  )
}

export default function Metrics() {
  const { t, rev } = useApp()
  const [go, setGo] = useState(false)
  useEffect(() => { const id = requestAnimationFrame(() => requestAnimationFrame(() => setGo(true))); return () => cancelAnimationFrame(id) }, [])
  const runs = getKpi(), prods = allProducts()
  const pdf = runs.filter(r => r.kind === 'pdf')
  const avg = pdf.length ? pdf.reduce((a, r) => a + r.extractSecs + r.reviewSecs, 0) / pdf.length : null
  const now = new Date(), ym = d => String(d).slice(0, 7)
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1); return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: `${d.getMonth() + 1}/${String(d.getFullYear()).slice(2)}` } })
  const counts = months.map(m => prods.filter(p => ym(p.createdAt) === m.key).length)
  const max = Math.max(1, ...counts), thisMonth = counts[5]
  const lowTotal = runs.reduce((a, r) => a + (r.lowTotal || 0), 0), lowFixed = runs.reduce((a, r) => a + (r.lowCorrected || 0), 0)
  const fmtT = s => s < 90 ? `${Math.round(s)} ${t('kpi.sec')}` : `${(s / 60).toFixed(1)} min`
  const slices = SLICES.map(([k, color]) => ({ k, color, n: prods.filter(p => p.status === k).length }))
  const Card = ({ label, value, sub, i = 0 }) => (
    <div className="owl-rise rounded-xl border border-line bg-white p-5" style={{ animationDelay: `${i * 80}ms` }}><div className="text-xs font-medium text-gray-500">{label}</div><div className="mt-2 text-3xl font-bold text-brand-700">{value}</div><div className="mt-1 text-xs text-gray-400">{sub}</div></div>)
  const th = 'px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500'
  return (
    <div data-rev={rev}>
      <h1 className="text-2xl font-bold">{t('kpi.title')}</h1>
      <p className="mt-1 text-sm text-gray-500">{t('kpi.subtitle')}</p>
      <div className="mt-9 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card label={t('kpi.k1')} value={avg == null ? t('kpi.none') : <Count to={avg} fmt={fmtT} />} sub={t('kpi.k1t')} i={0} />
        <Card label={t('kpi.k2')} value={<Count to={thisMonth} />} sub={t('kpi.k2t')} i={1} />
        <Card label={t('kpi.k3')} value={t('kpi.k3v')} sub={t('kpi.k3t')} i={2} />
        <Card label={t('kpi.k4')} value={lowTotal ? <Count to={lowFixed / lowTotal * 100} fmt={n => Math.round(n) + '%'} /> : t('kpi.none')} sub={`${lowFixed} / ${lowTotal} · ${t('kpi.k4t')}`} i={3} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="owl-rise rounded-xl border border-line bg-white p-5" style={{ animationDelay: '320ms' }}>
          <h2 className="text-sm font-semibold">{t('kpi.monthly')}<Info text={t('kpi.monthlyInfo')} /></h2>
          <div className="mt-4 flex h-40 items-end gap-3">{months.map((m, i) => (
            <div key={m.key} className="flex flex-1 flex-col items-center justify-end gap-1">
              <span className="text-xs font-medium text-gray-600" style={{ opacity: go ? 1 : 0, transition: `opacity .4s ${.5 + i * .08}s` }}><Count to={counts[i]} /></span>
              <div className="w-full max-w-[48px] origin-bottom rounded-t bg-gradient-to-b from-brand-700 to-brand-300" style={{ height: `${counts[i] / max * 100}px`, minHeight: counts[i] ? 4 : 1, transform: `scaleY(${go ? 1 : 0})`, transition: `transform .9s cubic-bezier(.22,.8,.3,1) ${i * 90}ms` }} />
              <span className="text-xs text-gray-400">{m.label}</span></div>))}</div>
        </div>
        <div className="owl-rise rounded-xl border border-line bg-white p-5" style={{ animationDelay: '400ms' }}>
          <h2 className="text-sm font-semibold">{t('kpi.statusTitle')}<Info text={t('kpi.statusInfo')} /></h2>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-6">
            <Donut data={slices} total={prods.length} label={t('kpi.total')} go={go} />
            <ul className="space-y-2 text-sm">{slices.map((d, i) => (
              <li key={d.k} className="flex items-center gap-2" style={{ opacity: go ? 1 : 0, transform: go ? 'none' : 'translateX(-8px)', transition: `all .5s ${.4 + i * .1}s` }}>
                <span className="h-3 w-3 rounded-sm" style={{ background: d.color }} />
                <span className="w-24 text-gray-600">{t('status.' + d.k)}</span>
                <b><Count to={d.n} /></b>
                <span className="text-xs text-gray-400">{prods.length ? Math.round(d.n / prods.length * 100) : 0}%</span>
              </li>))}</ul>
          </div>
        </div>
      </div>
      <h2 className="mt-6 text-sm font-semibold">{t('kpi.runs')}<Info text={t('kpi.runsInfo')} /></h2>
      <div className="mt-2 overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-50"><tr><th className={th}>{t('kpi.colAt')}</th><th className={th}>{t('kpi.colKind')}</th><th className={th}>{t('kpi.colFile')}</th><th className={th}>{t('kpi.colItems')}</th><th className={th}>{t('kpi.colTime')}</th></tr></thead>
          <tbody>{[...runs].reverse().slice(0, 30).map((r, i) => (
            <tr key={i} className="border-t border-line"><td className="whitespace-nowrap px-4 py-2 text-xs text-gray-500">{fmtDateTime(r.at)}</td><td className="px-4 py-2">{r.kind}</td><td className="max-w-xs truncate px-4 py-2">{r.file}</td><td className="px-4 py-2">{r.items}</td><td className="px-4 py-2">{fmtT(r.extractSecs + r.reviewSecs)}</td></tr>))}
            {!runs.length && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400">{t('kpi.noRuns')}</td></tr>}</tbody>
        </table>
      </div>
    </div>
  )
}
