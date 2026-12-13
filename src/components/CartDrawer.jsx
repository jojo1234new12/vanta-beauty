import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useCart } from '../context/CartContext'
import { FashionImage } from './FashionImage'

export default function CartDrawer() {
  const { items, isOpen, setIsOpen, removeItem, updateQty, subtotal, count, clearCart } = useCart()
  const [order, setOrder] = useState(null)

  useEffect(() => {
    if (!order) return undefined

    const previousBodyOverflow = document.body.style.overflow
    const previousRootOverflow = document.documentElement.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousBodyOverflow
      document.documentElement.style.overflow = previousRootOverflow
    }
  }, [order])

  function handleCheckout() {
    if (items.length === 0) return
    setOrder({ items: items.map((item) => ({ ...item })), subtotal })
    clearCart()
    setIsOpen(false)
  }

  return (
    <>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
          onClick={() => setIsOpen(false)}
        />
      )}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 400, damping: 32, mass: 1 }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col overflow-y-auto bg-ink shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5EAE5] px-5 py-3">
              <h2 className="text-lg font-semibold tracking-tight">
                Your Bag <span className="font-body text-sm text-smoke">({count})</span>
              </h2>
              <button
                onClick={() => setIsOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EEF1EC] text-paper transition-colors hover:bg-[#E4EBE5]"
                aria-label="Close"
              >
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="m18 6-12 12M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {items.length === 0 ? (
                <div className="flex min-h-full flex-col items-center justify-center space-y-4 px-5 py-20 text-center">
                  <svg
                    className="h-10 w-10 text-smoke"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0" />
                  </svg>
                  <p className="text-sm text-smoke">Your bag is empty.</p>
                  <button
                    onClick={() => setIsOpen(false)}
                    className="rounded-lg border border-lime/20 px-6 py-2 text-xs font-body text-paper transition-colors hover:bg-lime/5"
                  >
                    Continue shopping
                  </button>
                </div>
              ) : (
                <div className="space-y-4 px-4 py-4">
                  {items.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center gap-4 border-b border-[#E5EAE5] py-3 last:border-b-0"
                    >
                      <div className="relative h-14 w-20 flex-shrink-0 overflow-hidden rounded-xl">
                        <FashionImage
                          src={item.image}
                          alt={item.name}
                          className="absolute inset-0 h-full w-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-body text-sm font-medium">{item.name}</p>
                        <p className="text-xs text-smoke">{item.optionLabel}: {item.option}</p>
                        <p className="font-display text-sm font-bold text-paper">${item.price}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => updateQty(item.key, item.qty - 1)}
                          className="flex h-5 w-5 items-center justify-center rounded bg-[#EEF1EC] text-xs transition-colors hover:bg-[#E4EBE5]"
                          aria-label="Decrease"
                        >
                          −
                        </button>
                        <span className="w-3 text-center font-display text-xs font-bold">{item.qty}</span>
                        <button
                          onClick={() => updateQty(item.key, item.qty + 1)}
                          className="flex h-5 w-5 items-center justify-center rounded bg-[#EEF1EC] text-xs transition-colors hover:bg-[#E4EBE5]"
                          aria-label="Increase"
                        >
                          +
                        </button>
                        <button
                          onClick={() => removeItem(item.key)}
                          className="ml-2 text-sm text-coral transition-colors hover:text-coral/80"
                          aria-label={`Remove ${item.name}`}
                        >
                          <svg
                            className="h-4 w-4"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m-7 4v8m4-8v8" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div className="space-y-4 border-t border-[#E5EAE5] px-5 py-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-smoke">Subtotal</span>
                  <span className="text-lg font-bold text-paper">${subtotal}</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setIsOpen(false)}
                    className="rounded-lg border border-lime/20 py-2 text-xs font-body text-paper transition-colors hover:bg-lime/5"
                  >
                    Continue shopping
                  </button>
                  <button
                    onClick={handleCheckout}
                    className="rounded-lg bg-lime py-2 text-sm font-bold text-ink transition-all hover:glow-lime focus:outline-none focus:ring-2 focus:ring-lime/50"
                  >
                    Checkout
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {order && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-[#F4E8D8]/95 px-4 py-8 backdrop-blur-md"
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-labelledby="checkout-title"
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              className="my-auto w-full max-w-2xl overflow-hidden rounded-3xl border border-[#C6A15B]/40 bg-white shadow-2xl"
            >
              <div className="bg-[#244C3B] px-6 py-10 text-center text-white md:px-10">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-[#E6C97B] bg-[#C6A15B] text-black">
                  <svg
                    className="h-8 w-8"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m5 12 4 4L19 6" />
                  </svg>
                </div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-white/75">
                  VANTA BEAUTY
                </p>
                <h2 id="checkout-title" className="font-display text-3xl font-bold md:text-4xl">
                  Thank you for your purchase!
                </h2>
                <p className="mt-3 text-sm text-white/80">
                  Here’s a summary of the items in your order.
                </p>
              </div>

              <div className="space-y-5 px-6 py-6 md:px-10">
                <h3 className="font-display text-lg font-semibold text-paper">Order summary</h3>
                <div className="max-h-[35vh] space-y-3 overflow-y-auto">
                  {order.items.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center gap-4 rounded-xl bg-[#FBF7F1] p-3"
                    >
                      <div className="relative h-16 w-14 flex-shrink-0 overflow-hidden rounded-lg">
                        <FashionImage
                          src={item.image}
                          alt={item.name}
                          className="absolute inset-0 h-full w-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-paper">{item.name}</p>
                        <p className="mt-1 text-xs text-smoke">
                          {item.optionLabel}: {item.option} · Qty {item.qty}
                        </p>
                        <p className="mt-1 text-xs text-smoke">${item.price} each</p>
                      </div>
                      <p className="font-display font-bold text-paper">${item.price * item.qty}</p>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between border-t border-[#E5EAE5] pt-4">
                  <span className="font-semibold text-paper">Total</span>
                  <span className="font-display text-xl font-bold text-[#244C3B]">
                    ${order.subtotal}
                  </span>
                </div>

                <button
                  onClick={() => setOrder(null)}
                  className="w-full rounded-full bg-[#244C3B] px-6 py-3 font-semibold text-white transition-colors hover:bg-[#1D3E30] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#244C3B]/50"
                >
                  Continue shopping
                </button>
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
