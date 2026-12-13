import { useRef } from 'react'
import { motion, useScroll, useTransform, useReducedMotion } from 'framer-motion'
import { FashionImage } from './FashionImage'

/**
 * Lookbook — split-screen capsule banner with parallax depth + scroll-reveal motion.
 */

export default function Lookbook() {
  const reduce = useReducedMotion()
  const ref = useRef(null)
  const { scrollY } = useScroll({ ref, offset: ['start end', 'end start'] })

  // Parallax image drifts as the section scrolls into view
  const imgLeft = useTransform(scrollY, [0, 1000], [0, -reduce ? 0 : 40])

  return (
    <section id="lookbook" ref={ref} className="new-drops-background py-20 md:py-32 lg:py-40 relative overflow-hidden" style={{ animationTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)' }}>
      {/* Ambient glow behind */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[20%] -left-[10%] w-[700px] h-[700px] rounded-full bg-gradient-to-tr from-[#E5EEE7] to-transparent opacity-80 blur-[120px]" />
        <div className="absolute -bottom-[20%] -right-[10%] w-[700px] h-[700px] rounded-full bg-gradient-to-bl from-[#F3E8E2] to-transparent opacity-80 blur-[120px]" />
      </div>

      <div className="container-wide px-6 md:px-12 relative z-10">
        <motion.div
          className="grid md:grid-cols-12 gap-12 items-center"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Left text column */}
          <div className="md:col-span-5 xl:col-span-5 pt-8 md:pt-0 space-y-5">
            <p className="uppercase tracking-[0.3em] text-xs font-body text-coral">THE BEAUTY EDIT</p>
            <h2 className="font-display font-extrabold text-4xl md:text-5xl lg:text-6xl leading-[1.05] tracking-tight">
              EVERYDAY<br />
              <span className="gradient-text">GLOW & CARE</span>
            </h2>
            <p className="text-smoke text-base md:text-lg leading-relaxed">
              Discover skincare and beauty essentials made for your daily ritual.
              From a fresh, dewy glow to eye-catching finishing touches, find
              feel-good favourites that help you look and feel your best.
            </p>
            <a href="#products" className="inline-flex items-center gap-2 px-7 py-3 bg-lime text-ink rounded-full font-bold text-sm tracking-widest hover:glow-lime transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/50">
              Explore Beauty
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            </a>
          </div>

          {/* Right image column */}
          <div className="md:col-span-7 xl:col-span-7 relative group">
            <div
              className="relative aspect-[1] md:aspect-[1.05] rounded-2xl overflow-hidden border border-[#E5EAE5] bg-panel shadow-2xl shadow-[#244C3B]/10"
              style={{ transform: reduce ? undefined : `translate(${imgLeft.get()},${imgLeft.get()})` }}
            >
              <div className="absolute inset-0 w-full h-full relative">
                <FashionImage
                  src="/lookbook-lashes.png"
                  alt="Close-up of styled lashes"
                  className="absolute inset-0 w-full h-full"
                  imgClassName="object-cover object-center transition-transform duration-1000 group-hover:scale-105"
                />
                <div className="absolute top-4 left-4 z-10 w-[70px] h-[70px] bg-white/85 backdrop-blur-sm rounded-full flex items-center justify-center border border-white/80">
                  <span className="text-[10px] font-display font-bold tracking-widest text-paper">01</span>
                </div>
              </div>
            </div>

            {/* Floating price pill */}
            <div className="absolute bottom-[8%] right-[6%] z-20 inline-flex items-center gap-2 px-4 py-2 bg-lime text-ink rounded-full text-xs font-display font-bold shadow-lg shadow-[#244C3B]/25 animate-float">
              <span>DAILY GLOW</span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}