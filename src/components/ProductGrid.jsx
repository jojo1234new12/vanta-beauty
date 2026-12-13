import { motion } from 'framer-motion'
import { products } from '../data/products'
import ProductCard from './ProductCard'

const collections = [
  {
    id: 'skincare',
    title: 'Skin Care',
    products: products.filter((product) => product.category === 'Skin care'),
  },
  {
    id: 'makeup',
    title: 'Makeup',
    products: products.filter((product) => ['Lip color', 'Eye makeup'].includes(product.category)),
  },
  {
    id: 'fragrance',
    title: 'Fragrance',
    products: products.filter((product) => product.category === 'Fragrance'),
  },
]

/**
 * ProductGrid — cosmetics collections with scroll reveal.
 */

export default function ProductGrid() {
  return (
    <section id="products" className="new-drops-background py-20 md:py-28 lg:py-32">
      <div className="container-wide px-6 md:px-12 lg:px-20">
        <motion.div
          className="mb-12 md:mb-16"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="uppercase tracking-widest text-sm text-coral font-body mb-2">BEAUTY ESSENTIALS</p>
          <h2 className="font-display font-extrabold text-3xl md:text-4xl lg:text-5xl tracking-tight">
            <span className="gradient-text">THE BEAUTY</span> EDIT
          </h2>
        </motion.div>

        <div className="space-y-14 md:space-y-20">
          {collections.map((collection) => (
            <section key={collection.id} id={collection.id} className="scroll-mt-24">
              <h3 className="mb-6 font-display font-bold text-2xl md:text-3xl text-paper">
                {collection.title}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {collection.products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </section>
          ))}
        </div>

        <motion.div
          className="text-center mt-12"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ delay: 0.3, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <button className="inline-flex items-center gap-2 px-6 py-3 bg-lime text-ink rounded-full font-semibold hover:brightness-110 hover:glow-lime transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/50">
            View All Beauty
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
          </button>
        </motion.div>
      </div>
    </section>
  )
}