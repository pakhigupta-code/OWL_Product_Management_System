// Small shared helpers: formatting and input validation (NFR-UR-004).
export const yen = n => '¥' + Number(n || 0).toLocaleString('en-US')
export const fmtDate = d => String(d || '').slice(0, 10).replace(/-/g, '/')          // yyyy/mm/dd (FR-PM-003)
export const fmtDateTime = d => { const x = new Date(d); const p = n => String(n).padStart(2, '0'); return `${x.getFullYear()}/${p(x.getMonth() + 1)}/${p(x.getDate())} ${p(x.getHours())}:${p(x.getMinutes())}` }

/** JAN (EAN-8 / EAN-13) check-digit validation. Empty is allowed (JAN is optional). */
export function janValid(j) {
  if (!j) return true
  if (!/^\d{8}$|^\d{13}$/.test(j)) return false
  const d = j.split('').map(Number), chk = d.pop()
  const sum = d.reverse().reduce((a, n, i) => a + n * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (sum % 10)) % 10 === chk
}

// Seeded notes are stored as "English / 日本語"; show only the active language.
export function localComment(c, lang) {
  if (!c) return c
  const i = c.indexOf(' / ')
  if (i < 0 || !/[\u3040-\u30ff\u4e00-\u9fff]/.test(c.slice(i + 3)) || /[\u3040-\u30ff\u4e00-\u9fff]/.test(c.slice(0, i))) return c
  return lang === 'ja' ? c.slice(i + 3) : c.slice(0, i)
}
