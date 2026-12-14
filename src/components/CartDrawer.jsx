import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useCart } from '../context/CartContext'
import { FashionImage } from './FashionImage'

export default function CartDrawer() {
  const { items, isOpen, setIsOpen, removeItem, updateQty, subtotal, count, clearCart } = useCart()
  const [order, setOrder] = useState(null)
  const [checkoutStep, setCheckoutStep] = useState(null)
  const [authMode, setAuthMode] = useState('create')
  const [checkoutNotice, setCheckoutNotice] = useState('')
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false)
  const [phoneDigits, setPhoneDigits] = useState('')

  useEffect(() => {
    if (!order && !checkoutStep) return undefined

    const previousBodyOverflow = document.body.style.overflow
    const previousRootOverflow = document.documentElement.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousBodyOverflow
      document.documentElement.style.overflow = previousRootOverflow
    }
  }, [order, checkoutStep])

  async function handleCheckout() {
    if (items.length === 0 || checkoutLoading) return
    setCheckoutNotice('')
    setCheckoutLoading(true)

    try {
      const response = await fetch('/api/auth/me')
      if (response.status === 401) {
        setAuthMode('create')
        setCheckoutStep('account')
        setIsOpen(false)
        return
      }

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to verify your account.')
      setPhoneDigits('')
      setCheckoutStep('delivery')
      setIsOpen(false)
    } catch (error) {
      setCheckoutNotice(error.message || 'Could not connect to the account server. Please try again.')
    } finally {
      setCheckoutLoading(false)
    }
  }

  async function handleAccountSubmit(event) {
    event.preventDefault()
    setCheckoutNotice('')
    setCheckoutSubmitting(true)

    const formData = new FormData(event.currentTarget)
    const payload = {
      email: formData.get('email'),
      password: formData.get('password'),
    }
    if (authMode === 'create') payload.name = formData.get('name')

    try {
      const response = await fetch(`/api/auth/${authMode === 'create' ? 'register' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to access your account.')
      setPhoneDigits('')
      setCheckoutStep('delivery')
    } catch (error) {
      setCheckoutNotice(error.message || 'Could not connect to the account server. Please try again.')
    } finally {
      setCheckoutSubmitting(false)
    }
  }

  async function handlePlaceOrder(event) {
    event.preventDefault()
    setCheckoutNotice('')
    setCheckoutSubmitting(true)

    const formData = new FormData(event.currentTarget)
    const payload = {
      phone: `+92${phoneDigits}`,
      address: formData.get('address'),
      items: items.map(({ id, option, qty }) => ({ id, option, qty })),
    }

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to place your order.')
      setOrder(data.order)
      setCheckoutStep(null)
      clearCart()
    } catch (error) {
      setCheckoutNotice(error.message || 'Could not connect to the order service. Please try again.')
    } finally {
      setCheckoutSubmitting(false)
    }
  }

  function cancelCheckout() {
    setCheckoutStep(null)
    setCheckoutNotice('')
    setIsOpen(true)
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
                    disabled={checkoutLoading}
                    className="rounded-lg bg-lime py-2 text-sm font-bold text-ink transition-all hover:glow-lime focus:outline-none focus:ring-2 focus:ring-lime/50 disabled:cursor-wait disabled:opacity-70"
                  >
                    {checkoutLoading ? 'Checking account…' : 'Checkout'}
                  </button>
                </div>
                {checkoutNotice && (
                  <p role="alert" className="rounded-xl bg-[#F4E8D8] px-4 py-3 text-sm text-[#5A3B2E]">
                    {checkoutNotice}
                  </p>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {checkoutStep && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] flex items-center justify-center overflow-hidden bg-black/55 px-3 py-3 backdrop-blur-sm"
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-labelledby="checkout-form-title"
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              className="max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-hidden rounded-3xl border border-[#C6A15B]/40 bg-white p-3 shadow-2xl md:p-6"
            >
              <p className="text-center text-[10px] font-semibold uppercase tracking-[0.25em] text-[#244C3B]">
                VANTA BEAUTY CHECKOUT
              </p>
              <h2 id="checkout-form-title" className="mt-1 text-center font-display text-xl font-bold text-paper md:text-2xl">
                {checkoutStep === 'account' ? 'Sign in or create an account' : 'Where should we deliver?'}
              </h2>
              <p className="mt-1 text-center text-xs leading-snug text-smoke md:text-sm">
                {checkoutStep === 'account'
                  ? 'You need an account to place an order. Your order and delivery details will be saved with it.'
                  : 'Add your phone number and home address to save them with this order.'}
              </p>

              {checkoutStep === 'account' ? (
                <>
                  <div className="mt-3 grid grid-cols-2 rounded-full bg-[#F4E8D8] p-1">
                    <button
                      type="button"
                      onClick={() => { setAuthMode('signin'); setCheckoutNotice('') }}
                      aria-pressed={authMode === 'signin'}
                      className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                        authMode === 'signin' ? 'bg-[#244C3B] text-white shadow-sm' : 'text-smoke hover:text-paper'
                      }`}
                    >
                      Sign in
                    </button>
                    <button
                      type="button"
                      onClick={() => { setAuthMode('create'); setCheckoutNotice('') }}
                      aria-pressed={authMode === 'create'}
                      className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                        authMode === 'create' ? 'bg-[#244C3B] text-white shadow-sm' : 'text-smoke hover:text-paper'
                      }`}
                    >
                      Create account
                    </button>
                  </div>

                  <form className="mt-3 space-y-2" onSubmit={handleAccountSubmit}>
                    {authMode === 'create' && (
                      <label className="block space-y-0.5 text-sm font-medium text-paper">
                        Full name
                        <input
                          type="text"
                          name="name"
                          autoComplete="name"
                          maxLength={100}
                          required
                          className="w-full rounded-xl border border-[#DDE5DD] bg-white px-4 py-2 outline-none focus:border-[#244C3B] focus:ring-2 focus:ring-[#244C3B]/15"
                        />
                      </label>
                    )}
                    <label className="block space-y-0.5 text-sm font-medium text-paper">
                      Email address
                      <input
                        type="email"
                        name="email"
                        autoComplete="email"
                        maxLength={254}
                        required
                        className="w-full rounded-xl border border-[#DDE5DD] bg-white px-4 py-2 outline-none focus:border-[#244C3B] focus:ring-2 focus:ring-[#244C3B]/15"
                      />
                    </label>
                    <label className="block space-y-0.5 text-sm font-medium text-paper">
                      Password
                      <input
                        type="password"
                        name="password"
                        autoComplete={authMode === 'create' ? 'new-password' : 'current-password'}
                        minLength={8}
                        maxLength={128}
                        required
                        className="w-full rounded-xl border border-[#DDE5DD] bg-white px-4 py-2 outline-none focus:border-[#244C3B] focus:ring-2 focus:ring-[#244C3B]/15"
                      />
                    </label>
                    {checkoutNotice && (
                      <p role="alert" className="rounded-xl bg-[#F4E8D8] px-4 py-3 text-sm text-[#5A3B2E]">
                        {checkoutNotice}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={checkoutSubmitting}
                      className="w-full rounded-full bg-[#244C3B] px-6 py-2.5 font-semibold text-white transition-colors hover:bg-[#1D3E30] disabled:cursor-wait disabled:opacity-70"
                    >
                      {checkoutSubmitting ? 'Please wait…' : authMode === 'create' ? 'Create account and continue' : 'Sign in and continue'}
                    </button>
                  </form>
                </>
              ) : (
                <form className="mt-4 space-y-3" onSubmit={handlePlaceOrder}>
                  <label className="block space-y-1 text-sm font-medium text-paper">
                    Phone number
                    <span className={`flex overflow-hidden rounded-xl border bg-white focus-within:ring-2 focus-within:ring-[#244C3B]/15 ${
                      phoneDigits.length > 0 && phoneDigits[0] !== '3'
                        ? 'border-red-500 focus-within:border-red-500'
                        : 'border-[#DDE5DD] focus-within:border-[#244C3B]'
                    }`}>
                      <span className="flex items-center border-r border-[#DDE5DD] bg-[#F4E8D8] px-4 text-sm text-paper">
                        +92
                      </span>
                      <input
                        type="tel"
                        name="phone"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        value={phoneDigits}
                        onChange={(event) => {
                          let digits = event.target.value.replace(/\D/g, '')
                          if (digits.length > 10 && digits.startsWith('92')) digits = digits.slice(2)
                          setPhoneDigits(digits.slice(0, 10))
                        }}
                        maxLength={10}
                        pattern="3[0-9]{9}"
                        required
                        placeholder="3XXXXXXXXX"
                        aria-invalid={phoneDigits.length > 0 && phoneDigits[0] !== '3'}
                        className="min-w-0 flex-1 bg-transparent px-4 py-2.5 text-paper outline-none"
                      />
                    </span>
                    <span className={`text-xs ${
                      phoneDigits.length > 0 && phoneDigits[0] !== '3' ? 'text-red-600' : 'text-smoke'
                    }`}>
                      {phoneDigits.length > 0 && phoneDigits[0] !== '3'
                        ? 'Pakistani mobile numbers must start with 3.'
                        : 'Enter exactly 10 digits after +92, starting with 3.'}
                    </span>
                  </label>
                  <label className="block space-y-1 text-sm font-medium text-paper">
                    Home delivery address
                    <textarea
                      name="address"
                      autoComplete="street-address"
                      minLength={8}
                      maxLength={500}
                      required
                      rows={2}
                      placeholder="House, street, area, city, and postal code"
                      className="w-full resize-none rounded-xl border border-[#DDE5DD] bg-white px-4 py-2.5 outline-none focus:border-[#244C3B] focus:ring-2 focus:ring-[#244C3B]/15"
                    />
                  </label>
                  <div className="rounded-2xl bg-[#F4E8D8] p-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#244C3B]">
                      Order total · ${subtotal}
                    </p>
                    <p className="text-sm text-paper">{count} item{count === 1 ? '' : 's'} in your bag</p>
                  </div>
                  {checkoutNotice && (
                    <p role="alert" className="rounded-xl bg-[#F4E8D8] px-4 py-3 text-sm text-[#5A3B2E]">
                      {checkoutNotice}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={checkoutSubmitting}
                    className="w-full rounded-full bg-[#244C3B] px-6 py-2.5 font-semibold text-white transition-colors hover:bg-[#1D3E30] disabled:cursor-wait disabled:opacity-70"
                  >
                    {checkoutSubmitting ? 'Saving your order…' : 'Place order'}
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={cancelCheckout}
                className="mt-1 w-full rounded-full border border-[#244C3B] px-6 py-2 text-sm font-semibold text-[#244C3B] transition-colors hover:bg-[#F4E8D8]"
              >
                Back to bag
              </button>
            </motion.section>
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
                  Your order is confirmed!
                </h2>
                <p className="mt-3 text-sm text-white/80">
                  Order #{order.id} is saved to your account. We’ll deliver it to {order.address} and contact you at {order.phone}.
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
