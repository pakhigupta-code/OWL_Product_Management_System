// Access / error / operation logs, kept for the number of days set in Settings (default one month, NFR-OR-001).
import { load, save, seed } from './storage'
const KEY = 'logs'

// A few older entries so the Admin log screen is not empty on first run.
const d = (days, type, user, msg) => ({ at: new Date(Date.now() - days * 864e5 - Math.random() * 36e5).toISOString(), type, user, msg })
seed(KEY, [
  d(9, 'access', 'u2', 'Login success (hanako) from 10.0.12.34'), d(9, 'operation', 'u2', 'PDF import: SOWA_FADEOUT（2025-26秋・冬）.pdf — 48 items extracted (pages 1–2)'),
  d(8, 'operation', 'u3', 'Approved 36 products'), d(8, 'error', 'u2', 'Import read error: scan_0412.pdf — encrypted PDF could not be opened'),
  d(6, 'access', 'u4', 'Login success (yui) from 10.0.12.51'), d(6, 'operation', 'u4', 'Template saved: EC listing (Oasys)'),
  d(5, 'access', 'u5', 'Login success (ren) from 10.0.14.8'), d(5, 'operation', 'u5', 'Export CSV: 12 products (template Sales proposal)'),
  d(3, 'access', 'u1', 'Login success (taro) from 10.0.10.2'), d(3, 'operation', 'u1', 'AI model switched: ChatGPT → Gemini'),
  d(2, 'error', 'system', 'LLM API timeout (retry 1/3 succeeded)'), d(1, 'access', 'unknown', 'Login failed (user "admin") from 198.51.100.7'),
].sort((a, b) => b.at.localeCompare(a.at)))

export const getLogs = () => load(KEY, [])
export function addLog(type, msg, userId = 'system') {
  const days = load('settings', {}).logRetentionDays || 30
  const cutoff = Date.now() - days * 864e5
  save(KEY, [{ at: new Date().toISOString(), type, user: userId, msg }, ...load(KEY, [])].filter(l => new Date(l.at) >= cutoff).slice(0, 800))
}
