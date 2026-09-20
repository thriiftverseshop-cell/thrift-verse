'use client'

import type { CatalogueProduct } from '@/lib/seo/catalogue-types'
import { Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import ProductCard from '../ProductCard'

interface RevealCascadeProps {
  products: CatalogueProduct[]
}

/**
 * Reveal Option A - a brief "finding your matches…" beat, then the count and a
 * cascading grid of matched products.
 */
export default function RevealCascade({ products }: RevealCascadeProps) {
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const id = window.setTimeout(() => setRevealed(true), reduceMotion ? 0 : 1100)
    return () => window.clearTimeout(id)
  }, [])

  if (!revealed) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center sm:py-20">
        <span className="border-secondary/40 bg-secondary/10 text-secondary animate-soft-pulse mb-5 inline-flex h-16 w-16 items-center justify-center rounded-full border">
          <Sparkles className="h-7 w-7" strokeWidth={1.8} />
        </span>
        <p className="font-heading text-primary text-lg font-bold tracking-tight sm:text-xl">
          Finding your matches
          <span className="animate-soft-pulse">…</span>
        </p>
        <p className="text-primary/55 mt-1 font-sans text-sm">
          Curating preloved pieces for you
        </p>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-6 text-center sm:mb-8">
        <h3 className="font-heading text-primary text-2xl font-black tracking-tight sm:text-3xl">
          <span className="text-secondary">{products.length}</span>{' '}
          {products.length === 1 ? 'match' : 'matches'} for you
        </h3>
        <p className="text-primary/55 mt-1 font-sans text-sm">
          Handpicked from your criteria
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
        {products.map((product, i) => (
          <div
            key={product.id}
            className="animate-fade-up"
            style={{ animationDelay: `${Math.min(i, 11) * 60}ms` }}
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
