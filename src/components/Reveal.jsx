import { useRef } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'

/**
 * Reveal — scroll-reveal wrapper.
 * Animates opacity + translateY into view once. Respects prefers-reduced-motion.
 */
export default function Reveal({
  children,
  className = '',
  y = 30,
  delay = 0,
  once = true,
  amount = 0.22,
}) {
  const reduce = useReducedMotion()
  const ref = useRef(null)
  const isInView = useInView(ref, { once, amount, margin: '-50px 0' })

  return (
    <motion.div
      ref={ref}
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      animate={
        reduce ? { opacity: 1, y: 0 } : isInView ? { opacity: 1, y: 0 } : { opacity: 0, y }
      }
      transition={{
        duration: 0.8,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {children}
    </motion.div>
  )
}