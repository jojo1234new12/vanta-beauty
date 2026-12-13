import { useEffect, useRef, useState } from 'react'

const MAX_AVATAR_BYTES = 3 * 1024 * 1024

export default function ProfilePage() {
  const [mode, setMode] = useState('signin')
  const [notice, setNotice] = useState('')
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [showWelcome, setShowWelcome] = useState(false)
  const [avatarSubmitting, setAvatarSubmitting] = useState(false)
  const avatarInput = useRef(null)
  const isCreatingAccount = mode === 'create'

  function updateUser(nextUser) {
    setUser(nextUser)
    window.dispatchEvent(new CustomEvent('vanta-profile-updated', { detail: nextUser }))
  }

  useEffect(() => {
    let active = true
    fetch('/api/auth/me')
      .then(async (response) => {
        if (response.status === 401) return null
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Unable to load your profile.')
        return data.user
      })
      .then((profile) => {
        if (active) updateUser(profile)
      })
      .catch(() => {
        if (active) setNotice('Could not connect to the account server. Please try again.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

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

  async function handleLogout() {
    setNotice('')
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' })
      if (!response.ok) throw new Error('Unable to sign out. Please try again.')
      updateUser(null)
      setShowWelcome(false)
      setMode('signin')
    } catch (error) {
      setNotice(error.message || 'Could not connect to the account server. Please try again.')
    }
  }

  async function handleAvatarChange(event) {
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

    setAvatarSubmitting(true)
    try {
      const response = await fetch('/api/auth/avatar', {
        method: 'POST',
        headers: { 'Content-Type': image.type },
        body: image,
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to update your profile photo.')
      updateUser(data.user)
    } catch (error) {
      setNotice(error.message || 'Could not connect to the account server. Please try again.')
    } finally {
      setAvatarSubmitting(false)
    }
  }

  async function handleRemoveAvatar() {
    setNotice('')
    setAvatarSubmitting(true)
    try {
      const response = await fetch('/api/auth/avatar', { method: 'DELETE' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to remove your profile photo.')
      updateUser(data.user)
    } catch (error) {
      setNotice(error.message || 'Could not connect to the account server. Please try again.')
    } finally {
      setAvatarSubmitting(false)
    }
  }

  return (
    <section className="new-drops-background flex min-h-screen items-center justify-center px-6 pb-16 pt-28 md:pt-32">
      <div className="w-full max-w-lg rounded-3xl border border-[#E5EAE5] bg-white/95 p-6 shadow-xl shadow-[#244C3B]/10 md:p-10">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#F4E8D8] text-[#244C3B]">
          <svg
            className="h-7 w-7"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21a8 8 0 0 1 16 0" />
          </svg>
        </div>
        <p className="text-center text-xs font-semibold uppercase tracking-[0.24em] text-coral">
          VANTA BEAUTY
        </p>
        <h1 className="mt-2 text-center font-display text-3xl font-bold text-paper">
          Your profile
        </h1>
        <p className="mt-2 text-center text-sm leading-relaxed text-smoke">
          {user ? 'Your VANTA Beauty account' : 'Sign in or create an account to get started.'}
        </p>

        {loading ? (
          <p className="mt-8 text-center text-sm text-smoke" role="status">Loading your profile…</p>
        ) : user ? (
          <div className="mt-8 space-y-5">
            <div className="rounded-2xl bg-[#F4E8D8] p-5 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#244C3B]">Profile details</p>
              <div className="mx-auto mt-4 flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-[#244C3B] text-3xl font-semibold text-white shadow-md">
                {user.avatarUpdatedAt ? (
                  <img
                    src={`/api/auth/avatar?v=${encodeURIComponent(user.avatarUpdatedAt)}`}
                    alt={`${user.name}'s profile`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  user.name.slice(0, 1).toUpperCase()
                )}
              </div>
              <p className="mt-3 font-display text-2xl font-bold text-paper">{user.name}</p>
              <p className="mt-1 break-all text-sm text-smoke">{user.email}</p>
              <p className="mt-4 text-xs text-smoke">
                Member since {new Date(user.createdAt).toLocaleDateString()}
              </p>
            </div>
            <input
              ref={avatarInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarChange}
              className="sr-only"
              aria-label="Choose a profile photo"
            />
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => avatarInput.current?.click()}
                disabled={avatarSubmitting}
                className="rounded-full bg-[#244C3B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D3E30] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {avatarSubmitting ? 'Saving…' : user.avatarUpdatedAt ? 'Change photo' : 'Add profile photo'}
              </button>
              {user.avatarUpdatedAt && (
                <button
                  type="button"
                  onClick={handleRemoveAvatar}
                  disabled={avatarSubmitting}
                  className="rounded-full border border-[#244C3B] px-5 py-2.5 text-sm font-semibold text-[#244C3B] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-70"
                >
                  Remove photo
                </button>
              )}
            </div>
            <p className="text-center text-xs text-smoke">JPEG, PNG, or WebP · up to 3 MB</p>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full rounded-full border border-[#244C3B] px-6 py-3 font-semibold text-[#244C3B] transition-colors hover:bg-[#244C3B] hover:text-white"
            >
              Sign out
            </button>
            {notice && (
              <p role="alert" className="rounded-xl bg-[#F4E8D8] px-4 py-3 text-sm leading-relaxed text-[#5A3B2E]">
                {notice}
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="mt-8 grid grid-cols-2 rounded-full bg-[#F4E8D8] p-1">
              <button
                type="button"
                onClick={() => changeMode('signin')}
                aria-pressed={!isCreatingAccount}
                className={`rounded-full px-4 py-2.5 text-sm font-semibold transition-colors ${
                  !isCreatingAccount ? 'bg-[#244C3B] text-white shadow-sm' : 'text-smoke hover:text-paper'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => changeMode('create')}
                aria-pressed={isCreatingAccount}
                className={`rounded-full px-4 py-2.5 text-sm font-semibold transition-colors ${
                  isCreatingAccount ? 'bg-[#244C3B] text-white shadow-sm' : 'text-smoke hover:text-paper'
                }`}
              >
                Create account
              </button>
            </div>

            <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
              {isCreatingAccount && (
                <label className="block space-y-1.5 text-sm font-medium text-paper">
                  Full name
                  <input
                    type="text"
                    name="name"
                    autoComplete="name"
                    maxLength={100}
                    required
                    className="w-full rounded-xl border border-[#DDE5DD] bg-white px-4 py-3 outline-none transition focus:border-[#244C3B] focus:ring-2 focus:ring-[#244C3B]/15"
                    placeholder="Your name"
                  />
                </label>
              )}
              <label className="block space-y-1.5 text-sm font-medium text-paper">
                Email address
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  maxLength={254}
                  required
                  className="w-full rounded-xl border border-[#DDE5DD] bg-white px-4 py-3 outline-none transition focus:border-[#244C3B] focus:ring-2 focus:ring-[#244C3B]/15"
                  placeholder="you@example.com"
                />
              </label>
              <label className="block space-y-1.5 text-sm font-medium text-paper">
                Password
                <input
                  type="password"
                  name="password"
                  autoComplete={isCreatingAccount ? 'new-password' : 'current-password'}
                  minLength={8}
                  maxLength={128}
                  required
                  className="w-full rounded-xl border border-[#DDE5DD] bg-white px-4 py-3 outline-none transition focus:border-[#244C3B] focus:ring-2 focus:ring-[#244C3B]/15"
                  placeholder="At least 8 characters"
                />
              </label>
              <button
                type="submit"
                className="w-full rounded-full bg-[#244C3B] px-6 py-3 font-semibold text-white transition-colors hover:bg-[#1D3E30] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#244C3B]/50 disabled:cursor-not-allowed disabled:opacity-70"
                disabled={submitting}
              >
                {submitting ? 'Please wait…' : isCreatingAccount ? 'Create account' : 'Sign in'}
              </button>
              {notice && (
                <p role="alert" className="rounded-xl bg-[#F4E8D8] px-4 py-3 text-sm leading-relaxed text-[#5A3B2E]">
                  {notice}
                </p>
              )}
            </form>

            <p className="mt-5 text-center text-xs leading-relaxed text-smoke">
              Your account is stored securely on this local application.
            </p>
          </>
        )}
      </div>

      {showWelcome && user && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 px-5 py-8"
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
