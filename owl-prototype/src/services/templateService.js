// Export templates = a name + an ordered list of columns (FR-PG-003/004). EC and Admin manage them; everyone can use them.
import { load, save, seed } from './storage'
import { addLog } from './logService'

const KEY = 'templates'
// Seed templates from the vanilla prototype (owners: EC user u4, admin u1)
seed(KEY, [
  { id: 't1', name: 'EC listing (Oasys) / EC掲載用（Oasys）', owner: 'u4', columns: ['code', 'name', 'maker', 'jan', 'price', 'priceTax', 'spec', 'ecDescription', 'mainImage'] },
  { id: 't2', name: 'Sales proposal / 営業提案用', owner: 'u4', columns: ['name', 'code', 'maker', 'price', 'priceTax', 'colors', 'size'] },
  { id: 't3', name: 'P3 link (CSV) / P3連携（CSV）', owner: 'u1', columns: ['supplier', 'maker', 'code', 'name', 'jan', 'price', 'spec', 'updatedAt', 'updatedBy'] },
])

export const getTemplates = () => load(KEY, [])

/** Returns an error key ('required' | 'dup' | 'noCols') or null after saving. */
export function saveTemplate(tpl, user) {
  const name = tpl.name.trim(), all = getTemplates()
  if (!name) return 'required'
  if (all.some(x => x.name === name && x.id !== tpl.id)) return 'dup'
  if (!tpl.columns.length) return 'noCols'
  if (tpl.id) save(KEY, all.map(x => (x.id === tpl.id ? { ...x, name, columns: tpl.columns } : x)))
  else save(KEY, [...all, { id: 't_' + Math.random().toString(36).slice(2, 8), name, owner: user.id, columns: tpl.columns }])
  addLog('operation', `Template saved: ${name}`, user.id)
  return null
}
export function deleteTemplate(id, user) {
  const t = getTemplates().find(x => x.id === id)
  save(KEY, getTemplates().filter(x => x.id !== id))
  if (t) addLog('operation', `Template deleted: ${t.name}`, user.id)
}
