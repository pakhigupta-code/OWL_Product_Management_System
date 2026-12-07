// Login = pick a demo user. Split-screen layout, brand panel + user cards.
import { useApp } from '../context/AppContext'
import { getUsers, authenticate, requestPasswordReset, DEMO_PASSWORD } from '../services/userService'
import { USERS } from '../data/users'
import Modal from '../components/Modal'
import { IconEye, IconEyeOff, IconLock, IconUser } from '../components/Icons'
import { useEffect, useState } from 'react'
import Logo from '../components/Logo'
import ScrollShowcase from '../components/ScrollShowcase'

export default function Login() {
  const { login, t, lang, setLang } = useApp()
  const [scrolled, setScrolled] = useState(false)
  const [uid, setUid] = useState(''), [pw, setPw] = useState(''), [show, setShow] = useState(false), [err, setErr] = useState('')
  const [forgot, setForgot] = useState(false), [fid, setFid] = useState(''), [sent, setSent] = useState(false)
  const order = u => (u.role === 'scm' ? (u.approver ? 1 : 0) : { ec: 2, sp: 3, admin: 4 }[u.role])   // SCM, SCM approver, EC, SP, then System Administrator
  const demo = getUsers().filter(u => USERS.some(d => d.id === u.id)).sort((a, b) => order(a) - order(b))
  const pick = u => { setUid(u.login); setPw(DEMO_PASSWORD); setErr('') }          // role tile fills the form
  function submit(e) {
    e.preventDefault()
    if (!uid.trim() || !pw) { setErr('required'); return }
    const r = authenticate(uid, pw)
    if (r.error) { setErr(r.error); return }
    login(r.user.id)                                                                // opens the home page
  }
  useEffect(() => { const f = () => setScrolled(window.scrollY > 24); f(); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f) }, [])
  return (
    <>
    {/* Sticky transparent header: stays in place while scrolling, gains a soft blur once the page moves */}
    <header className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${scrolled ? 'bg-brand-950/55 py-2.5 shadow-lg shadow-black/10 backdrop-blur-md' : 'bg-brand-950/40 py-4 backdrop-blur-sm lg:bg-transparent lg:backdrop-blur-none'}`}>
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
        <div className="flex items-center gap-4">
          <div className="[&_span]:text-white"><Logo size={scrolled ? 28 : 34} /></div>
          <span className="hidden h-6 w-px bg-white/25 sm:block" />
          <p className="hidden items-center gap-2 text-sm font-medium tracking-wide text-white/90 sm:flex">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-300" />{t('hdr.tagline')}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Shown only after the page has been scrolled a little; jumps back up to the login form */}
          <button type="button" tabIndex={scrolled ? 0 : -1} aria-hidden={!scrolled}
            onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => document.getElementById('lg-uid')?.focus({ preventScroll: true }), 450) }}
            className={`rounded-full bg-brand-600 px-5 py-1.5 text-sm font-semibold text-white shadow-md transition-all duration-300 ${scrolled ? 'translate-x-0 opacity-100' : 'pointer-events-none -translate-x-3 opacity-0'}`}>{t('lg.signIn')}</button>
          <div className="flex items-center gap-1 rounded-full bg-white/90 p-0.5 text-xs font-semibold shadow-sm backdrop-blur">
            {['en', 'ja'].map(l => (
              <button key={l} onClick={() => setLang(l)} className={`rounded-full px-3 py-1 transition ${lang === l ? 'bg-brand-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>{l === 'en' ? 'EN' : '日本語'}</button>
            ))}
          </div>
        </div>
      </div>
    </header>
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 p-12 text-white lg:flex">
        <div className="h-10" />
        <div>
          <h1 className="text-4xl font-bold leading-tight">{t('hero.pre')}{t('hero.pdf')}{t('hero.post')}<br /><span className="text-brand-300">{t('hero.line2')}</span></h1>
          <p className="mt-4 max-w-md text-brand-100/80">{t('hero.sub')}</p>
        </div>
        <p className="text-sm text-brand-100/60">{t('login.demoNote')}</p>
      </div>

      <div className="flex flex-col justify-center bg-white px-6 pb-12 pt-28 sm:px-16 lg:pt-12">
        <div className="mx-auto w-full max-w-lg">
          <h2 className="text-3xl font-bold">{t('login.title')}</h2>
          <p className="mt-1 text-sm text-gray-500">{t('login.sub')}</p>

          <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
            <label className="block text-sm font-medium text-gray-700">{t('lg.userId')}
              <span className={`mt-1.5 flex items-center gap-2 rounded-xl border bg-white px-3.5 transition focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100 ${err ? 'border-red-400' : 'border-line'}`}>
                <IconUser width={18} height={18} className="text-gray-400" />
                <input id="lg-uid" value={uid} onChange={e => { setUid(e.target.value); setErr('') }} autoComplete="username" placeholder={t('lg.userIdPh')} className="w-full bg-transparent py-3 text-sm outline-none" />
              </span>
            </label>
            <label className="block text-sm font-medium text-gray-700">{t('lg.password')}
              <span className={`mt-1.5 flex items-center gap-2 rounded-xl border bg-white px-3.5 transition focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100 ${err ? 'border-red-400' : 'border-line'}`}>
                <IconLock width={18} height={18} className="text-gray-400" />
                <input type={show ? 'text' : 'password'} value={pw} onChange={e => { setPw(e.target.value); setErr('') }} autoComplete="current-password" placeholder="••••••••" className="w-full bg-transparent py-3 text-sm outline-none" />
                <button type="button" onClick={() => setShow(v => !v)} aria-label={t(show ? 'lg.hide' : 'lg.show')} className="rounded p-1 text-gray-400 hover:text-gray-700">{show ? <IconEyeOff width={18} height={18} /> : <IconEye width={18} height={18} />}</button>
              </span>
            </label>
            {err && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{t('lg.' + err)}</p>}
            <button type="submit" className="w-full rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 active:scale-[0.99]">{t('lg.signIn')}</button>
            <div className="text-center"><button type="button" onClick={() => { setForgot(true); setSent(false); setFid(uid) }} className="text-sm font-medium text-brand-600 hover:underline">{t('lg.forgot')}</button></div>
          </form>

          {/* Demo roles: pick one and the form fills itself */}
          <div className="mt-8 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-gray-400"><span className="h-px flex-1 bg-line" />{t('lg.chooseRole')}<span className="h-px flex-1 bg-line" /></div>
          <p className="mt-2 text-center text-xs text-gray-400">{t('lg.roleHint')}</p>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {demo.map(u => {
              const on = uid === u.login
              return (
                <button key={u.id} type="button" onClick={() => pick(u)} aria-pressed={on}
                  className={`flex flex-col items-center rounded-xl border p-3 text-center transition hover:-translate-y-0.5 hover:shadow-md ${on ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-200' : 'border-line bg-white hover:border-brand-300'} ${u.active ? '' : 'opacity-50'}`}>
                  <span className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold ${on ? 'bg-brand-600 text-white' : 'bg-brand-100 text-brand-700'}`}>{u.name.split(' ').map(x => x[0]).join('')}</span>
                  <span className="mt-2 text-xs font-semibold leading-tight">{t('lg.role.' + u.role)}</span>
                  <span className="mt-0.5 text-[11px] leading-tight text-gray-500">{lang === 'ja' ? u.nameJa : u.name}{u.approver ? ' · ' + t('roles.approverFlag') : ''}</span>
                </button>)
            })}
          </div>
        </div>
          <a href="#how-it-works" onClick={e => { e.preventDefault(); document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' }) }} className="mt-8 block text-center text-sm font-medium text-brand-600 hover:underline">{t('how.cta')} ↓</a>
      </div>
    </div>
    <ScrollShowcase />
    {forgot && (
      <Modal onClose={() => setForgot(false)} title={t('lg.resetTitle')}
        footer={sent ? <button className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700" onClick={() => setForgot(false)}>{t('lg.back')}</button>
          : <><button className="rounded-lg border border-line px-4 py-2 text-sm font-medium hover:bg-gray-50" onClick={() => setForgot(false)}>{t('set.cancel')}</button>
            <button className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-40" disabled={!fid.trim()} onClick={() => { requestPasswordReset(fid); setSent(true) }}>{t('lg.resetSend')}</button></>}>
        {sent ? <p className="text-sm text-gray-600">{t('lg.resetSent')}</p> : (
          <label className="block text-sm font-medium text-gray-700">{t('lg.resetBody')}
            <input autoFocus value={fid} onChange={e => setFid(e.target.value)} placeholder={t('lg.userIdPh')} className="mt-2 w-full rounded-lg border border-line px-3 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100" />
          </label>)}
      </Modal>
    )}
    </>
  )
}
