/**
 * Footer — leafy dark backdrop with brand wordmark, links and socials.
 */

export default function Footer() {
  return (
    <footer className="footer-background border-t border-white/15 pt-14 pb-10 text-white">
      <div className="container-wide px-6 md:px-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-12">
          <div>
            <div className="flex items-center gap-2 mb-6">
              <div className="w-7 h-7 rounded-full bg-lime flex items-center justify-center shadow-sm shadow-[#244C3B]/20">
                <span className="text-[8px] font-display font-bold tracking-tighter text-white">V</span>
              </div>
              <span className="font-display font-semibold text-base tracking-tight text-white">VANTA</span>
            </div>
            <p className="text-white/75 text-sm leading-relaxed max-w-xs">
              Everyday skincare and beauty favourites, thoughtfully picked to help you glow your way.
            </p>
          </div>
          <div className="hidden md:block flex-1 grid grid-cols-2 gap-6">
            <div className="space-y-2">
              <a href="/#products" className="block text-sm text-white/75 hover:text-white transition-colors">Beauty Edit</a>
              <a href="/skincare" className="block text-sm text-white/75 hover:text-white transition-colors">Skin Care</a>
              <a href="/makeup" className="block text-sm text-white/75 hover:text-white transition-colors">Makeup</a>
              <a href="/#lookbook" className="block text-sm text-white/75 hover:text-white transition-colors">Lookbook</a>
            </div>
            <div className="space-y-2">
              <a href="#" className="block text-sm text-white/75 hover:text-white transition-colors">Shipping</a>
              <a href="#" className="block text-sm text-white/75 hover:text-white transition-colors">Returns</a>
              <a href="#" className="block text-sm text-white/75 hover:text-white transition-colors">Privacy</a>
              <a href="#" className="block text-sm text-white/75 hover:text-white transition-colors">Terms</a>
            </div>
          </div>
        </div>
        <div className="border-t border-white/20 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-white/75">© {new Date().getFullYear()} VANTA. All rights reserved.</p>
          <div className="flex gap-4">
            <a
              href="https://www.instagram.com/"
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/15 text-white transition-colors hover:bg-white hover:text-lime"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="18" cy="6" r="1" fill="currentColor" stroke="none" />
              </svg>
            </a>
            <a
              href="https://www.snapchat.com/"
              target="_blank"
              rel="noreferrer"
              aria-label="Snapchat"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/15 text-white transition-colors hover:bg-white hover:text-lime"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3a7 7 0 0 0-7 7v3c0 .8-.6 1.4-1.4 1.4.6.8 1.4 1.2 2.4 1.3.7 1.6 2.2 2.3 3.5 2.3 1.1 0 1.7 1 2.5 1s1.4-1 2.5-1c1.3 0 2.8-.7 3.5-2.3 1-.1 1.8-.5 2.4-1.3-.8 0-1.4-.6-1.4-1.4v-3a7 7 0 0 0-7-7Z" />
                <path d="M9.5 10h.01M14.5 10h.01" />
              </svg>
            </a>
            <a
              href="https://www.facebook.com/"
              target="_blank"
              rel="noreferrer"
              aria-label="Facebook"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/15 text-white transition-colors hover:bg-white hover:text-lime"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M13.5 21v-8h2.7l.4-3.1h-3.1V8c0-.9.3-1.5 1.6-1.5h1.7V3.7c-.3 0-1.4-.1-2.6-.1-2.6 0-4.3 1.6-4.3 4.5v1.8H7v3.1h2.9v8h3.6Z" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}