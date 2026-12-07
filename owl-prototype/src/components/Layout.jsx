// App shell: left sidebar (role-based menu) + top bar + page content. Layout pattern inspired by modern PIM tools.
import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { menuFor } from '../data/users'
import Logo from './Logo'
import NotificationBell from './NotificationBell'
import { IconProducts, IconImport, IconApprove, IconMetrics, IconSettings, IconLogout, IconGlobe, IconPlus, IconImage, IconExport, IconUsers, IconReset } from './Icons'
import Modal from './Modal'
import { resetDemo } from '../services/storage'
import { unassignedMedia } from '../services/mediaService'
import { allProducts } from '../services/productService'

const MENU = {
  products: { to: '/products', Icon: IconProducts },
  import: { to: '/import', Icon: IconImport },
  add: { to: '/add', Icon: IconPlus },
  mapping: { to: '/mapping', Icon: IconImage },
  export: { to: '/export', Icon: IconExport },
  users: { to: '/users', Icon: IconUsers },
  approvals: { to: '/approvals', Icon: IconApprove },
  metrics: { to: '/metrics', Icon: IconMetrics },
  settings: { to: '/settings', Icon: IconSettings },
}

export default function Layout({ children }) {
  const { user, logout, lang, setLang, t, rev, toast } = useApp()
  const unlinked = unassignedMedia().length   // badge on Image Mapping; recomputed when rev changes
  // SCM label is "Approvals"; EC / Admin only get the read-only "Approval History". Badge: items waiting (approver) or returned to me (SCM).
  const navKey = k => (k === 'approvals' && user.role !== 'scm' ? 'nav.history' : 'nav.' + k)
  const apprCount = user.role !== 'scm' ? 0 : allProducts().filter(p => (user.approver ? p.status === 'pending' : p.status === 'rejected' && p.createdBy === user.id)).length
  const badge = k => (k === 'mapping' ? unlinked : k === 'approvals' ? apprCount : 0)
  const [menu, setMenu] = useState(false), [confirmReset, setConfirmReset] = useState(false)
  useEffect(() => { if (sessionStorage.getItem('owl.resetDone')) { sessionStorage.removeItem('owl.resetDone'); toast(t('menu.resetDone')) } }, [])   // shown once after the reload
  const loc = useLocation()
  const key = loc.pathname.split('/')[1] || 'products'
  const initials = user.name.split(' ').map(s => s[0]).join('')

  const link = k => {
    const { to, Icon } = MENU[k]
    return (
      <NavLink key={k} to={to}
        className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-brand-50 text-brand-700' : 'text-gray-600 hover:bg-gray-50'}`}>
        <Icon /> <span className="flex-1">{t(navKey(k))}</span>{badge(k) > 0 && <span className="rounded-full bg-[rgba(217,45,32,.09)] px-2 py-0.5 text-[11px] font-semibold text-[#b42318]">{badge(k)}</span>}
      </NavLink>
    )
  }

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-white md:flex">
        <div className="flex h-16 items-center border-b border-line px-5"><Logo /></div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {menuFor(user).filter(k => k !== 'settings').map(k => link(k))}
        </nav>
        {/* Settings sits at the bottom of the sidebar (Admin only) */}
        {menuFor(user).includes('settings') && <div className="border-t border-line p-3">{link('settings')}</div>}
        <div className="border-t border-line p-4 text-xs text-gray-400">{t('tagline')}</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-line bg-white/90 px-4 backdrop-blur md:px-8">
          <div className="text-sm font-medium text-gray-500">{t(navKey(key))}</div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            {/* EN / JP toggle */}
            <div className="flex items-center gap-1 rounded-lg border border-line p-0.5 text-xs font-semibold" title={t('top.language')}>
              <IconGlobe width={14} height={14} className="ml-1.5 text-gray-400" />
              {['en', 'ja'].map(l => (
                <button key={l} onClick={() => setLang(l)}
                  className={`rounded-md px-2 py-1 ${lang === l ? 'bg-brand-600 text-white' : 'text-gray-500 hover:bg-gray-50'}`}>{l === 'en' ? 'EN' : '日本語'}</button>
              ))}
            </div>
            {/* Profile menu: click the avatar to open, contains Log out */}
            <div className="relative">
              <button onClick={() => setMenu(m => !m)} aria-haspopup="menu" aria-expanded={menu} title={lang === 'ja' ? user.nameJa : user.name} className="flex items-center rounded-full p-0.5 hover:ring-2 hover:ring-brand-100">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">{initials}</span>
              </button>
              {menu && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setMenu(false)} />
                  <div role="menu" className="absolute right-0 z-30 mt-2 w-56 overflow-hidden rounded-xl border border-line bg-white shadow-lg">
                    <div className="border-b border-line px-4 py-3">
                      <div className="text-sm font-medium">{lang === 'ja' ? user.nameJa : user.name}</div>
                      <div className="text-xs text-gray-500">{t('roles.' + user.role)}{user.approver ? ' · ' + t('roles.approverFlag') : ''}</div>
                      <div className="mt-0.5 truncate text-xs text-gray-400">{user.email}</div>
                    </div>
                    <button role="menuitem" onClick={() => { setMenu(false); setConfirmReset(true) }} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50"><IconReset width={16} height={16} />{t('menu.reset')}</button>
                    <button role="menuitem" onClick={() => { setMenu(false); logout() }} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50"><IconLogout width={16} height={16} />{t('top.logout')}</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>
        {confirmReset && (
          <Modal onClose={() => setConfirmReset(false)} title={t('menu.reset')}
            footer={<><button className="rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50" onClick={() => setConfirmReset(false)}>{t('set.cancel')}</button>
              <button className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700" onClick={resetDemo}>{t('menu.reset')}</button></>}>
            <p className="text-sm text-gray-600">{t('menu.resetMsg')}</p>
          </Modal>
        )}
        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 md:p-8">{children}</main>
      </div>
    </div>
  )
}
