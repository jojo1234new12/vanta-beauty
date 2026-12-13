import { motion, useReducedMotion } from 'framer-motion'

/**
 * Hero — animated headline and calls to action over the muted video background.
 */
export default function Hero() {
  const reduce = useReducedMotion()

  return (
    <section id="hero" className="relative flex min-h-screen items-center overflow-hidden pt-16 md:pt-20">
      <video
        autoPlay={!reduce}
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
        tabIndex={-1}
        className="absolute inset-0 h-full w-full object-cover"
      >
        <source src="/Water_droplets_sliding_on_leaves_a304a492.mp4" type="video/mp4" />
      </video>
      <div
        className="absolute inset-0 bg-gradient-to-r from-[#F7F8F5]/75 via-[#F7F8F5]/55 to-[#F7F8F5]/30"
        aria-hidden="true"
      />

      <div className="container-wide relative z-10 w-full px-6 md:px-12 lg:px-20">
        <div className="max-w-3xl">
          <motion.p
            className="uppercase tracking-widest text-sm text-coral font-body"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            THE BEAUTY EDIT / NEW ARRIVALS
          </motion.p>
          <motion.h1
            className="mt-4 mb-6 font-display font-extrabold text-5xl md:text-6xl lg:text-7xl leading-tight tracking-tight"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="gradient-text">YOUR GLOW,</span><br />
            <span className="text-paper">YOUR WAY</span>
          </motion.h1>
          <motion.p
            className="text-paper text-base md:text-lg leading-relaxed max-w-xl"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          >
            Discover skincare and makeup essentials chosen for your everyday routine.
            From a fresh, dewy glow to the perfect finishing touch, find beauty
            favourites that help you feel your best.
          </motion.p>
          <motion.div
            className="flex gap-3 flex-wrap mt-8"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          >
            <a
              href="#products"
              className="inline-flex items-center px-6 py-3 bg-lime text-ink rounded-full font-semibold hover:brightness-110 hover:glow-lime transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/50"
            >
              Shop Beauty
            </a>
            <a
              href="#lookbook"
              className="inline-flex items-center px-6 py-3 bg-lime text-ink rounded-full font-semibold hover:brightness-110 hover:glow-lime transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/50"
            >
              Explore Lookbook
            </a>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
