// User Management (Admin only): user accounts + a read-only role permission matrix (FR-UM-002).
import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { getUsers, saveUser, deleteUser } from '../services/userService'
import Modal from '../components/Modal'

const input = 'mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'
const btn = 'rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-40'
const primary = btn + ' bg-brand-600 text-white hover:bg-brand-700'
const ghost = btn + ' border border-line bg-white hover:bg-gray-50'
const ROLE_KEYS = ['scm', 'ec', 'sp', 'admin']
const BLANK = { id: '', name: '', nameJa: '', login: '', email: '', role: 'scm', approver: false, active: true }
const Y = '✓', N = '—'
// capability → what each role gets (from the roles document / PERMS in data/users.js)
const MATRIX = [
  ['upload', { scm: Y }], ['addProduct', { scm: Y }], ['previewFix', { scm: Y }], ['register', { scm: Y }],
  ['editAll', { scm: Y, admin: Y }], ['editEc', { ec: Y }], ['mapImages', { scm: Y, ec: Y }],
  ['approve', { scm: 'approverOnly' }], ['setFlags', { ec: Y, admin: Y }], ['history', { scm: Y, ec: Y, admin: Y }],
  ['export', { scm: Y, ec: Y, sp: Y, admin: Y }], ['templates', { ec: Y, admin: Y }], ['del', { scm: 'own', admin: Y }], ['system', { admin: Y }],
]

export default function UserManagement() {
  const { t, lang, user, toast, rev } = useApp()
  const [tab, setTab] = useState('users')
  const [form, setForm] = useState(null), [errs, setErrs] = useState({}), [del, setDel] = useState(null)
  const users = getUsers()   // reloads when `rev` changes
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const open = u => { setForm(u ? { ...BLANK, ...u } : BLANK); setErrs({}) }
  function save() {
    const e = saveUser(form, user); setErrs(e)
    if (Object.keys(e).length) return
    setForm(null); toast(t('um.saved'))
  }
  const F = (k, label, type = 'text') => (
    <label className="block text-xs font-medium text-gray-500">{label} <span className="text-red-500">*</span>
      <input type={type} className={`${input} ${errs[k] ? 'border-red-400' : 'border-line'}`} value={form[k]} onChange={e => set(k, e.target.value)} />
      {errs[k] && <span className="mt-0.5 block text-red-600">{t('um.' + errs[k])}</span>}
    </label>
  )
  const th = 'px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500'

  return (
    <div data-rev={rev}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">{t('um.title')}</h1><p className="mt-1 text-sm text-gray-500">{t('um.subtitle')}</p></div>
        {tab === 'users' && <button className={primary} onClick={() => open(null)}>＋ {t('um.add')}</button>}
      </div>
      <div className="mt-5 flex gap-1 border-b border-line">
        {[['users', 'um.tabUsers'], ['perms', 'um.tabPerms']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${tab === k ? 'border-brand-600 text-brand-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>{t(l)}</button>))}
      </div>

      {tab === 'users' && (
        <>
          <p className="mt-3 text-xs text-gray-400">{t('um.note')}</p>
          <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-white">
            <table className="w-full text-sm">
              <thead className="bg-gray-50"><tr><th className={th}>{t('um.name')}</th><th className={th}>{t('um.login')}</th><th className={th}>{t('um.email')}</th><th className={th}>{t('um.role')}</th><th className={th}>{t('um.status')}</th><th className={th + ' text-right'}>{t('um.actions')}</th></tr></thead>
              <tbody>{users.map(u => (
                <tr key={u.id} className="border-t border-line">
                  <td className="px-4 py-2.5"><div className="font-medium">{lang === 'ja' ? u.nameJa : u.name}{u.id === user.id && <span className="ml-2 text-xs text-gray-400">({t('um.you')})</span>}</div><div className="text-xs text-gray-400">{lang === 'ja' ? u.name : u.nameJa}</div></td>
                  <td className="px-4 py-2.5 font-mono text-xs">{u.login}</td>
                  <td className="px-4 py-2.5 text-gray-600">{u.email}</td>
                  <td className="px-4 py-2.5"><span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">{t('roles.' + u.role)}</span>{u.approver && <span className="ml-1 text-xs text-gray-500">· {t('roles.approverFlag')}</span>}</td>
                  <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${u.active ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500'}`}>{u.active ? t('um.active') : t('um.inactive')}</span></td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <button className={ghost + ' !px-3 !py-1 text-xs'} onClick={() => open(u)}>{t('set.edit')}</button>{' '}
                    <button className={ghost + ' !px-3 !py-1 text-xs text-red-600'} disabled={u.id === user.id} title={u.id === user.id ? t('um.noSelfDelete') : ''} onClick={() => setDel(u)}>{t('pd.delete')}</button>
                  </td>
                </tr>))}</tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'perms' && (
        <>
          <p className="mt-3 text-xs text-gray-400">{t('um.permsHint')}</p>
          <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-white">
            <table className="w-full text-sm">
              <thead className="bg-gray-50"><tr><th className={th}>{t('um.capability')}</th>{ROLE_KEYS.map(r => <th key={r} className={th + ' text-center'}>{t('roles.' + r)}</th>)}</tr></thead>
              <tbody>{MATRIX.map(([k, m]) => (
                <tr key={k} className="border-t border-line"><td className="px-4 py-2.5">{t('perm.' + k)}</td>
                  {ROLE_KEYS.map(r => <td key={r} className={`px-4 py-2.5 text-center ${m[r] ? 'font-semibold text-brand-700' : 'text-gray-300'}`}>{m[r] ? (m[r] === Y ? Y : <span className="text-xs font-normal text-gray-600">{Y} {t('perm.' + m[r])}</span>) : N}</td>)}</tr>))}</tbody>
            </table>
          </div>
        </>
      )}

      {form && (
        <Modal onClose={() => setForm(null)} title={t(form.id ? 'um.edit' : 'um.add')}
          footer={<><button className={ghost} onClick={() => setForm(null)}>{t('set.cancel')}</button><button className={primary} onClick={save}>{t('set.save')}</button></>}>
          <div className="grid gap-3 sm:grid-cols-2">
            {F('name', t('um.name'))}{F('nameJa', t('um.nameJa'))}{F('login', t('um.login'))}{F('email', t('um.email'), 'email')}
            <label className="block text-xs font-medium text-gray-500">{t('um.role')}
              <select className={input + ' border-line'} value={form.role} onChange={e => set('role', e.target.value)}>{ROLE_KEYS.map(r => <option key={r} value={r}>{t('roles.' + r)}</option>)}</select></label>
            <div className="space-y-2 pt-5 text-sm">
              <label className={`flex items-center gap-2 ${form.role !== 'scm' ? 'opacity-40' : ''}`}><input type="checkbox" disabled={form.role !== 'scm'} checked={form.role === 'scm' && form.approver} onChange={e => set('approver', e.target.checked)} />{t('um.approver')}</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.active} onChange={e => set('active', e.target.checked)} />{t('um.active')}</label>
            </div>
          </div>
          {form.role !== 'scm' && <p className="mt-2 text-xs text-gray-400">{t('um.approverOnlyScm')}</p>}
        </Modal>
      )}
      {del && (
        <Modal onClose={() => setDel(null)} title={t('pd.delete')}
          footer={<><button className={ghost} onClick={() => setDel(null)}>{t('set.cancel')}</button><button className={btn + ' bg-red-600 text-white hover:bg-red-700'} onClick={() => { deleteUser(del.id, user); setDel(null); toast(t('um.deleted')) }}>{t('pd.delete')}</button></>}>
          <p className="text-sm">{t('um.delMsg', { n: del.name })}</p>
        </Modal>
      )}
    </div>
  )
}
