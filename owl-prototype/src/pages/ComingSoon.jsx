import { useApp } from '../context/AppContext'
export default function ComingSoon({ titleKey }) {
  const { t } = useApp()
  return (
    <div>
      <h1 className="text-2xl font-bold">{t(titleKey)}</h1>
      <div className="mt-6 rounded-xl border border-dashed border-gray-300 bg-white p-12 text-center">
        <div className="text-lg font-semibold">{t('soon.title')}</div>
        <p className="mt-1 text-sm text-gray-500">{t('soon.body')}</p>
      </div>
    </div>
  )
}
