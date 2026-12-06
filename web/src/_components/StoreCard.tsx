'use client'

import type { CatalogueStore } from '@/lib/seo/catalogue-types'
import { getStorefrontUrl } from '@/utils/domainHelpers'
import FadeImage from '@/_components/common/FadeImage'
import VerifiedBadge from '@/_components/common/VerifiedBadge'
import { CATEGORY_ICONS, CATEGORY_TINTS } from '@/lib/category-icons'
import { ArrowUpRight, Shirt, ShoppingBag, Store, type LucideIcon } from 'lucide-react'
import Link from 'next/link'

// Shown behind the mosaic tiles, and in place of any the store has no photo for.
const TILE_TINTS = ['bg-tint-rose', 'bg-tint-sky', 'bg-tint-peach']
// What an empty tile shows when the store has no categories yet.
const FALLBACK_ICONS: LucideIcon[] = [Store, Shirt, ShoppingBag]

interface StoreCardProps {
  profile: CatalogueStore
  /** Cover photos of the store's listings for the mosaic; up to three used. */
  covers?: string[]
  itemCount?: number
  /** Where the store is; shown in place of the @handle when known. */
  location?: string | null
  /** What the store mostly sells (its top categories), as chips. */
  tags?: string[]
  /** The store has videos on Watch. */
  hasVideos?: boolean
  /** Something from the store was listed today. */
  newToday?: boolean
}

/**
 * A store in a grid: a big photo collage, the store's avatar overlapping its
 * bottom edge, then name, place, its top category and a Visit pill. One
 * layout at every width; only the sizes step up.
 */
const StoreCard = ({
  profile,
  covers = [],
  itemCount,
  location,
  tags = [],
  hasVideos = false,
  newToday = false,
}: StoreCardProps) => {
  const storefrontUrl = getStorefrontUrl(profile.store_username)
  const hasAvatar =
    profile.profile_image?.startsWith('http://') ||
    profile.profile_image?.startsWith('https://')
  const initials = profile.name
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()

  // A tile without a photo still says what the store sells: its category's
  // pastel and icon (top category in the big tile and the last one, the
  // second category in the middle), like the store cards in the design.
  const tileCategories = [tags[0], tags[1] ?? tags[0], tags[0]]
  const tiles = TILE_TINTS.map((fallbackTint, i) => {
    const category = tileCategories[i]
    return {
      tint: i === 1 && tags.length < 2 ? 'bg-[#F4F1EE]' : (category && CATEGORY_TINTS[category]) || fallbackTint,
      Icon: (category && CATEGORY_ICONS[category]) || FALLBACK_ICONS[i],
    }
  })

  const meta = [
    location || (profile.store_username && `@${profile.store_username}`),
    itemCount !== undefined && `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <article className="group flex flex-col">
      <div className="relative">
        <Link prefetch={false}
          href={storefrontUrl}
          tabIndex={-1}
          aria-hidden
          className="grid aspect-[3/2] grid-cols-[2fr_1fr] grid-rows-2 gap-1.5 overflow-hidden rounded-[22px] transition-[transform,box-shadow] duration-300 group-hover:-translate-y-[3px] group-hover:shadow-[0_18px_36px_-20px_rgba(51,37,34,0.45)] motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 sm:rounded-[28px]"
        >
          {tiles.map(({ tint, Icon }, i) => (
            <span
              key={i}
              className={`${tint} relative flex items-center justify-center ${i === 0 ? 'row-span-2' : ''}`}
            >
              {covers[i] ? (
                <FadeImage
                  src={covers[i]}
                  alt=""
                  className="object-cover"
                  sizes={i === 0 ? '(min-width: 640px) 280px, 66vw' : '(min-width: 640px) 140px, 33vw'}
                />
              ) : (
                <Icon
                  className={`text-primary/35 ${i === 0 ? 'h-11 w-11 sm:h-14 sm:w-14' : 'h-6 w-6 sm:h-[30px] sm:w-[30px]'}`}
                  strokeWidth={i === 0 ? 1.4 : 1.6}
                />
              )}
            </span>
          ))}
        </Link>
        {(newToday || hasVideos) && (
          <div className="pointer-events-none absolute top-3 left-3 flex gap-1.5">
            {newToday && (
              <span className="bg-deal text-surface rounded-full px-2.5 py-[5px] text-[11px] font-bold">
                New today
              </span>
            )}
            {hasVideos && (
              <span className="bg-surface text-primary inline-flex items-center gap-1 rounded-full py-[5px] pr-2.5 pl-2 text-[11px] font-bold">
                <svg width="9" height="9" viewBox="0 0 24 24" className="fill-primary" aria-hidden>
                  <path d="M8 5v14l11-7z" />
                </svg>
                Videos
              </span>
            )}
          </div>
        )}
      </div>

      <div className="flex items-start gap-3 px-0.5 sm:gap-3.5 sm:px-1">
        <span className="bg-surface border-border relative z-10 -mt-8 flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border shadow-[0_4px_14px_-6px_rgba(51,37,34,0.35)] sm:-mt-9 sm:h-[72px] sm:w-[72px] lg:-mt-10 lg:h-20 lg:w-20">
          {hasAvatar ? (
            <FadeImage src={profile.profile_image!} alt="" className="object-cover" sizes="80px" />
          ) : (
            <span
              aria-hidden
              className="font-heading text-xl font-extrabold tracking-[-0.02em] text-[#A8693A] sm:text-[22px] lg:text-2xl"
            >
              {initials}
            </span>
          )}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-2.5 sm:pt-3">
          <div className="flex min-w-0 items-center gap-1.5">
            <Link prefetch={false}
              href={storefrontUrl}
              className="text-primary truncate text-[17px] font-extrabold tracking-[-0.01em] sm:text-lg lg:text-xl"
            >
              {profile.name}
            </Link>
            {profile.is_verified && <VerifiedBadge className="h-[18px] w-[18px] shrink-0 lg:h-5 lg:w-5" />}
          </div>
          {meta && <span className="text-muted truncate text-sm lg:text-[15px]">{meta}</span>}
          {tags[0] && (
            <span className="bg-fill mt-2 inline-flex h-[30px] w-fit items-center rounded-full px-3 text-[13px] font-semibold sm:h-8 sm:px-3.5 sm:text-sm">
              {tags[0]}
            </span>
          )}
        </div>
        <Link prefetch={false}
          href={storefrontUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Visit ${profile.name} (opens in a new tab)`}
          className="bg-fill text-primary mt-2.5 flex h-11 shrink-0 items-center gap-1 rounded-full px-4 text-[15px] font-bold transition-colors hover:bg-[#E2DEDA] sm:mt-3.5 sm:gap-1.5 sm:px-[18px] lg:h-12 lg:px-5 lg:text-base"
        >
          Visit
          <ArrowUpRight className="h-4 w-4 lg:h-[18px] lg:w-[18px]" strokeWidth={2.4} aria-hidden />
        </Link>
      </div>
    </article>
  )
}

export default StoreCard

/** Placeholder in the shape of a StoreCard: collage, avatar, name, Visit. */
export function StoreCardSkeleton() {
  return (
    <div aria-hidden className="flex flex-col">
      <div className="grid aspect-[3/2] grid-cols-[2fr_1fr] grid-rows-2 gap-1.5 overflow-hidden rounded-[22px] sm:rounded-[28px]">
        <span className="bg-fill row-span-2 block animate-pulse" />
        <span className="bg-fill block animate-pulse" />
        <span className="bg-fill block animate-pulse" />
      </div>
      <div className="flex items-start gap-3 px-0.5 sm:gap-3.5 sm:px-1">
        <span className="bg-fill border-surface -mt-8 block h-16 w-16 shrink-0 animate-pulse rounded-full border-[3px] sm:-mt-9 sm:h-[72px] sm:w-[72px] lg:-mt-10 lg:h-20 lg:w-20" />
        <div className="flex min-w-0 flex-1 flex-col gap-2 pt-3">
          <span className="bg-fill block h-4 w-3/5 animate-pulse rounded-full" />
          <span className="bg-fill block h-3 w-2/5 animate-pulse rounded-full" />
        </div>
        <span className="bg-fill mt-2.5 block h-11 w-[78px] shrink-0 animate-pulse rounded-full sm:mt-3.5 lg:h-12" />
      </div>
    </div>
  )
}
