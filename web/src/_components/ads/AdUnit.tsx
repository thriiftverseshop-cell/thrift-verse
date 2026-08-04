'use client'

import { ADSENSE_CLIENT_ID } from '@/lib/constants/adsense'
import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

declare global {
  interface Window {
    adsbygoogle?: unknown[]
  }
}

interface AdUnitProps {
  /** Ad unit slot ID from the AdSense dashboard (the `data-ad-slot` value). */
  slot: string
  /** Ad shape. `auto` + responsive is the safe default for fluid layouts. */
  format?: 'auto' | 'fluid' | 'rectangle' | 'horizontal' | 'vertical'
  /** Set false to lock the unit to the width given by `style`. */
  responsive?: boolean
  className?: string
  style?: React.CSSProperties
}

export default function AdUnit({
  slot,
  format = 'auto',
  responsive = true,
  className = '',
  style,
}: AdUnitProps) {
  const pathname = usePathname()
  const pushed = useRef(false)

  useEffect(() => {
    // Client-side navigation remounts this with a fresh <ins>, so the push has
    // to run again — but only once per mount, or AdSense throws
    // "All ads in this slot already have ads in them".
    if (pushed.current) return

    try {
      ;(window.adsbygoogle = window.adsbygoogle || []).push({})
      pushed.current = true
    } catch {
      // Blocked by an ad blocker or the loader never arrived. Nothing to do —
      // the slot just stays empty.
    }
  }, [pathname])

  return (
    <ins
      // Keying by pathname forces a new element per route so the effect above
      // never targets an <ins> AdSense has already filled.
      key={pathname}
      className={`adsbygoogle block ${className}`}
      style={style ?? { display: 'block' }}
      data-ad-client={ADSENSE_CLIENT_ID}
      data-ad-slot={slot}
      data-ad-format={format}
      data-full-width-responsive={responsive ? 'true' : 'false'}
    />
  )
}
