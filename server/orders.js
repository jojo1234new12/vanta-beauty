import { getProductPrice, products } from '../src/data/products.js'

export class OrderInputError extends Error {}

const productsById = new Map(products.map((product) => [product.id, product]))

export function prepareOrder(body, user, createdAt = new Date().toISOString()) {
  const phone = typeof body.phone === 'string'
    ? body.phone.trim().replace(/[\s().-]/g, '')
    : ''
  if (!/^\+923\d{9}$/.test(phone)) {
    throw new OrderInputError('Enter a Pakistani mobile number starting with +92 and 3.')
  }

  const address = typeof body.address === 'string' ? body.address.trim() : ''
  if (address.length < 8 || address.length > 500) {
    throw new OrderInputError('Enter a delivery address between 8 and 500 characters.')
  }

  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) {
    throw new OrderInputError('Your order must contain between 1 and 30 items.')
  }

  const items = body.items.map((item) => {
    const product = item && typeof item.id === 'string' ? productsById.get(item.id) : null
    if (!product || typeof item.option !== 'string' || !product.options.includes(item.option)) {
      throw new OrderInputError('One of the selected products or options is no longer available.')
    }
    if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > 20) {
      throw new OrderInputError('Each item quantity must be between 1 and 20.')
    }

    const price = getProductPrice(product, item.option)
    return {
      key: `${product.id}-${item.option}`,
      id: product.id,
      name: product.name,
      image: product.image,
      optionLabel: product.optionLabel,
      option: item.option,
      qty: item.qty,
      price,
    }
  })

  return {
    customerName: user.name,
    phone,
    address,
    items,
    subtotal: items.reduce((total, item) => total + item.price * item.qty, 0),
    createdAt,
  }
}
