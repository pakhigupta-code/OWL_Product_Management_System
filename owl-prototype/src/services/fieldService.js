// Field names used to match imported columns to system fields (NFR-OR-003). Admin edits labels and synonyms.
// Core fields are the ones the product model understands; a custom field's values are appended to the specification info on import.
import SAMPLES from '../data/importSamples.json'
import { load, save, seed } from './storage'
import { addLog } from './logService'

export const CORE_FIELDS = ['supplier', 'maker', 'code', 'jan', 'name', 'price', 'spec', 'color', 'size']
seed('fields', SAMPLES.fields)
// Common English column names are always recognised, on top of the synonyms Admin keeps in Settings.
const EN_SYN = {
  supplier: ['supplier name', 'vendor', 'vendor name'],
  maker: ['manufacturer name', 'brand', 'brand name'],
  code: ['part no', 'part number', 'item no', 'item code', 'item number', 'sku', 'product code'],
  jan: ['jan code', 'barcode', 'ean', 'jan/ean'],
  name: ['short name', 'item name', 'product name', 'product', 'description'],
  price: ['new list price', 'new price', 'cost price', 'unit price', 'list price', 'retail price', 'msrp', 'price (jpy)'],
  spec: ['specification', 'specifications', 'details', 'material'],
  color: ['colour', 'color name'],
  size: ['size', 'sizes'],
}
export const getFieldDefs = () => load('fields', SAMPLES.fields).map(f => ({ ...f, syn: [...new Set([...(f.syn || []), ...(EN_SYN[f.key] || [])])] }))

/** Returns an error key (under `um.`) or null. */
export function saveField(f, isNew, user) {
  const all = getFieldDefs()
  if (isNew && !/^[a-z][a-zA-Z0-9_]*$/.test(f.key)) return 'badKey'
  if (isNew && all.some(x => x.key === f.key)) return 'dupKey'
  const syn = String(f.syn).split(/[,、\n]/).map(s => s.trim()).filter(Boolean)
  const data = { key: f.key, ja: f.ja || f.key, en: f.en || f.key, required: !!f.required, syn }
  save('fields', isNew ? [...all, data] : all.map(x => (x.key === f.key ? { ...x, ...data } : x)))
  addLog('operation', `Field definition saved: ${f.key}`, user.id)
  return null
}
