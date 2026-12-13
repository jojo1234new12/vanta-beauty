import { useState } from 'react'

/**
 * FashionImage — placeholder fashion image with a gradient fallback.
 * Unsplash images load directly; if any image fails (network/offline), we render
 * an intentional gradient placeholder so the UI never breaks.
 */
export function FashionImage({ src, alt, className = '', imgClassName = '', style }) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div className={`w-full h-full rounded-xl overflow-hidden relative bg-gradient-to-br from-[#E7EEE8] to-[#F5E9E3] border border-[#E5EAE5] ${className}`}>
        <div className="absolute inset-0 flex items-center justify-center opacity-60">
          <span className="text-xs font-body tracking-widest uppercase text-smoke">
            {alt || 'IMAGE'}
          </span>
        </div>
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      className={`block w-full h-full object-cover ${imgClassName}`}
      style={style}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  )
}

export default FashionImage