// "How OWL works": a product screenshot pins while you scroll; its status text changes step by step
// (GSAP ScrollTrigger, scrubbed timeline, so it plays backwards smoothly when you scroll up).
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
        gsap.set(q('.ss-label'), { autoAlpha: 0, y: 14 }); gsap.set(q('.ss-label')[0], { autoAlpha: 1, y: 0 })
        gsap.set(q('.ss-note'), { autoAlpha: 0, y: 10 }); gsap.set(q('.ss-note')[0], { autoAlpha: 1, y: 0 })
        gsap.set(q('.ss-step'), { opacity: 0.35 }); gsap.set(q('.ss-step')[0], { opacity: 1 })
        gsap.set(q('.ss-badge'), { backgroundColor: TONE[0] })
        gsap.set(q('.ss-bar'), { scaleX: 0.25 })
        const tl = gsap.timeline({
          defaults: { ease: 'power2.inOut' },
          scrollTrigger: { trigger: root.current, start: 'top top', end: '+=300%', pin: true, scrub: 0.6, anticipatePin: 1 },
        })
        tl.fromTo(q('.ss-shot'), { scale: 0.92, y: 30 }, { scale: 1, y: 0, duration: 0.5 }, 0)   // screenshot settles in as the pin starts
        STEPS.forEach((_, i) => {
          if (!i) return
          const at = i * 1.2
          tl.to(q('.ss-label')[i - 1], { autoAlpha: 0, y: -14, duration: 0.35 }, at)
            .to(q('.ss-label')[i], { autoAlpha: 1, y: 0, duration: 0.35 }, at + 0.15)
            .to(q('.ss-note')[i - 1], { autoAlpha: 0, y: -10, duration: 0.35 }, at)
            .to(q('.ss-note')[i], { autoAlpha: 1, y: 0, duration: 0.35 }, at + 0.15)
            .to(q('.ss-step')[i - 1], { opacity: 0.35, duration: 0.35 }, at)
            .to(q('.ss-step')[i], { opacity: 1, duration: 0.35 }, at)
            .to(q('.ss-badge'), { backgroundColor: TONE[i], duration: 0.5 }, at)
            .to(q('.ss-bar'), { scaleX: (i + 1) / STEPS.length, duration: 0.5 }, at)
            .to(q('.ss-shot'), { rotateY: i % 2 ? -4 : 4, rotateX: 2, duration: 0.5 }, at)
        })
        tl.to({}, { duration: 0.6 })   // short hold on the last step before the page continues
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
              <li key={s} className="ss-step flex items-start gap-3">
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
