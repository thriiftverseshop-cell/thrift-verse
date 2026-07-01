'use client'

import { ArrowUpRight } from 'lucide-react'
import Image from 'next/image'

interface CategoryMeta {
  image: string
  tagline: string
}

/**
 * Curated imagery + taglines for the well-known categories. Any category that
 * isn't mapped (e.g. an admin-added one) falls back to FALLBACK so the
 * showcase always renders something attractive.
 */
const CATEGORY_META: Record<string, CategoryMeta> = {
  clothing: {
    image:
      'https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=800&q=80&auto=format&fit=crop',
    tagline: 'Vintage & preloved fits',
  },
  shoes: {
    image:
      'https://images.unsplash.com/photo-1460353581641-37baddab0fa2?w=800&q=80&auto=format&fit=crop',
    tagline: 'Sneakers, boots & heels',
  },
  accessories: {
    image:
      'https://images.unsplash.com/photo-1492707892479-7bc8d5a4ee93?w=800&q=80&auto=format&fit=crop',
    tagline: 'Finishing touches',
  },
  bags: {
    image:
      'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=800&q=80&auto=format&fit=crop',
    tagline: 'Totes, slings & purses',
  },
  jewelry: {
    image:
      'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=800&q=80&auto=format&fit=crop',
    tagline: 'Rare & dainty pieces',
  },
  'home & decor': {
    image:
      'https://images.unsplash.com/photo-1542272604-787c3835535d?w=800&q=80&auto=format&fit=crop',
    tagline: 'Cozy up your space',
  },
  electronics: {
    image:
      'https://images.unsplash.com/photo-1487222477894-8943e31ef7b2?w=800&q=80&auto=format&fit=crop',
    tagline: 'Retro tech & gadgets',
  },
  books: {
    image:
      'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&q=80&auto=format&fit=crop',
    tagline: 'Second-hand stories',
  },
}

const FALLBACK: CategoryMeta = {
  image:
    'https://images.unsplash.com/photo-1525507119028-ed4c629a60a3?w=800&q=80&auto=format&fit=crop',
  tagline: 'Discover unique finds',
}

export interface ShowcaseCategory {
  name: string
  /** Image managed in Supabase (categories.image_url). */
  image?: string | null
  /** Short tagline from Supabase (categories.description). */
  tagline?: string | null
}

interface CategoryShowcaseProps {
  categories: ShowcaseCategory[]
  onSelect: (category: string) => void
}

export default function CategoryShowcase({
  categories,
  onSelect,
}: CategoryShowcaseProps) {
  if (categories.length === 0) return null

  // Keep the showcase tidy — feature up to 8 categories.
  const featured = categories.slice(0, 8)

  return (
    <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 sm:pt-14 lg:px-8">
      <div className="mb-6 flex items-end justify-between gap-4 sm:mb-8">
        <div>
          <p className="text-secondary mb-1.5 font-sans text-[11px] font-semibold tracking-[0.22em] uppercase sm:text-xs">
            Find your aisle
          </p>
          <h2 className="font-heading text-primary text-2xl font-black tracking-tight sm:text-3xl">
            Shop by category
          </h2>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {featured.map((category, i) => {
          // Prefer the Supabase-managed image/description, then fall back to a
          // curated match by name, then to the generic fallback.
          const meta = CATEGORY_META[category.name.toLowerCase()] ?? FALLBACK
          const image = category.image || meta.image
          const tagline = category.tagline || meta.tagline
          return (
            <button
              key={category.name}
              onClick={() => onSelect(category.name)}
              style={{ animationDelay: `${Math.min(i, 7) * 50}ms` }}
              className="group animate-fade-up relative aspect-[4/5] cursor-pointer overflow-hidden rounded-2xl text-left shadow-[0_18px_40px_-28px_rgba(59,47,47,0.7)] transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-none sm:aspect-[3/4]"
            >
              <Image
                src={image}
                alt={category.name}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className="object-cover transition-transform duration-500 group-hover:scale-110"
              />
              {/* Dark base gradient for legibility */}
              <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-[#2B211C]/90 via-[#2B211C]/25 to-transparent"
              />
              {/* Warm hover wash */}
              <div
                aria-hidden
                className="from-secondary/35 absolute inset-0 bg-gradient-to-t to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              />

              {/* Hover arrow chip */}
              <span
                aria-hidden
                className="text-primary absolute top-3 right-3 inline-flex h-8 w-8 translate-y-1 items-center justify-center rounded-full bg-white/90 opacity-0 shadow-sm backdrop-blur-sm transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100"
              >
                <ArrowUpRight className="h-4 w-4" strokeWidth={2.5} />
              </span>

              <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4">
                <h3 className="font-heading text-base leading-tight font-bold text-white sm:text-lg">
                  {category.name}
                </h3>
                <p className="mt-0.5 line-clamp-1 font-sans text-[11px] text-white/75 sm:text-xs">
                  {tagline}
                </p>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}
