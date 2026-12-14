import { useState } from 'react'
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from 'framer-motion'
import { useCart } from '../context/CartContext'
import { getProductPrice } from '../data/products'
import { FashionImage } from './FashionImage'

/**
 * ProductCard — 3D tilt on hover, cosmetic options, and add-to-bag.
 * Respects prefers-reduced-motion.
 */

export default function ProductCard({ product }) {
  const { addItem } = useCart()
  const reduce = useReducedMotion()
  const [option, setOption] = useState(product.options[0])
  const [added, setAdded] = useState(false)
  const selectedPrice = getProductPrice(product, option)

  // Tilt motion values
  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)
  const sx = useSpring(mx, { stiffness: 140, damping: 18 })
  const sy = useSpring(my, { stiffness: 140, damping: 18 })
  const rotateX = useTransform(sy, [0, 1], [8, -8])
  const rotateY = useTransform(sx, [0, 1], [-8, 8])

  function onMouseMove(e) {
    if (reduce) return
    const r = e.currentTarget.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width)
    my.set((e.clientY - r.top) / r.height)
  }
  function onMouseLeave() {
    mx.set(0.5)
    my.set(0.5)
  }

  const handleAdd = () => {
    addItem(product, option)
    setAdded(true)
    setTimeout(() => setAdded(false), 1200)
  }

  return (
    <motion.div
      className={`group rounded-2xl bg-[#FBF7F1] border border-[#E5EAE5] shadow-sm overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-[#244C3B]/10 ${product.accent === 'lime' ? 'hover:border-lime/40' : 'hover:border-coral/40'} will-change-transform`}
      style={{
        transform: reduce
          ? undefined
          : `perspective(1000px) rotateX(${rotateX.get()}deg) rotateY(${rotateY.get()}deg)`,
      }}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Image area */}
      <div className="relative aspect-[3/4] overflow-hidden bg-[#EEF1EC]">
        <FashionImage
          src={product.image}
          alt={product.name}
          className="absolute inset-0 w-full h-full"
          imgClassName="object-cover transition-transform duration-700 group-hover:scale-105"
        />

        {/* Tag chip */}
        {product.tag && (
          <div className="absolute top-3 left-3 z-10 px-2 py-0.5 text-[10px] font-display font-bold uppercase tracking-widest rounded bg-black text-white border border-black backdrop-blur-sm">
            {product.tag}
          </div>
        )}

        {/* Quick add button (appears on hover) */}
        <motion.button
          className="absolute bottom-4 left-1/2 -translate-x-1/2 px-5 py-2 text-[11px] font-display font-bold uppercase tracking-widest bg-lime text-ink rounded-full opacity-0 scale-90 group-hover:opacity-100 group-hover:scale-100 transition-all duration-300 shadow-lg shadow-[#244C3B]/25"
          onClick={handleAdd}
          whileTap={{ scale: 0.95 }}
        >
          {added ? 'ADDED ✓' : 'ADD TO BAG'}
        </motion.button>
      </div>

      {/* Info */}
      <div className="p-4 space-y-3">
        <p className="text-[11px] uppercase tracking-widest text-smoke font-body">{product.category}</p>
        <h3 className="font-display font-semibold text-base leading-snug group-hover:text-lime transition-colors">{product.name}</h3>

        {/* Product options */}
        <div>
          <p className="mb-1.5 text-[10px] uppercase tracking-widest text-smoke">{product.optionLabel}</p>
          <div className="flex flex-wrap items-center gap-1.5">
          {product.options.map((value) => (
            <button
              key={value}
              onClick={() => setOption(value)}
              className={`px-2.5 py-1 text-[11px] font-display font-medium rounded-full transition-all ${
                option === value
                  ? 'bg-lime text-ink shadow-md shadow-[#244C3B]/20'
                  : 'bg-[#EEF1EC] text-smoke hover:bg-[#E3EAE4] hover:text-paper'
              }`}
            >
              {value}
            </button>
          ))}
          </div>
        </div>

        {/* Price + Add button */}
        <div className="flex items-center justify-between pt-2 border-t border-[#E7EBE6]">
          <span className="font-display font-bold text-lg text-paper">${selectedPrice}</span>
          <motion.button
            className={`px-5 py-2 text-sm font-semibold rounded-full transition-all ${
              added
                ? 'bg-lime text-ink cursor-default'
                : 'bg-[#EEF1EC] text-paper hover:bg-lime hover:text-ink hover:glow-lime'
            }`}
            onClick={handleAdd}
            whileTap={{ scale: 0.97 }}
            disabled={added}
          >
            {added ? 'ADDED ✓' : 'Add to Bag'}
          </motion.button>
        </div>
      </div>
    </motion.div>
  )
}