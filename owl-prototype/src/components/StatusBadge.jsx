import { useApp } from '../context/AppContext'
const STYLES = {
  approved: 'bg-green-50 text-green-700 ring-green-600/20',
  pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  rejected: 'bg-red-50 text-red-700 ring-red-600/20',
  draft: 'bg-gray-100 text-gray-600 ring-gray-500/20',
}
export default function StatusBadge({ status }) {
  const { t } = useApp()
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLES[status]}`}>{t('status.' + status)}</span>
}
