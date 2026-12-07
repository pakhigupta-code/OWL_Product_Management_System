// User accounts (FR-UM-002). Seeded from data/users.js, then editable by the Admin in User Management.
// Login is "pick a demo user" (no passwords in the prototype); inactive users cannot log in.
import { USERS } from '../data/users'
import { load, save, seed } from './storage'
import { addLog } from './logService'

const KEY = 'users'
seed(KEY, USERS.map(u => { const login = u.name.split(' ')[0].toLowerCase(); return { ...u, login, email: `${login}@example.jp`, active: true } }))

const listeners = new Set()
export const onUsersChange = fn => { listeners.add(fn); return () => listeners.delete(fn) }
const write = list => { save(KEY, list); listeners.forEach(f => f()) }

export const getUsers = () => load(KEY, [])
export const getUser = id => getUsers().find(u => u.id === id)

/** Validate and save (create when u.id is empty). Returns an errors object ({} when saved). Error values are i18n keys under `um.`. */
export function saveUser(u, actor) {
  const all = getUsers(), E = {}
  ;['name', 'nameJa', 'login', 'email'].forEach(k => { if (!String(u[k] || '').trim()) E[k] = 'required' })
  if (u.login && !/^[a-z0-9._-]{3,}$/.test(u.login.trim())) E.login = 'badLogin'
  else if (u.login && all.some(x => x.login === u.login.trim() && x.id !== u.id)) E.login = 'dupLogin'
  if (u.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(u.email.trim())) E.email = 'badEmail'
  if (Object.keys(E).length) return E
  const data = { name: u.name.trim(), nameJa: u.nameJa.trim(), login: u.login.trim(), email: u.email.trim(), role: u.role, approver: u.role === 'scm' && !!u.approver, active: !!u.active, dept: u.role.toUpperCase() }
  if (u.id) write(all.map(x => (x.id === u.id ? { ...x, ...data } : x)))
  else write([...all, { id: 'u' + Date.now().toString(36), ...data }])
  addLog('operation', `User ${u.id ? 'updated' : 'created'}: ${data.login} (${data.role}${data.approver ? ', approver' : ''})`, actor.id)
  return {}
}
export function deleteUser(id, actor) {
  const u = getUser(id); if (!u || id === actor.id) return
  write(getUsers().filter(x => x.id !== id))
  addLog('operation', `User deleted: ${u.login}`, actor.id)
}

// Sign-in (prototype): one shared demo password. Accepts the login ID or the email. Returns { user } or { error } (error is an i18n key under `lg.`).
export const DEMO_PASSWORD = 'owl1234'
export function authenticate(idOrEmail, password) {
  const key = String(idOrEmail || '').trim().toLowerCase()
  const u = getUsers().find(x => x.login.toLowerCase() === key || x.email.toLowerCase() === key)
  if (!u || (u.password || DEMO_PASSWORD) !== password) { addLog('access', `Login failed (user "${key}")`, u ? u.id : 'unknown'); return { error: 'invalid' } }
  if (!u.active) { addLog('access', `Login blocked, inactive account (${u.login})`, u.id); return { error: 'inactive' } }
  return { user: u }
}
export function requestPasswordReset(idOrEmail) {   // demo: nothing is sent, the attempt is only logged
  const key = String(idOrEmail || '').trim().toLowerCase()
  const u = getUsers().find(x => x.login.toLowerCase() === key || x.email.toLowerCase() === key)
  addLog('access', `Password reset requested (${key})`, u ? u.id : 'unknown')
}
