// Settings (Admin only): field names, AI model, system, logs, alerts. User accounts live in User Management.
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { getSettings, saveSettings, getAlerts, sendTestAlert } from '../services/settingsService'
import { getFieldDefs, saveField, CORE_FIELDS } from '../services/fieldService'
import { getLogs } from '../services/logService'
import { getUser } from '../services/userService'
import { fmtDateTime } from '../utils/format'
import Modal from '../components/Modal'

const input = 'mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'
const btn = 'rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-40'
const primary = btn + ' bg-brand-600 text-white hover:bg-brand-700'
const ghost = btn + ' border border-line bg-white hover:bg-gray-50'
const TABS = ['fields', 'ai', 'system', 'logs', 'alerts']
const th = 'px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500'
const IP = /^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)(\/(3[0-2]|[12]?\d))?$/

export default function Settings() {
  const { t, lang, user, toast } = useApp()
  const loc = useLocation()
  const [tab, setTab] = useState(TABS.includes(loc.state?.tab) ? loc.state.tab : 'fields')
  return (
    <div>
      <h1 className="text-2xl font-bold">{t('set.title')}</h1>
      <p className="mt-1 text-sm text-gray-500">{t('set.subtitle')}</p>
      <div className="mt-5 flex flex-wrap gap-1 border-b border-line">
        {TABS.map(k => <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${tab === k ? 'border-brand-600 text-brand-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>{t('set.tab' + k[0].toUpperCase() + k.slice(1))}</button>)}
      </div>
      <div className="mt-5">
        {tab === 'fields' && <Fields />}
        {tab === 'ai' && <Ai />}
        {tab === 'system' && <System />}
        {tab === 'logs' && <Logs />}
        {tab === 'alerts' && <Alerts />}
      </div>
    </div>
  )

  // ---- Field names ----
  function Fields() {
    const [n, setN] = useState(0), [f, setF] = useState(null), [err, setErr] = useState('')
    const defs = (n, getFieldDefs())
    const open = (d, isNew) => { setF({ ...(d || { key: '', ja: '', en: '', required: false, syn: [] }), syn: (d?.syn || []).join(', '), isNew }); setErr('') }
    function save() {
      const e = saveField(f, f.isNew, user)
      if (e) { setErr(e); return }
      setF(null); setN(x => x + 1); toast(t('set.fieldSaved'))
    }
    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="max-w-2xl text-sm text-gray-500">{t('set.fieldsHint')}</p><button className={primary} onClick={() => open(null, true)}>＋ {t('set.add')}</button></div>
        <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50"><tr><th className={th}>{t('set.fKey')}</th><th className={th}>{t('set.fJa')}</th><th className={th}>{t('set.fEn')}</th><th className={th}>{t('set.fReq')}</th><th className={th}>{t('set.fSyn')}</th><th className={th} /></tr></thead>
            <tbody>{defs.map(d => (
              <tr key={d.key} className="border-t border-line">
                <td className="px-4 py-2.5 font-mono text-xs">{d.key} <span className="ml-1 rounded bg-gray-100 px-1.5 py-0.5 font-sans text-[10px] text-gray-500">{t(CORE_FIELDS.includes(d.key) ? 'set.core' : 'set.custom')}</span></td>
                <td className="px-4 py-2.5">{d.ja}</td><td className="px-4 py-2.5">{d.en}</td>
                <td className="px-4 py-2.5">{d.required ? '✓' : '—'}</td>
                <td className="max-w-xs truncate px-4 py-2.5 text-xs text-gray-500" title={d.syn.join(', ')}>{d.syn.join(', ')}</td>
                <td className="px-4 py-2.5 text-right"><button className={ghost + ' !px-3 !py-1 text-xs'} onClick={() => open(d, false)}>{t('set.edit')}</button></td>
              </tr>))}</tbody>
          </table>
        </div>
        {f && (
          <Modal onClose={() => setF(null)} title={t(f.isNew ? 'set.newField' : 'set.editField')}
            footer={<><button className={ghost} onClick={() => setF(null)}>{t('set.cancel')}</button><button className={primary} onClick={save}>{t('set.save')}</button></>}>
            <div className="space-y-3">
              <label className="block text-xs font-medium text-gray-500">{t('set.fKey')}<input disabled={!f.isNew} className={`${input} ${err ? 'border-red-400' : 'border-line'} disabled:bg-gray-50`} value={f.key} onChange={e => setF({ ...f, key: e.target.value })} />{err && <span className="mt-0.5 block text-red-600">{t('set.' + err)}</span>}</label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-gray-500">{t('set.fJa')}<input className={input + ' border-line'} value={f.ja} onChange={e => setF({ ...f, ja: e.target.value })} /></label>
                <label className="block text-xs font-medium text-gray-500">{t('set.fEn')}<input className={input + ' border-line'} value={f.en} onChange={e => setF({ ...f, en: e.target.value })} /></label>
              </div>
              <label className="block text-xs font-medium text-gray-500">{t('set.fSyn')}<textarea rows={3} className={input + ' border-line'} value={f.syn} onChange={e => setF({ ...f, syn: e.target.value })} /></label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.required} onChange={e => setF({ ...f, required: e.target.checked })} />{t('set.fReq')}</label>
            </div>
          </Modal>
        )}
      </>
    )
  }

  // ---- AI model ----
  function Ai() {
    const s0 = getSettings()
    const [s, setS] = useState({ llm: s0.llm, llmTemperature: s0.llmTemperature, confHigh: s0.confHigh, confMedium: s0.confMedium }), [e, setE] = useState({})
    const num = (k, v) => setS(x => ({ ...x, [k]: v }))
    function save() {
      const E = {}, T = Number(s.llmTemperature), H = Number(s.confHigh), M = Number(s.confMedium)
      if (s.llmTemperature === '' || isNaN(T) || T < 0 || T > 1) E.llmTemperature = t('set.badTemp')
      if (isNaN(H) || isNaN(M) || H > 1 || M < 0 || M >= H) E.conf = t('set.badConf')
      setE(E); if (Object.keys(E).length) return
      const msg = s.llm !== s0.llm ? t('set.switched', { a: t('ai.' + s0.llm), b: t('ai.' + s.llm) }) : 'AI settings updated'
      saveSettings({ llm: s.llm, llmTemperature: T, confHigh: H, confMedium: M }, user, msg)
      toast(t('set.saved'))
    }
    return (
      <div className="max-w-xl space-y-4 rounded-xl border border-line bg-white p-5">
        <p className="text-sm text-gray-500">{t('set.aiHint')}</p>
        <div className="flex flex-wrap gap-3">{['gemini', 'chatgpt'].map(m => (
          <label key={m} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium ${s.llm === m ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line'}`}>
            <input type="radio" name="llm" checked={s.llm === m} onChange={() => num('llm', m)} />{t('ai.' + m)}</label>))}
          <button className={ghost} onClick={() => toast(t('set.testOk', { m: t('ai.' + s.llm) }))}>{t('set.test')}</button></div>
        <label className="block text-xs font-medium text-gray-500">{t('set.temp')}<input type="number" step="0.05" className={`${input} ${e.llmTemperature ? 'border-red-400' : 'border-line'}`} value={s.llmTemperature} onChange={ev => num('llmTemperature', ev.target.value)} />{e.llmTemperature && <span className="block text-red-600">{e.llmTemperature}</span>}</label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium text-gray-500">{t('set.confHigh')}<input type="number" step="0.05" className={`${input} ${e.conf ? 'border-red-400' : 'border-line'}`} value={s.confHigh} onChange={ev => num('confHigh', ev.target.value)} /></label>
          <label className="block text-xs font-medium text-gray-500">{t('set.confMed')}<input type="number" step="0.05" className={`${input} ${e.conf ? 'border-red-400' : 'border-line'}`} value={s.confMedium} onChange={ev => num('confMedium', ev.target.value)} /></label>
        </div>
        {e.conf && <p className="text-xs text-red-600">{e.conf}</p>}
        <div className="flex justify-end"><button className={primary} onClick={save}>{t('set.save')}</button></div>
      </div>
    )
  }

  // ---- System ----
  function System() {
    const s0 = getSettings()
    const [s, setS] = useState({ maxUploadMB: s0.maxUploadMB, maxPages: s0.maxPages, backupTime: s0.backupTime, logRetentionDays: s0.logRetentionDays, sessionTimeout: s0.sessionTimeout, ga4: s0.ga4, ga4Id: s0.ga4Id, ipRestrict: s0.ipRestrict, ipAllow: s0.ipAllow }), [e, setE] = useState({})
    const up = (k, v) => setS(x => ({ ...x, [k]: v }))
    const RANGES = { maxUploadMB: [1, 500], maxPages: [1, 500], logRetentionDays: [1, 365], sessionTimeout: [5, 480] }
    function save() {
      const E = {}
      Object.entries(RANGES).forEach(([k, [lo, hi]]) => { const v = Number(s[k]); if (s[k] === '' || !Number.isInteger(v) || v < lo || v > hi) E[k] = t('set.badNum', { r: `${lo}–${hi}` }) })
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.backupTime)) E.backupTime = t('set.badTime')
      if (s.ipRestrict && !s.ipAllow.split(/[,\s]+/).filter(Boolean).every(x => IP.test(x)) ) E.ipAllow = t('set.badIp')
      if (s.ipRestrict && !s.ipAllow.trim()) E.ipAllow = t('set.badIp')
      setE(E); if (Object.keys(E).length) return
      saveSettings({ ...s, maxUploadMB: +s.maxUploadMB, maxPages: +s.maxPages, logRetentionDays: +s.logRetentionDays, sessionTimeout: +s.sessionTimeout }, user, 'System settings updated')
      toast(t('set.saved'))
    }
    const N = (k, label) => <label className="block text-xs font-medium text-gray-500">{label}<input className={`${input} ${e[k] ? 'border-red-400' : 'border-line'}`} value={s[k]} onChange={ev => up(k, ev.target.value)} />{e[k] && <span className="block text-red-600">{e[k]}</span>}</label>
    return (
      <div className="max-w-2xl space-y-4 rounded-xl border border-line bg-white p-5">
        <div className="grid gap-3 sm:grid-cols-2">{N('maxUploadMB', t('set.maxMB'))}{N('maxPages', t('set.maxPages'))}{N('backupTime', t('set.backup'))}{N('logRetentionDays', t('set.retention'))}{N('sessionTimeout', t('set.session'))}{N('ga4Id', t('set.ga4Id'))}</div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.ga4} onChange={ev => up('ga4', ev.target.checked)} />{t('set.ga4')}</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.ipRestrict} onChange={ev => up('ipRestrict', ev.target.checked)} />{t('set.ipRestrict')}</label>
        {s.ipRestrict && N('ipAllow', t('set.ipAllow'))}
        <div className="flex justify-end"><button className={primary} onClick={save}>{t('set.save')}</button></div>
      </div>
    )
  }

  // ---- Logs ----
  function Logs() {
    const [type, setType] = useState(''), [q, setQ] = useState('')
    const all = getLogs(), cnt = k => all.filter(l => l.type === k).length
    const nm = id => getUser(id)?.name || id
    const rows = all.filter(l => (!type || l.type === type) && (!q || (l.msg + nm(l.user)).toLowerCase().includes(q.toLowerCase())))
    function download() {
      const c = s => '"' + String(s).replace(/"/g, '""') + '"'
      const csv = '﻿' + ['at,type,user,message', ...rows.map(l => [l.at, l.type, nm(l.user), l.msg].map(c).join(','))].join('\r\n')
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'owl-logs.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    }
    const pill = (k, label, n) => <button key={k} onClick={() => setType(k)} className={`rounded-full border px-3 py-1 text-xs font-medium ${type === k ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-white text-gray-600 hover:bg-gray-50'}`}>{label} ({n})</button>
    const color = { access: 'bg-blue-50 text-blue-700', error: 'bg-red-50 text-red-700', operation: 'bg-green-50 text-green-700' }
    return (
      <>
        <p className="text-sm text-gray-500">{t('set.logsHint')}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {pill('', t('set.all'), all.length)}{['access', 'error', 'operation'].map(k => pill(k, t('log.' + k), cnt(k)))}
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={t('set.logSearch')} className="ml-auto w-56 rounded-lg border border-line px-3 py-1.5 text-sm outline-none focus:border-brand-500" />
          <button className={ghost + ' !py-1.5'} onClick={download}>{t('set.download')}</button>
        </div>
        <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50"><tr><th className={th}>{t('set.colAt')}</th><th className={th}>{t('set.colType')}</th><th className={th}>{t('set.colUser')}</th><th className={th}>{t('set.colMsg')}</th></tr></thead>
            <tbody>{rows.slice(0, 200).map((l, i) => (
              <tr key={i} className="border-t border-line"><td className="whitespace-nowrap px-4 py-2 text-xs text-gray-500">{fmtDateTime(l.at)}</td>
                <td className="px-4 py-2"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${color[l.type]}`}>{t('log.' + l.type)}</span></td>
                <td className="whitespace-nowrap px-4 py-2 text-xs">{nm(l.user)}</td><td className="px-4 py-2">{l.msg}</td></tr>))}
              {!rows.length && <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">{t('set.noLogs')}</td></tr>}</tbody>
          </table>
        </div>
      </>
    )
  }

  // ---- Alerts ----
  function Alerts() {
    const s0 = getSettings()
    const [s, setS] = useState({ alertEmail: s0.alertEmail, alertTo: s0.alertTo }), [n, setN] = useState(0), [err, setErr] = useState('')
    const ok = () => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.alertTo.trim()) || (setErr(t('um.badEmail')), false)
    return (
      <div className="max-w-2xl space-y-4">
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">{t('set.alertsLater')}</p>
        <div className="space-y-3 rounded-xl border border-line bg-white p-5">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.alertEmail} onChange={e => setS({ ...s, alertEmail: e.target.checked })} />{t('set.alertEmail')}</label>
          <label className="block text-xs font-medium text-gray-500">{t('set.alertTo')}<input className={`${input} ${err ? 'border-red-400' : 'border-line'}`} value={s.alertTo} onChange={e => { setErr(''); setS({ ...s, alertTo: e.target.value }) }} />{err && <span className="block text-red-600">{err}</span>}</label>
          <div className="flex justify-end gap-2">
            <button className={ghost} onClick={() => { if (!ok()) return; saveSettings({ alertTo: s.alertTo.trim() }, user, 'Alert recipient updated'); sendTestAlert(t('set.testMsg'), user); setN(x => x + 1); toast(t('set.alertSent')) }}>{t('set.testAlert')}</button>
            <button className={primary} onClick={() => { if (!ok()) return; saveSettings({ alertEmail: s.alertEmail, alertTo: s.alertTo.trim() }, user, 'Alert settings updated'); toast(t('set.saved')) }}>{t('set.save')}</button>
          </div>
        </div>
        <div className="overflow-hidden rounded-xl border border-line bg-white" data-n={n}>
          {getAlerts().length ? getAlerts().map((a, i) => <div key={i} className="flex gap-3 border-t border-line px-4 py-2.5 text-sm first:border-t-0"><span className="whitespace-nowrap text-xs text-gray-500">{fmtDateTime(a.at)}</span><span className="flex-1">{a.msg}</span><span className="text-xs text-gray-400">→ {a.to}</span></div>)
            : <p className="px-4 py-6 text-center text-sm text-gray-400">{t('set.noAlerts')}</p>}
        </div>
      </div>
    )
  }
}
