import { products } from '../data/products'
import ProductCard from './ProductCard'

const categories = {
  skincare: {
    title: 'Skin Care',
    description: 'Daily skincare essentials for a fresh, healthy-looking glow.',
    filter: (product) => product.category === 'Skin care',
  },
  makeup: {
    title: 'Makeup',
    description: 'Lip and eye favourites to finish your look your way.',
    filter: (product) => ['Lip color', 'Eye makeup'].includes(product.category),
  },
}

export default function BeautyCategoryPage({ category }) {
  const collection = categories[category]
  const categoryProducts = products.filter(collection.filter)

  return (
    <section className="new-drops-background min-h-screen px-6 pb-20 pt-28 md:px-12 md:pb-28 md:pt-36">
      <div className="container-wide">
        <p className="mb-2 text-sm uppercase tracking-widest text-coral">THE BEAUTY EDIT</p>
        <h1 className="mb-3 font-display text-4xl font-extrabold tracking-tight text-paper md:text-5xl">
          <span className="gradient-text">{collection.title}</span>
        </h1>
        <p className="mb-12 max-w-2xl text-base leading-relaxed text-paper/80 md:text-lg">
          {collection.description}
        </p>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {categoryProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  )
}
