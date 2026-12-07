// Bell with unread count and a dropdown of role-specific notices (what needs this user's attention).
//  SCM: returned products to fix, approver: items waiting   EC: approved products not yet EC-usable   Admin: error log entries
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { allProducts } from '../services/productService'
import { getLogs } from '../services/logService'
import { getAlerts } from '../services/settingsService'
import { IconBell } from './Icons'

export function useNotices() {
  const { t, lang, user, rev } = useApp()
  return useMemo(() => {
    const n = [], all = allProducts()
    if (user.role === 'scm') {
      all.filter(p => p.status === 'rejected' && p.createdBy === user.id)
        .forEach(p => n.push({ id: 'rej' + p.id, txt: t('notif.rejected', { name: (lang === 'ja' ? p.nameJa || p.nameEn : p.nameEn || p.nameJa), code: p.partNumber }), to: '/approvals', state: { tab: 'mine' } }))
      const c = all.filter(p => p.status === 'pending').length
      if (user.approver && c) n.push({ id: 'pend', txt: t('notif.pending', { n: c }), to: '/approvals', state: { tab: 'pending' } })
    }
    if (user.role === 'ec') {
      const c = all.filter(p => p.status === 'approved' && !p.flags.ecUsable).length
      if (c) n.push({ id: 'ec', txt: t('notif.ec', { n: c }), to: '/products' })
    }
    if (user.role === 'admin') {
      getAlerts().slice(0, 5).forEach((a, i) => n.push({ id: 'al' + i, txt: '⚠ ' + a.msg, to: '/settings', state: { tab: 'alerts' } }))
      const e = getLogs().filter(l => l.type === 'error').length
      if (e) n.push({ id: 'err', txt: t('notif.errors', { n: e }), to: '/settings', state: { tab: 'logs' } })
    }
    return n
  }, [rev, user, lang, t])
}

export default function NotificationBell() {
  const { t } = useApp()
  const notes = useNotices()
  const [open, setOpen] = useState(false)
  const nav = useNavigate(), box = useRef(null)
  useEffect(() => {
    const h = e => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h)
  }, [])
  return (
    <div className="relative" ref={box}>
      <button onClick={() => setOpen(o => !o)} title={t('notif.title')} aria-label={t('notif.title')} className="relative rounded-lg border border-line p-2 text-gray-500 hover:bg-gray-50">
        <IconBell />
        {notes.length > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">{notes.length}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-80 overflow-hidden rounded-xl border border-line bg-white shadow-lg">
          <div className="border-b border-line px-4 py-2.5 text-sm font-semibold">{t('notif.title')}</div>
          {notes.length ? notes.map(x => (
            <button key={x.id} onClick={() => { setOpen(false); nav(x.to, { state: x.state }) }} className="block w-full border-b border-line px-4 py-2.5 text-left text-sm last:border-0 hover:bg-brand-50/50">{x.txt}</button>
          )) : <div className="px-4 py-6 text-center text-sm text-gray-400">{t('notif.none')}</div>}
        </div>
      )}
    </div>
  )
}
