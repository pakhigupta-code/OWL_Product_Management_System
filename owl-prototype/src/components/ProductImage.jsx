// Real product photo when available, otherwise the neutral placeholder. Used by list, cards and popups.
import { imgUrl, mediaUrl } from '../data/products'
import { useApp } from '../context/AppContext'

export const imageSrc = im => (im?.src ? im.src : im?.media ? mediaUrl(im.file) : im ? imgUrl(im.file) : null)

export default function ProductImage({ product, image, className = '', rounded = 'rounded-lg' }) {
  const { t } = useApp()
  const im = image || product?.images?.find(i => i.main) || product?.images?.[0]
  const src = imageSrc(im)
  return src
    ? <img src={src} alt="" loading="lazy" className={`bg-gray-100 object-cover ${rounded} ${className}`} />
    : <div className={`flex items-center justify-center bg-gray-100 text-[10px] text-gray-400 ${rounded} ${className}`}>{t('common.noImage')}</div>
}
