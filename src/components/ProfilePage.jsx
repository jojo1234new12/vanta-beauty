import { useEffect, useRef, useState } from 'react'

const MAX_AVATAR_BYTES = 3 * 1024 * 1024
const PROFILE_CHECK_TIMEOUT_MS = 8000
const orderDateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
  timeZone: 'Asia/Karachi',
})

export default function ProfilePage() {
  const [mode, setMode] = useState('signin')
  const [notice, setNotice] = useState('')
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [showWelcome, setShowWelcome] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [draftAvatar, setDraftAvatar] = useState(null)
  const [removeAvatarDraft, setRemoveAvatarDraft] = useState(false)
  const [avatarPreview, setAvatarPreview] = useState('')
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileSection, setProfileSection] = useState('profile')
  const [orders, setOrders] = useState(null)
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersNotice, setOrdersNotice] = useState('')
  const avatarInput = useRef(null)
  const isCreatingAccount = mode === 'create'
  const nameIsValid = draftName.trim().length > 0 && draftName.trim().length <= 100
  const hasProfileChanges = Boolean(
    user && (
      draftName.trim() !== user.name ||
      draftAvatar ||
      removeAvatarDraft
    ),
  )
  const displayedAvatar = avatarPreview || (
    user?.avatarUpdatedAt && !removeAvatarDraft
      ? `/api/auth/avatar?v=${encodeURIComponent(user.avatarUpdatedAt)}`
      : ''
  )

  function updateUser(nextUser) {
    setUser(nextUser)
    window.dispatchEvent(new CustomEvent('vanta-profile-updated', { detail: nextUser }))
  }

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => controller.abort(), PROFILE_CHECK_TIMEOUT_MS)

    fetch('/api/auth/me', { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) return null
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Unable to load your profile.')
        return data.user
      })
      .then((profile) => {
        if (active) updateUser(profile)
      })
      .catch((error) => {
        if (!active) return
        setNotice(
          error?.name === 'AbortError'
            ? 'The account server took too long to respond. Please refresh and try again.'
            : 'Could not connect to the account server. Please try again.',
        )
      })
      .finally(() => {
        window.clearTimeout(timeoutId)
        if (active) setLoading(false)
      })

    return () => {
      active = false
      window.clearTimeout(timeoutId)
      controller.abort()
    }
  }, [])

  useEffect(() => {
    setDraftName(user?.name || '')
  }, [user?.id, user?.name])

  useEffect(() => {
    if (!draftAvatar) {
      setAvatarPreview('')
      return undefined
    }

    const preview = URL.createObjectURL(draftAvatar)
    setAvatarPreview(preview)
    return () => URL.revokeObjectURL(preview)
  }, [draftAvatar])

  useEffect(() => {
    if (!showWelcome) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [showWelcome])

  async function handleSubmit(event) {
    event.preventDefault()
    setNotice('')
    setSubmitting(true)

    const formData = new FormData(event.currentTarget)
    const payload = {
      email: formData.get('email'),
      password: formData.get('password'),
    }
    if (isCreatingAccount) payload.name = formData.get('name')

    try {
      const response = await fetch(`/api/auth/${isCreatingAccount ? 'register' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to access your account.')
      updateUser(data.user)
      setShowWelcome(Boolean(data.welcome))
    } catch (error) {
      setNotice(error.message || 'Could not connect to the account server. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  function changeMode(nextMode) {
    setMode(nextMode)
    setNotice('')
  }

  async function showOrders() {
    setProfileSection('orders')
    setOrders(null)
    setOrdersNotice('')
    setOrdersLoading(true)

    try {
      const response = await fetch('/api/orders')
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to load your orders.')
      if (!Array.isArray(data.orders)) throw new Error('Your order history is unavailable.')
      setOrders(data.orders)
    } catch (error) {
      setOrdersNotice(error.message || 'Could not connect to the order service. Please try again.')
    } finally {
      setOrdersLoading(false)
    }
  }

  async function handleLogout() {
    setNotice('')
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' })
      if (!response.ok) throw new Error('Unable to sign out. Please try again.')
      updateUser(null)
      setShowWelcome(false)
      setMode('signin')
      setProfileSection('profile')
      setOrders(null)
    } catch (error) {
      setNotice(error.message || 'Could not connect to the account server. Please try again.')
    }
  }

  function handleAvatarChange(event) {
    const input = event.currentTarget
    const image = input.files?.[0]
    input.value = ''
    if (!image) return

    setNotice('')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(image.type)) {
      setNotice('Choose a JPEG, PNG, or WebP image.')
      return
    }
    if (image.size > MAX_AVATAR_BYTES) {
      setNotice('Profile images must be 3 MB or smaller.')
      return
    }

    setDraftAvatar(image)
    setRemoveAvatarDraft(false)
  }

  async function handleSaveProfile() {
    if (!user || !hasProfileChanges || !nameIsValid) return

    setNotice('')
    setProfileSaving(true)
    let savedUser = user

    try {
      if (draftName.trim() !== user.name) {
        const response = await fetch('/api/auth/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: draftName.trim() }),
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Unable to update your name.')
        savedUser = data.user
      }

      if (draftAvatar) {
        const response = await fetch('/api/auth/avatar', {
          method: 'POST',
          headers: { 'Content-Type': draftAvatar.type },
          body: draftAvatar,
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Unable to update your profile photo.')
        savedUser = data.user
      } else if (removeAvatarDraft) {
        const response = await fetch('/api/auth/avatar', { method: 'DELETE' })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Unable to remove your profile photo.')
        savedUser = data.user
      }

      updateUser(savedUser)
      setDraftAvatar(null)
      setRemoveAvatarDraft(false)
      setNotice('Your profile changes have been saved.')
    } catch (error) {
      if (savedUser !== user) updateUser(savedUser)
      setNotice(error.message || 'Could not connect to the account server. Please try again.')
    } finally {
      setProfileSaving(false)
    }
  }

  return (
    <section className="profile-page flex h-[100dvh] items-center justify-center overflow-hidden px-4 pb-4 pt-16 md:px-8 md:pt-20">
      {loading ? (
        <div className="flex items-center gap-3 text-sm text-smoke" role="status">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#244C3B]/20 border-t-[#244C3B]" />
          Loading your profile
        </div>
      ) : user ? (
        <div className="profile-layout w-full max-w-5xl">
          <header className="profile-page-heading mb-4 flex items-end justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-coral md:text-xs">
                {profileSection === 'orders' ? 'VANTA BEAUTY · ORDER HISTORY' : 'VANTA BEAUTY · MY ACCOUNT'}
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-paper md:text-3xl">
                {profileSection === 'orders' ? 'My orders' : 'Your profile'}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={profileSection === 'orders' ? () => setProfileSection('profile') : showOrders}
                className="rounded-full border border-[#244C3B]/15 bg-white/80 px-3 py-2 text-[10px] font-semibold text-[#244C3B] shadow-sm transition-colors hover:bg-white sm:px-4 sm:text-xs"
              >
                {profileSection === 'orders' ? 'My profile' : 'My orders'}
              </button>
              <a
                href="/#products"
                className="hidden items-center gap-2 pb-1 text-xs font-semibold text-[#244C3B] transition-colors hover:text-coral sm:flex"
              >
                Continue shopping
                <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
                  <path d="M4 10h12m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </a>
            </div>
          </header>

          {profileSection === 'orders' ? (
            <section className="profile-orders-panel overflow-hidden rounded-[1.75rem] border border-[#E4E9E3] bg-white shadow-[0_24px_70px_rgba(27,56,41,0.12)]">
              <div className="flex items-center justify-between border-b border-[#E9EDE8] px-4 py-3 md:px-6 md:py-4">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-coral">ORDER HISTORY</p>
                  <h2 className="mt-1 font-display text-lg font-bold text-paper md:text-xl">
                    Your purchases
                  </h2>
                </div>
                {!ordersLoading && !ordersNotice && orders && (
                  <span className="rounded-full bg-[#F2F4F0] px-3 py-1 text-[10px] font-semibold text-[#244C3B]">
                    {orders.length} {orders.length === 1 ? 'order' : 'orders'}
                  </span>
                )}
              </div>

              {ordersLoading ? (
                <div className="flex items-center justify-center gap-3 px-4 py-10 text-sm text-smoke" role="status">
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#244C3B]/20 border-t-[#244C3B]" />
                  Loading your orders
                </div>
              ) : ordersNotice ? (
                <div className="px-4 py-6 text-center md:px-6">
                  <p role="alert" className="text-sm text-[#784832]">{ordersNotice}</p>
                  <button
                    type="button"
                    onClick={showOrders}
                    className="mt-3 rounded-full bg-[#244C3B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D3E30]"
                  >
                    Try again
                  </button>
                </div>
              ) : orders?.length === 0 ? (
                <div className="px-4 py-10 text-center md:px-6">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#F2F4F0] text-[#244C3B]">
                    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
                      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <h3 className="mt-3 font-display text-lg font-semibold text-paper">No orders yet</h3>
                  <p className="mt-1 text-xs text-smoke">Your VANTA Beauty purchases will appear here.</p>
                  <a
                    href="/#products"
                    className="mt-4 inline-flex rounded-full bg-[#244C3B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D3E30]"
                  >
                    Explore the beauty edit
                  </a>
                </div>
              ) : (
                <div className="profile-orders-list divide-y divide-[#E9EDE8] overflow-y-auto">
                  {orders?.map((order, index) => (
                    <article key={order.id} className="px-4 py-3 md:px-6 md:py-4">
                      <header className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-xs font-semibold text-paper md:text-sm">Order #{index + 1}</h3>
                          <p className="mt-1 text-[10px] text-smoke md:text-xs">
                            {orderDateFormatter.format(new Date(order.createdAt))} PKT
                          </p>
                        </div>
                        <span className="rounded-full bg-[#F2F4F0] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-wide text-[#244C3B]">
                          Order placed
                        </span>
                      </header>

                      <ul className="mt-3 space-y-2">
                        {order.items.map((item) => (
                          <li key={item.key} className="flex items-start justify-between gap-3 text-xs">
                            <div className="min-w-0">
                              <p className="font-medium text-paper">{item.name}</p>
                              <p className="mt-0.5 text-[10px] text-smoke">
                                {item.optionLabel}: {item.option} · Qty {item.qty}
                              </p>
                            </div>
                            <span className="shrink-0 font-medium text-paper">
                              ${item.price * item.qty}
                            </span>
                          </li>
                        ))}
                      </ul>

                      <div className="mt-3 flex items-center justify-between border-t border-[#E9EDE8] pt-2">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-smoke">Order total</span>
                        <span className="font-display text-sm font-bold text-[#244C3B]">${order.subtotal}</span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ) : (
          <div className="profile-account-card grid overflow-hidden rounded-[1.75rem] border border-[#E4E9E3] bg-white shadow-[0_24px_70px_rgba(27,56,41,0.12)] md:grid-cols-[0.78fr_1.22fr]">
            <aside className="profile-member-panel relative grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 overflow-hidden p-4 text-white md:flex md:flex-col md:items-start md:justify-between md:gap-0 md:p-7">
              <div className="profile-member-orbit pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full border border-white/10" />
              <div className="profile-member-orbit pointer-events-none absolute -bottom-28 -left-24 h-64 w-64 rounded-full border border-white/10" />

              <div className="profile-member-brand relative z-10 hidden items-center gap-2 md:flex">
                <img
                  src="/vanta-logo.png"
                  alt=""
                  className="h-9 w-9 rounded-full object-cover ring-1 ring-white/40"
                />
                <div>
                  <p className="font-display text-sm font-bold tracking-wide">VANTA</p>
                  <p className="text-[9px] uppercase tracking-[0.22em] text-white/65">Beauty</p>
                </div>
              </div>

              <div className="profile-avatar relative z-10 row-start-1 flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-[3px] border-white/80 bg-white/15 text-xl font-semibold text-white shadow-lg md:h-24 md:w-24 md:border-4 md:text-4xl">
                {displayedAvatar ? (
                  <img
                    src={displayedAvatar}
                    alt={`${user.name}'s profile`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  user.name.slice(0, 1).toUpperCase()
                )}
              </div>

              <div className="relative z-10 min-w-0">
                <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-[#E6C97B] md:text-[10px]">
                  VANTA member
                </p>
                <p className="mt-1 truncate font-display text-sm font-semibold text-white md:mt-2 md:text-lg">
                  Your beauty account
                </p>
              </div>
            </aside>

            <div className="profile-content min-w-0 p-4 md:p-6 lg:p-8">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-coral">
                  ACCOUNT DETAILS
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-paper md:text-2xl">
                  Personal information
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-smoke md:text-sm">
                  Your details are kept with your account for a smoother checkout.
                </p>
              </div>

              <dl className="profile-info-list mt-3 divide-y divide-[#E9EDE8] border-y border-[#E9EDE8]">
                <div className="profile-info-row grid grid-cols-[6.25rem_1fr] items-center gap-3 py-2 sm:grid-cols-[8rem_1fr]">
                  <dt className="text-[9px] font-semibold uppercase tracking-[0.14em] text-smoke">
                    <label htmlFor="profile-name">Full name</label>
                  </dt>
                  <dd>
                    <input
                      id="profile-name"
                      type="text"
                      autoComplete="name"
                      maxLength={100}
                      required
                      disabled={profileSaving}
                      value={draftName}
                      onChange={(event) => {
                        setDraftName(event.target.value)
                        setNotice('')
                      }}
                      aria-invalid={!nameIsValid}
                      className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-xs font-medium text-paper outline-none transition focus:border-[#DDE5DD] focus:bg-white focus:ring-2 focus:ring-[#244C3B]/10 disabled:cursor-not-allowed disabled:opacity-70 md:text-sm"
                    />
                  </dd>
                </div>
                <div className="profile-info-row grid grid-cols-[6.25rem_1fr] items-center gap-3 py-2 sm:grid-cols-[8rem_1fr]">
                  <dt className="text-[9px] font-semibold uppercase tracking-[0.14em] text-smoke">Email address</dt>
                  <dd className="break-all text-xs font-medium text-paper md:text-sm">{user.email}</dd>
                </div>
                <div className="profile-info-row grid grid-cols-[6.25rem_1fr] items-center gap-3 py-2 sm:grid-cols-[8rem_1fr]">
                  <dt className="text-[9px] font-semibold uppercase tracking-[0.14em] text-smoke">Member since</dt>
                  <dd className="text-xs font-medium text-paper md:text-sm">
                    {new Date(user.createdAt).toLocaleDateString()}
                  </dd>
                </div>
              </dl>

              <input
                ref={avatarInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarChange}
                className="sr-only"
                aria-label="Choose a profile photo"
              />
              <div className="profile-photo-actions mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-paper">Profile photo</p>
                  <p className="mt-0.5 text-[10px] text-smoke">
                    {draftAvatar
                      ? 'New photo selected · save to apply'
                      : removeAvatarDraft
                        ? 'Photo will be removed when saved'
                        : 'JPEG, PNG, or WebP · up to 3 MB'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {draftAvatar && (
                    <button
                      type="button"
                      onClick={() => setDraftAvatar(null)}
                      disabled={profileSaving}
                      className="rounded-full px-2.5 py-2 text-[10px] font-semibold text-smoke transition-colors hover:bg-[#F3F5F1] hover:text-[#244C3B] disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      Cancel photo
                    </button>
                  )}
                  {user.avatarUpdatedAt && !draftAvatar && (
                    <button
                      type="button"
                      onClick={() => setRemoveAvatarDraft((pending) => !pending)}
                      disabled={profileSaving}
                      className="rounded-full px-2.5 py-2 text-[10px] font-semibold text-smoke transition-colors hover:bg-[#F3F5F1] hover:text-[#244C3B] disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {removeAvatarDraft ? 'Keep current' : 'Remove'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => avatarInput.current?.click()}
                    disabled={profileSaving}
                    className="rounded-full bg-[#244C3B] px-3.5 py-2 text-[10px] font-semibold text-white shadow-sm transition-colors hover:bg-[#1D3E30] disabled:cursor-not-allowed disabled:opacity-70 md:text-xs"
                  >
                    {draftAvatar
                      ? 'Choose another'
                      : user.avatarUpdatedAt && !removeAvatarDraft
                        ? 'Change photo'
                        : 'Add photo'}
                  </button>
                </div>
              </div>

              {notice && (
                <p role="alert" className="profile-notice mt-3 rounded-xl bg-[#FBF0E9] px-3 py-2 text-xs leading-relaxed text-[#784832]">
                  {notice}
                </p>
              )}

              <div className="mt-3 flex items-center justify-between border-t border-[#E9EDE8] pt-3">
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={profileSaving}
                  className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#8B5546] transition-colors hover:bg-[#FBF0E9] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Sign out
                </button>
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  disabled={!hasProfileChanges || !nameIsValid || profileSaving}
                  className="rounded-full bg-[#183728] px-5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#10271D] disabled:cursor-not-allowed disabled:bg-[#46574D] md:text-sm"
                >
                  {profileSaving ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </div>
          </div>
          )}
        </div>
      ) : (
        <div className="profile-auth-card w-full max-w-md rounded-[1.75rem] border border-[#E4E9E3] bg-white/95 p-5 shadow-[0_24px_70px_rgba(27,56,41,0.12)] sm:p-7">
          <div className="flex items-center gap-3">
            <img
              src="/vanta-logo.png"
              alt=""
              className="h-11 w-11 rounded-full object-cover ring-1 ring-[#244C3B]/15"
            />
            <div>
              <p className="font-display text-sm font-bold tracking-wide text-[#244C3B]">VANTA BEAUTY</p>
              <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-coral">Your account</p>
            </div>
          </div>

          <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.22em] text-coral">
            {isCreatingAccount ? 'JOIN VANTA' : 'MEMBER ACCESS'}
          </p>
          <h1 className="profile-heading mt-1 font-display text-2xl font-bold tracking-tight text-paper md:text-3xl">
            {isCreatingAccount ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="profile-subtitle mt-1 text-xs leading-relaxed text-smoke md:text-sm">
            {isCreatingAccount
              ? 'Create an account for a more personal checkout.'
              : 'Sign in to view your VANTA Beauty account.'}
          </p>

          <div className="profile-mode-switch mt-4 grid grid-cols-2 rounded-full bg-[#F2F4F0] p-1">
            <button
              type="button"
              onClick={() => changeMode('signin')}
              aria-pressed={!isCreatingAccount}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors md:text-sm ${
                !isCreatingAccount ? 'bg-[#244C3B] text-white shadow-sm' : 'text-smoke hover:text-paper'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => changeMode('create')}
              aria-pressed={isCreatingAccount}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors md:text-sm ${
                isCreatingAccount ? 'bg-[#244C3B] text-white shadow-sm' : 'text-smoke hover:text-paper'
              }`}
            >
              Create account
            </button>
          </div>

          <form className="profile-form mt-3 space-y-2.5" onSubmit={handleSubmit}>
            {isCreatingAccount && (
              <label className="block space-y-1 text-xs font-medium text-paper">
                Full name
                <input
                  type="text"
                  name="name"
                  autoComplete="name"
                  maxLength={100}
                  required
                  className="w-full rounded-xl border border-[#DDE5DD] bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-[#244C3B] focus:ring-2 focus:ring-[#244C3B]/15"
                  placeholder="Your name"
                />
              </label>
            )}
            <label className="block space-y-1 text-xs font-medium text-paper">
              Email address
              <input
                type="email"
                name="email"
                autoComplete="email"
                maxLength={254}
                required
                className="w-full rounded-xl border border-[#DDE5DD] bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-[#244C3B] focus:ring-2 focus:ring-[#244C3B]/15"
                placeholder="you@example.com"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-paper">
              Password
              <input
                type="password"
                name="password"
                autoComplete={isCreatingAccount ? 'new-password' : 'current-password'}
                minLength={8}
                maxLength={128}
                required
                className="w-full rounded-xl border border-[#DDE5DD] bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-[#244C3B] focus:ring-2 focus:ring-[#244C3B]/15"
                placeholder="At least 8 characters"
              />
            </label>
            <button
              type="submit"
              className="w-full rounded-full bg-[#244C3B] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D3E30] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#244C3B]/50 disabled:cursor-not-allowed disabled:opacity-70"
              disabled={submitting}
            >
              {submitting ? 'Please wait…' : isCreatingAccount ? 'Create account' : 'Sign in'}
            </button>
            {notice && (
              <p role="alert" className="profile-notice rounded-xl bg-[#FBF0E9] px-3 py-2 text-xs leading-relaxed text-[#784832]">
                {notice}
              </p>
            )}
          </form>

          <p className="profile-security-note mt-3 text-center text-[10px] leading-relaxed text-smoke">
            Your password is protected and never shown on your profile.
          </p>
        </div>
      )}

      {showWelcome && user && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-black/55 px-5 py-8"
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-title"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-2xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#C6A15B] text-3xl font-bold text-black" aria-hidden="true">
              ✓
            </div>
            <h2 id="welcome-title" className="mt-5 font-display text-3xl font-bold text-[#244C3B]">
              Welcome, {user.name}!
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-smoke">
              Your account is ready. Your profile is waiting for you.
            </p>
            <button
              type="button"
              onClick={() => setShowWelcome(false)}
              className="mt-7 rounded-full bg-[#244C3B] px-7 py-3 font-semibold text-white transition-colors hover:bg-[#1D3E30]"
            >
              View my profile
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
