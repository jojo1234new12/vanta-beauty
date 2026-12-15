import { useEffect, useState } from 'react'
import { CartProvider } from './context/CartContext'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import ProductGrid from './components/ProductGrid'
import Lookbook from './components/Lookbook'
import CartDrawer from './components/CartDrawer'
import Footer from './components/Footer'
import LipstickCursor from './components/LipstickCursor'
import BeautyCategoryPage from './components/BeautyCategoryPage'
import ProfilePage from './components/ProfilePage'

function getLocation() {
  return {
    pathname: window.location.pathname.replace(/\/+$/, '') || '/',
    search: window.location.search,
    hash: window.location.hash,
  }
}

export default function App() {
  const [location, setLocation] = useState(getLocation)
  const pathname = location.pathname
  const category = pathname === '/skincare' ? 'skincare' : pathname === '/makeup' ? 'makeup' : null
  const isProfilePage = pathname === '/profile'

  useEffect(() => {
    const updateLocation = () => setLocation(getLocation())
    const handleClick = (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) return

      if (!(event.target instanceof Element)) return
      const link = event.target.closest('a[href]')
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return

      const destination = new URL(link.href)
      if (destination.origin !== window.location.origin) return

      event.preventDefault()
      if (
        destination.pathname === window.location.pathname &&
        destination.search === window.location.search &&
        destination.hash === window.location.hash
      ) return

      window.history.pushState({}, '', `${destination.pathname}${destination.search}${destination.hash}`)
      updateLocation()
    }

    document.addEventListener('click', handleClick)
    window.addEventListener('popstate', updateLocation)
    return () => {
      document.removeEventListener('click', handleClick)
      window.removeEventListener('popstate', updateLocation)
    }
  }, [])

  useEffect(() => {
    if (location.hash) {
      const target = document.getElementById(decodeURIComponent(location.hash.slice(1)))
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [location.pathname, location.hash])

  return (
    <CartProvider>
      <div className="min-h-screen bg-ink text-paper font-body overflow-x-hidden">
        <Navbar />
        <main>
          {isProfilePage ? (
            <ProfilePage />
          ) : category ? (
            <BeautyCategoryPage category={category} />
          ) : (
            <>
            <Hero />
            <div className="overflow-hidden border-y border-[#C6A15B] bg-[#F4E8D8] py-3 text-[#171717] shadow-[0_1px_8px_rgba(198,161,91,0.22)]" aria-label="Skincare and makeup highlights">
              <div className="flex w-max animate-marquee motion-reduce:animate-none" aria-hidden="true">
                <span className="shrink-0 px-8 text-xs font-semibold uppercase tracking-[0.3em] md:text-sm">
                  Skincare&nbsp; · &nbsp;Makeup&nbsp; · &nbsp;Your everyday glow&nbsp; ·
                </span>
                <span className="shrink-0 px-8 text-xs font-semibold uppercase tracking-[0.3em] md:text-sm">
                  Skincare&nbsp; · &nbsp;Makeup&nbsp; · &nbsp;Your everyday glow&nbsp; ·
                </span>
              </div>
            </div>
            <ProductGrid />
            <Lookbook />
            </>
          )}
        </main>
        {!isProfilePage && <Footer />}
        <CartDrawer />
        <LipstickCursor />
      </div>
    </CartProvider>
  )
}