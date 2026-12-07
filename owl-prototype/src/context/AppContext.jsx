// Holds the logged-in demo user and the UI language. Both persist in localStorage.
import { createContext, useContext, useState, useCallback, useEffect } from 'react'
import en from '../i18n/en'
import ja from '../i18n/ja'
import { load, save } from '../services/storage'
import { getUser, onUsersChange } from '../services/userService'
import { addLog } from '../services/logService'
import { onProductsChange } from '../services/productService'
import { onMediaChange } from '../services/mediaService'

const dicts = { en, ja }
const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

export function AppProvider({ children }) {
  const [userId, setUserId] = useState(() => {
    // Opening the URL (new tab / new browser session) always starts at the login page.
    // A refresh in the same tab keeps you signed in.
    if (!sessionStorage.getItem('owl.tab')) { sessionStorage.setItem('owl.tab', '1'); localStorage.removeItem('owl.session') }
    return load('session', null)
  })
  const [lang, setLangState] = useState(() => load('lang', 'en'))

  // rev changes after any product write so lists/popups reload; toasts are short confirmations.
  const [rev, setRev] = useState(0)
  useEffect(() => { const a = onProductsChange(() => setRev(r => r + 1)), b = onMediaChange(() => setRev(r => r + 1)), c = onUsersChange(() => setRev(r => r + 1)); return () => { a(); b(); c() } }, [])
  const [toasts, setToasts] = useState([])
  const toast = (msg, kind = 'ok') => {
    const id = Math.random()
    setToasts(x => [...x, { id, msg, kind }]); setTimeout(() => setToasts(x => x.filter(i => i.id !== id)), 3200)
  }

  const login = id => { save('session', id); setUserId(id); const u = getUser(id); addLog('access', `Login success (${u?.name || id})`, id) }
  const logout = () => { addLog('access', 'Logout', userId); localStorage.removeItem('owl.session'); setUserId(null) }
  const current = userId ? getUser(userId) : null     // deleted or deactivated users are signed out
  const setLang = l => { save('lang', l); setLangState(l) }

  // t('list.title') -> string for the current language (falls back to the key)
  const t = useCallback((path, vars) => {
    const look = d => path.split('.').reduce((o, k) => o?.[k], d)
    let s = look(dicts[lang]) ?? look(dicts.en) ?? path   // falls back to English, then the key
    if (vars) for (const k in vars) s = s.split('{' + k + '}').join(vars[k])
    return s
  }, [lang])
  // pick(product, 'name') -> nameEn or nameJa depending on the language toggle (Option C bilingual data)
  const pick = (obj, field) => (lang === 'ja' ? obj[field + 'Ja'] : obj[field + 'En']) || obj[field + 'Ja'] || obj[field + 'En'] || ''

  return (
    <Ctx.Provider value={{ user: current && current.active ? current : null, login, logout, lang, setLang, t, pick, rev, toast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[60] space-y-2">
        {toasts.map(x => <div key={x.id} className={`rounded-lg px-4 py-2.5 text-sm font-medium text-white shadow-lg ${x.kind === 'err' ? 'bg-red-600' : 'bg-gray-900'}`}>{x.msg}</div>)}
      </div>
    </Ctx.Provider>
  )
}
