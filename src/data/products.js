/**
 * Original cosmetic product artwork and catalog details for the beauty edit.
 */
export const products = [
  {
    id: 'serum-01',
    name: 'Dewdrop Vitamin C Serum',
    category: 'Skin care',
    price: 34,
    optionLabel: 'Size',
    options: ['30 ml', '50 ml'],
    optionPrices: { '30 ml': 34, '50 ml': 44 },
    image: '/cosmetic-serum-photo.png',
    tag: 'BESTSELLER',
    accent: 'lime',
  },
  {
    id: 'lipstick-01',
    name: 'Petal Kiss Satin Lipstick',
    category: 'Lip color',
    price: 24,
    optionLabel: 'Shade',
    options: ['Rose', 'Coral', 'Cocoa'],
    optionPrices: { Rose: 24, Coral: 24, Cocoa: 24 },
    image: '/cosmetic-lipstick-photo.png',
    tag: 'NEW',
    accent: 'coral',
  },
  {
    id: 'fragrance-01',
    name: 'Solstice Eau de Parfum',
    category: 'Fragrance',
    price: 68,
    optionLabel: 'Size',
    options: ['30 ml', '50 ml'],
    optionPrices: { '30 ml': 68, '50 ml': 78 },
    image: '/cosmetic-perfume-photo.png',
    tag: 'LIMITED',
    accent: 'lime',
  },
  {
    id: 'palette-01',
    name: 'Velvet Bloom Eye Palette',
    category: 'Eye makeup',
    price: 42,
    optionLabel: 'Palette',
    options: ['Warm', 'Cool'],
    optionPrices: { Warm: 42, Cool: 42 },
    image: '/cosmetic-palette-photo.png',
    tag: 'EXCLUSIVE',
    accent: 'coral',
  },
  {
    id: 'mascara-01',
    name: 'Lash Muse Lengthening Mascara',
    category: 'Eye makeup',
    price: 22,
    optionLabel: 'Shade',
    options: ['Black', 'Brown'],
    optionPrices: { Black: 22, Brown: 22 },
    image: '/cosmetic-mascara-photo.png',
    tag: 'JUST IN',
    accent: 'lime',
  },
  {
    id: 'cream-01',
    name: 'Rosewater Daily Cream',
    category: 'Skin care',
    price: 38,
    optionLabel: 'Size',
    options: ['50 ml', '100 ml'],
    optionPrices: { '50 ml': 38, '100 ml': 48 },
    image: '/cosmetic-cream-photo.png',
    tag: 'ESSENTIAL',
    accent: 'coral',
  },
]

export function getProductPrice(product, option) {
  const price = product.optionPrices[option]
  if (typeof price !== 'number') {
    throw new Error(`Missing price for ${product.name} option "${option}"`)
  }
  return price
}

export const heroProduct = {
  id: 'hero-serum',
  name: 'Dewdrop Vitamin C Serum',
  price: 34,
  image: '/cosmetic-serum.svg',
  badge: 'BEAUTY EDIT · BESTSELLER',
}
