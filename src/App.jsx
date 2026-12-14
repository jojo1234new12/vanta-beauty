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

export default function App() {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/'
  const category = pathname === '/skincare' ? 'skincare' : pathname === '/makeup' ? 'makeup' : null
  const isProfilePage = pathname === '/profile'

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