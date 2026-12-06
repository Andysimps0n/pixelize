import { useEffect, useRef } from 'react'
import site from '../../site.config.js'

const { client, slot } = site.adsense

// One responsive AdSense display unit in a box of reserved height, so the page
// doesn't jump when the ad loads. The AdSense script itself is added to <head>
// at build time (see vite.config.js).
// Dev server: a dashed placeholder. Build without a client or slot: nothing.
export default function AdSlot() {
  const pushed = useRef(false)
  const live = client && slot && !import.meta.env.DEV

  useEffect(() => {
    // StrictMode runs effects twice; AdSense throws if one <ins> is pushed twice.
    if (!live || pushed.current) return
    pushed.current = true
    try {
      ;(window.adsbygoogle = window.adsbygoogle || []).push({})
    } catch {
      // Ad blocked or script missing: leave the empty box.
    }
  }, [live])

  if (import.meta.env.DEV) {
    return (
      <aside className="ad ad-placeholder" aria-label="Advertisement">
        Ad slot
      </aside>
    )
  }
  if (!live) return null

  return (
    <aside className="ad" aria-label="Advertisement">
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={client}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  )
}
