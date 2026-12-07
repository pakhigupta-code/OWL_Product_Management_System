// "How OWL works": the product screenshot's status text moves through the four steps on its own
// (GSAP auto-playing loop; starts when the section is visible, pauses when not; click a step to jump).
import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useApp } from '../context/AppContext'

gsap.registerPlugin(ScrollTrigger)
const STEPS = ['extract', 'review', 'pending', 'approved']
const TONE = ['#6b7280', '#2955ff', '#b7791f', '#12a150']   // mu2, acc, warn, ok (badge colour per step)
const img = import.meta.env.BASE_URL + 'assets/img/0044-06_01.jpg'

export default function ScrollShowcase() {
  const { t } = useApp()
  const root = useRef(null)

  useLayoutEffect(() => {
    const q = gsap.utils.selector(root)
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const L = q('.ss-label'), N = q('.ss-note'), S = q('.ss-step'), n = STEPS.length, HOLD = 0.8
        gsap.set(L, { autoAlpha: 0, y: 14 }); gsap.set(L[0], { autoAlpha: 1, y: 0 })
        gsap.set(N, { autoAlpha: 0, y: 10 }); gsap.set(N[0], { autoAlpha: 1, y: 0 })
        gsap.set(S, { opacity: 0.35 }); gsap.set(S[0], { opacity: 1 })
        gsap.set(q('.ss-badge'), { backgroundColor: TONE[0] })
        gsap.set(q('.ss-bar'), { scaleX: 1 / n })
        gsap.from(q('.ss-shot'), { scale: 0.92, y: 30, opacity: 0, duration: 0.8, ease: 'power3.out' })   // screenshot settles in
        // Auto-playing loop: every HOLD (0.8) seconds it moves to the next step (and back to step 1 at the end).
        const tl = gsap.timeline({ paused: true, repeat: -1, defaults: { ease: 'power2.inOut' } })
        const move = (from, to, at) => {
          tl.to(L[from], { autoAlpha: 0, y: -14, duration: 0.15 }, at)
            .to(L[to], { autoAlpha: 1, y: 0, duration: 0.15 }, at + 0.05)
            .to(N[from], { autoAlpha: 0, y: -10, duration: 0.15 }, at)
            .to(N[to], { autoAlpha: 1, y: 0, duration: 0.15 }, at + 0.05)
            .to(S[from], { opacity: 0.35, duration: 0.15 }, at)
            .to(S[to], { opacity: 1, duration: 0.15 }, at)
            .to(q('.ss-badge'), { backgroundColor: TONE[to], duration: 0.22 }, at)
            .to(q('.ss-bar'), { scaleX: (to + 1) / n, duration: 0.22 }, at)
            .to(q('.ss-shot'), { rotateY: to % 2 ? -4 : to ? 4 : 0, rotateX: to ? 2 : 0, duration: 0.22 }, at)
          tl.addLabel('s' + to, at + 0.27)
        }
        tl.addLabel('s0', 0)
        for (let i = 1; i < n; i++) move(i - 1, i, i * HOLD)
        move(n - 1, 0, n * HOLD)
        tl.to({}, { duration: HOLD - 0.27 })
        // plays only while the section is on screen
        ScrollTrigger.create({ trigger: root.current, start: 'top 65%', end: 'bottom 25%', onToggle: self => (self.isActive ? tl.play() : tl.pause()) })
        // click a step to jump to it (autoplay then continues from there)
        S.forEach((el, i) => { el.onclick = () => tl.seek('s' + i).play() })
      })
      mm.add('(prefers-reduced-motion: reduce)', () => {
        gsap.set(q('.ss-label'), { autoAlpha: 0 }); gsap.set(q('.ss-label')[0], { autoAlpha: 1 })
        gsap.set(q('.ss-note'), { autoAlpha: 0 }); gsap.set(q('.ss-note')[0], { autoAlpha: 1 })
      })
    }, root)
    return () => ctx.revert()   // removes the pin and triggers when leaving the page (login → app)
  }, [])

  return (
    <section ref={root} id="how-it-works" className="relative overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 text-white">
      <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-6 py-16 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-300">{t('how.kicker')}</p>
          <h2 className="mt-2 text-3xl font-bold leading-tight sm:text-4xl">{t('how.title')}</h2>
          <ol className="mt-8 space-y-4">
            {STEPS.map((s, i) => (
              <li key={s} className="ss-step flex cursor-pointer items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 text-sm font-semibold">{i + 1}</span>
                <div><div className="font-semibold">{t('how.' + s)}</div><div className="text-sm text-brand-100/70">{t('how.' + s + 'D')}</div></div>
              </li>
            ))}
          </ol>
        </div>

        {/* The pinned "screenshot": a mock of the product popup */}
        <div className="[perspective:1200px]">
          <div className="ss-shot overflow-hidden rounded-2xl bg-white text-ink shadow-2xl ring-1 ring-white/20">
            <div className="flex items-center gap-1.5 border-b border-line bg-gray-50 px-4 py-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-300" /><span className="h-2.5 w-2.5 rounded-full bg-amber-300" /><span className="h-2.5 w-2.5 rounded-full bg-green-300" />
              <span className="ml-3 text-xs text-gray-400">OWL · {t('how.window')}</span>
            </div>
            <div className="grid gap-5 p-5 sm:grid-cols-[180px_1fr]">
              <img src={img} alt="" className="aspect-square w-full rounded-xl bg-gray-100 object-cover" />
              <div>
                <div className="text-xs text-gray-400">0044-06 · JAN 4901234567894</div>
                <div className="mt-0.5 text-lg font-semibold">{t('how.product')}</div>
                <div className="mt-1 text-sm text-gray-500">¥12,800 · SOWA</div>
                <span className="ss-badge relative mt-3 inline-block h-8 min-w-[210px] rounded-full px-4 text-sm font-medium text-white">
                  {STEPS.map(s => <span key={s} className="ss-label absolute inset-0 flex items-center justify-center whitespace-nowrap">{t('how.status.' + s)}</span>)}
                </span>
                <div className="relative mt-3 h-10 text-sm text-gray-600">
                  {STEPS.map(s => <p key={s} className="ss-note absolute inset-0">{t('how.note.' + s)}</p>)}
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-100"><div className="ss-bar h-full origin-left rounded-full bg-brand-600" /></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
