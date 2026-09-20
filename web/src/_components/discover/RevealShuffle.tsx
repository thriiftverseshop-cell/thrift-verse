'use client'

import type { CatalogueProduct } from '@/lib/seo/catalogue-types'
import Image from 'next/image'
import { useEffect, useMemo, useState } from 'react'
import ProductCard from '../ProductCard'

interface RevealShuffleProps {
  products: CatalogueProduct[]
}

const SPIN_MS = 1500
const TICK_MS = 90
const MAX_SPIN_TILES = 12

/**
 * Reveal Option B - a slot-machine shuffle. Tiles rapidly cycle through the
 * matched cover images, then lock onto the real product cards.
 */
export default function RevealShuffle({ products }: RevealShuffleProps) {
  const [spinning, setSpinning] = useState(true)
  const [tick, setTick] = useState(0)

  const pool = useMemo(
    () => products.map((p) => p.cover_image).filter(Boolean) as string[],
    [products]
  )

  const spinCount = Math.min(products.length, MAX_SPIN_TILES)

  useEffect(() => {
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion || pool.length === 0) {
      const id = window.setTimeout(() => setSpinning(false), 0)
      return () => window.clearTimeout(id)
    }
    const interval = window.setInterval(() => setTick((t) => t + 1), TICK_MS)
    const stop = window.setTimeout(() => setSpinning(false), SPIN_MS)
    return () => {
      window.clearInterval(interval)
      window.clearTimeout(stop)
    }
  }, [pool.length])

  if (spinning) {
    return (
      <div>
        <p className="text-primary/60 mb-6 text-center font-sans text-sm font-semibold tracking-wide">
          Shuffling the rack
          <span className="animate-soft-pulse">…</span>
        </p>
        <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: spinCount }).map((_, i) => {
            const src = pool[(tick + i * 2) % pool.length]
            return (
              <div
                key={i}
                className="relative aspect-square overflow-hidden rounded-xl bg-neutral-100 shadow-sm sm:aspect-[5/4] sm:rounded-2xl"
              >
                {src && (
                  <Image
                    src={src}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    className="scale-110 object-cover opacity-80 blur-[1px]"
                  />
                )}
                <div
                  aria-hidden
                  className="from-secondary/20 absolute inset-0 bg-linear-to-t to-transparent"
                />
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div>
      <h3 className="font-heading text-primary mb-6 text-center text-2xl font-black tracking-tight sm:text-3xl">
        Locked in <span className="text-secondary">{products.length}</span>{' '}
        {products.length === 1 ? 'find' : 'finds'}
      </h3>
      <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
        {products.map((product, i) => (
          <div
            key={product.id}
            className="animate-fade-up"
            style={{ animationDelay: `${Math.min(i, 11) * 45}ms` }}
          >
            <ProductCard
              product={product}
              currency={product.store?.currency || 'USD'}
            />
          </div>
        ))}
      </div>
    </div>
  )
}
