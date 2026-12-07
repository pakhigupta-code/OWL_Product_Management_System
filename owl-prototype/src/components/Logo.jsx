// OWL wordmark with a simple owl-eyes glyph (own mark, not copied from any vendor).
export default function Logo({ size = 28 }) {
  return (
    <div className="flex items-center gap-2">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill="#2955ff" />
        <circle cx="11" cy="14" r="5" fill="#fff" /><circle cx="21" cy="14" r="5" fill="#fff" />
        <circle cx="11" cy="14" r="2.2" fill="#002ad7" /><circle cx="21" cy="14" r="2.2" fill="#002ad7" />
        <path d="M14.5 19.5 16 22l1.5-2.5z" fill="#facc15" />
      </svg>
      <span className="text-lg font-bold tracking-tight">OWL</span>
    </div>
  )
}
