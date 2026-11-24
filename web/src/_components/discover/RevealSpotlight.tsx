'use client'

import type { CatalogueProduct } from '@/lib/seo/catalogue-types'
import { formatProductPrice } from '@/utils/formatPrice'
import { ChevronRight, Crown } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import ProductCard from '../ProductCard'

interface RevealSpotlightProps {
  products: CatalogueProduct[]
}

/**
 * Reveal Option C - spotlight the single best match as a hero, then show the
 * rest of the matches in a grid below.
 */
export default function RevealSpotlight({ products }: RevealSpotlightProps) {
  const [top, ...rest] = products
  if (!top) return null

  const currency = top.store?.currency || 'USD'

  return (
    <div>
      {/* Hero top match */}
      <Link
        href={`/product/${top.id}`}
        className="group animate-fade-up border-border/60 bg-surface relative grid overflow-hidden rounded-3xl border shadow-[0_24px_50px_-30px_rgba(59,47,47,0.6)] sm:grid-cols-2"
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-neutral-100 sm:aspect-auto sm:min-h-[340px]">
          {top.cover_image ? (
            <Image
              src={top.cover_image}
              alt={top.title}
              fill
              sizes="(max-width: 640px) 100vw, 50vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-neutral-400">
              No image
            </div>
          )}
          <span className="border-secondary/50 bg-primary/80 text-secondary absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-sans text-[11px] font-bold tracking-wide uppercase backdrop-blur-md">
            <Crown className="h-3.5 w-3.5" strokeWidth={2.4} />
            Your top match
          </span>
        </div>

        <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
          {top.category && (
            <span className="text-primary/50 mb-2 font-sans text-[11px] font-semibold tracking-[0.18em] uppercase">
              {top.category}
            </span>
          )}
          <h3 className="font-heading text-primary text-xl leading-tight font-bold tracking-tight sm:text-2xl lg:text-3xl">
            {top.title}
          </h3>
          {top.store?.name && (
            <p className="text-primary/55 mt-1.5 font-sans text-sm">
              from {top.store.name}
            </p>
          )}
          <p className="font-heading text-primary mt-4 text-2xl font-black sm:text-3xl">
            {formatProductPrice(top.price, currency)}
          </p>
          <span className="bg-primary text-surface group-hover:bg-primary/90 mt-6 inline-flex w-fit items-center gap-2 rounded-full px-6 py-3 font-sans text-sm font-bold tracking-wide shadow-sm transition-colors duration-200">
            View this find
            <ChevronRight
              className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5"
              strokeWidth={2.5}
            />
          </span>
        </div>
      </Link>

      {/* Rest of matches */}
      {rest.length > 0 && (
        <div className="mt-10 sm:mt-12">
          <h4 className="font-heading text-primary mb-5 text-lg font-bold tracking-tight sm:mb-6 sm:text-xl">
            More you&apos;ll love
          </h4>
          <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
            {rest.map((product, i) => (
              <div
                key={product.id}
                className="animate-fade-up"
                style={{ animationDelay: `${Math.min(i, 11) * 50}ms` }}
              >
                <ProductCard
                  product={product}
                  currency={product.store?.currency || 'USD'}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
