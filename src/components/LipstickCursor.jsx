import { useEffect, useRef } from 'react'

export default function LipstickCursor() {
  const cursorRef = useRef(null)

  useEffect(() => {
    const cursor = cursorRef.current
    if (!cursor) return undefined

    function onPointerMove(event) {
      if (event.pointerType !== 'mouse') return
      cursor.style.transform = `translate3d(${event.clientX - 8}px, ${event.clientY - 5}px, 0)`
      cursor.style.opacity = '1'
    }

    function onPointerLeave() {
      cursor.style.opacity = '0'
    }

    window.addEventListener('pointermove', onPointerMove)
    document.documentElement.addEventListener('pointerleave', onPointerLeave)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      document.documentElement.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [])

  return (
    <img
      ref={cursorRef}
      src="/lipstick-cursor.svg"
      alt=""
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[100] h-8 w-8 opacity-0 will-change-transform"
    />
  )
}
