// System settings and failure alerts for the Admin back office (NFR-OR-001..004, C-TC-002).
// Upload limits are read by Product Import, the retention days by the log service.
import { load, save, seed } from './storage'
import { addLog } from './logService'

export const DEFAULTS = {
  llm: 'gemini', llmTemperature: 0.1, confHigh: 0.85, confMedium: 0.6,
  maxUploadMB: 100, maxPages: 100, backupTime: '01:00', logRetentionDays: 30,
  ipRestrict: false, ipAllow: '203.0.113.0/24', ga4: true, ga4Id: 'G-XXXXXXXXXX', sessionTimeout: 30,
  alertEmail: true, alertTo: 'owl-admin@example.jp',
}
seed('settings', DEFAULTS)
export const getSettings = () => ({ ...DEFAULTS, ...load('settings', {}) })
export const getLimits = () => { const s = getSettings(); return { mb: s.maxUploadMB, pages: s.maxPages } }
export function saveSettings(patch, user, logMsg) {
  save('settings', { ...getSettings(), ...patch })
  addLog('operation', logMsg, user.id)
}

export const getAlerts = () => load('alerts', [])
export function sendTestAlert(msg, user) {
  const s = getSettings(), a = { at: new Date().toISOString(), msg, to: s.alertTo }
  save('alerts', [a, ...getAlerts()].slice(0, 50))
  addLog('error', 'ALERT (test): ' + msg, user.id)
  return a
}
