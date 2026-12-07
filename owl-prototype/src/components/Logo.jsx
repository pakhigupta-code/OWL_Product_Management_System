// Xccelera X mark (white, public/assets/img/logo-mark.png) inside the OWL blue tile + OWL wordmark.
export default function Logo({ size = 28 }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex shrink-0 items-center justify-center bg-brand-600" style={{ width: size, height: size, borderRadius: size / 4 }}>
        <img src={import.meta.env.BASE_URL + 'assets/img/logo-mark.png'} alt="" aria-hidden style={{ width: size * 0.78, height: size * 0.78 }} className="object-contain" />
      </span>
      <span className="text-lg font-bold tracking-tight">OWL</span>
    </div>
  )
}
