// Generated placeholder image (no external image files). kind picks the silhouette.
const SHAPES = {
  garment: 'M20 12l-8 4-6-4-6 8 6 4v18h28V24l6-4-6-8-6 4z',
  pants: 'M12 8h24l2 36H27l-3-20-3 20H10z',
  vest: 'M14 8l10 6 10-6 6 10-4 4v22H12V22l-4-4z',
  part: 'M8 20h32v8H8zM14 14h6v20h-6zM28 14h6v20h-6z',
}
export default function ProductThumb({ kind = 'garment', tint = '#9ca3af', size = 48, className = '' }) {
  return (
    <div className={`flex items-center justify-center rounded-lg bg-gray-100 ${className}`} style={{ width: size, height: size }}>
      <svg width={size * 0.7} height={size * 0.7} viewBox="0 0 48 48" aria-hidden>
        <path d={SHAPES[kind] || SHAPES.garment} fill={tint} stroke="rgba(0,0,0,.15)" strokeWidth="1" />
      </svg>
    </div>
  )
}
