import { useRef } from 'react'
import { useMotionValue, useSpring, useTransform, useReducedMotion } from 'framer-motion'

/**
 * useTilt — returns a ref and spring-driven rotation values for 3D tilt on mouse move.
 * Respects prefers-reduced-motion.
 *
 * @param {Object} options
 * @param {number} options.max - max rotation in degrees (default 14)
 * @param {number} options.scale - hover scale factor (default 1.03)
 */
export function useTilt({ max = 14, scale = 1.03 } = {}) {
  const ref = useRef(null)
  const reduce = useReducedMotion()

  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)

  const sx = useSpring(mx, { stiffness: 140, damping: 18 })
  const sy = useSpring(my, { stiffness: 140, damping: 18 })

  const rotateX = useTransform(sy, [0, 1], [max, -max])
  const rotateY = useTransform(sx, [0, 1], [-max, max])
  const scaleVal = useTransform(sx, [0, 1], [scale, scale]) // just pass scale via whileHover

  function onMouseMove(e) {
    if (reduce) return
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width)
    my.set((e.clientY - r.top) / r.height)
  }

  function onMouseLeave() {
    mx.set(0.5)
    my.set(0.5)
  }

  return {
    ref,
    rotateX,
    rotateY,
    scaleVal,
    onMouseMove,
    onMouseLeave,
    reduce,
  }
}