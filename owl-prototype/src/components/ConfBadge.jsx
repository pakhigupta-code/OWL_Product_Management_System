// Confidence level of an AI-extracted value: high / medium / low (FR-FP-003).
import { useApp } from '../context/AppContext'
const STYLE = { high: 'bg-green-50 text-green-700 ring-green-600/20', medium: 'bg-amber-50 text-amber-700 ring-amber-600/20', low: 'bg-red-50 text-red-700 ring-red-600/20' }
export default function ConfBadge({ level }) {
  const { t } = useApp()
  if (!level) return null
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${STYLE[level]}`}>{t('conf.' + level)}</span>
}
