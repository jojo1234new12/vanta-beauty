import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useCart } from '../context/CartContext'

/**
 * Inline icon set (avoids extra icon deps). Falls back to lucide if installed.
 */
function Icon({ name, className = 'w-5 h-5' }) {
  let lucide = null
  try {
    // eslint-disable-next-line global-require
    lucide = require('lucide-react')
  } catch (e) {
    lucide = null
  }
  const Comp = lucide && lucide[name]
  if (Comp) return <Comp className={className} />
  const paths = {
    ShoppingBag: 'M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4zM3 6h18M16 10a4 4 0 01-8 0',
    Search: 'M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.35-4.35',
    X: 'M18 6L6 18M6 6l12 12',
    Menu: 'M3 12h18M3 6h18M3 18h18',
    User: 'M20 21a8 8 0 0 0-16 0M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
    Loader2: 'M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  }
  const d = paths[name] || paths.Loader2
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [avatarUpdatedAt, setAvatarUpdatedAt] = useState(null)
  const { count, setIsOpen } = useCart()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    let active = true
    let profileWasUpdated = false
    const updateAvatar = (user) => setAvatarUpdatedAt(user?.avatarUpdatedAt || null)
    const onProfileUpdated = (event) => {
      profileWasUpdated = true
      updateAvatar(event.detail)
    }

    window.addEventListener('vanta-profile-updated', onProfileUpdated)
    fetch('/api/auth/me')
      .then(async (response) => {
        if (response.status === 401) return null
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Unable to load your profile.')
        return data.user
      })
      .then((user) => {
        if (active && !profileWasUpdated) updateAvatar(user)
      })
      .catch((error) => {
        if (active) console.error('Unable to load the navbar profile photo:', error)
      })

    return () => {
      active = false
      window.removeEventListener('vanta-profile-updated', onProfileUpdated)
    }
  }, [])

  const links = [
    { href: '/#hero', label: 'Home' },
    { href: '/#products', label: 'Beauty Edit' },
    { href: '/skincare', label: 'Skin Care' },
    { href: '/makeup', label: 'Makeup' },
    { href: '/#lookbook', label: 'Lookbook' },
  ]

  return (
    <nav
      className={
        'fixed inset-x-0 top-0 z-50 transition-all duration-300 ' +
        (scrolled ? 'bg-[#244C3B] shadow-lg shadow-[#183728]/20' : 'bg-[#244C3B]')
      }
    >
      <div className="section-padding container-wide flex items-center justify-between h-16 md:h-20 relative">
        {/* Logo */}
        <div
          className="flex items-center gap-2 cursor-pointer z-20"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <img
            src="/vanta-logo.png"
            alt=""
            className="w-10 h-10 md:w-11 md:h-11 rounded-full object-cover object-center flex-shrink-0 ring-1 ring-white/30"
          />
          <span className="font-display font-semibold text-base tracking-tight text-white">VANTA</span>
        </div>

        {/* Center links */}
        <div className="hidden md:flex items-center gap-8 text-sm font-body tracking-tight uppercase z-20">
          {links.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="group relative text-white/85 hover:text-white transition-colors"
            >
              {link.label}
              <span className="absolute -bottom-[3px] left-0 w-full h-[1px] bg-white scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-300" />
            </a>
          ))}
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-5 md:gap-7 z-20">
          <button
            onClick={() => setSearchOpen((o) => !o)}
            className="p-2 text-white/75 hover:text-white transition-colors"
            aria-label="Search"
          >
            <Icon name="Search" className="w-5 h-5" />
          </button>

          <a
            href="/profile"
            className="p-2 text-white/75 transition-colors hover:text-white"
            aria-label="Profile"
          >
            {avatarUpdatedAt ? (
              <img
                src={`/api/auth/avatar?v=${encodeURIComponent(avatarUpdatedAt)}`}
                alt=""
                className="h-6 w-6 rounded-full object-cover ring-1 ring-white/50"
              />
            ) : (
              <Icon name="User" className="w-5 h-5" />
            )}
          </a>

          <button
            onClick={() => { setIsOpen(true); setMenuOpen(false) }}
            className="p-2 text-white/75 hover:text-white transition-colors relative"
            aria-label="Open cart"
          >
            <Icon name="ShoppingBag" className="w-5 h-5" />
            <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-white text-[#244C3B] text-[10px] font-bold flex items-center justify-center shadow-sm">
              {count}
            </span>
          </button>

          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="md:hidden p-2 text-white/75 hover:text-white transition-colors"
            aria-label="Toggle menu"
          >
            <Icon name={menuOpen ? 'X' : 'Menu'} className="w-6 h-6" />
          </button>
        </div>

        {/* Search overlay */}
        {searchOpen && (
          <div className="absolute top-full left-0 right-0 md:top-[60px] md:left-auto md:right-8 md:w-72 md:rounded-2xl bg-[#1D3E30] border border-white/10 shadow-2xl z-[60] flex flex-col px-4 py-3 animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="flex items-center gap-3 mb-3">
              <Icon name="Search" className="w-4 h-4 text-white/65" />
              <input
                type="text"
                placeholder="Search beauty…"
                className="flex-1 bg-transparent text-xs text-white placeholder:text-white/50 outline-none transition-colors focus:text-white"
              />
            </div>
            <button
              onClick={() => setSearchOpen(false)}
              className="w-full py-2 text-xs font-body text-white/75 hover:bg-white/10 rounded-lg transition-colors"
            >
              <span className="flex items-center justify-center gap-2">
                <Icon name="X" className="w-3 h-3" /> Close
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="absolute top-[64px] left-0 right-0 bg-[#1D3E30] border-y border-white/15 py-6 md:hidden z-40"
          >
            <div className="px-6 space-y-4">
              {links.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  className="block py-2 text-sm font-body uppercase text-white/75 hover:text-white transition-colors"
                  onClick={() => setMenuOpen(false)}
                >
                  {link.label}
                </a>
              ))}
              <div className="pt-4 border-t border-white/15 flex gap-3">
                <button className="flex-1 py-2 border border-white/20 rounded-lg text-sm font-body text-white/75 hover:text-white hover:border-white/50 transition-all">
                  Search
                </button>
                <button
                  onClick={() => { setIsOpen(true); setMenuOpen(false) }}
                  className="flex-1 py-2 bg-white text-[#244C3B] rounded-lg text-sm font-bold hover:bg-[#E9F0EB] transition-all"
                >
                  Cart <span className="ml-1">{count}</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  )
}