'use client'

import type { CatalogueStore } from '@/lib/seo/catalogue-types'
import { getStorefrontUrl } from '@/utils/domainHelpers'
import FadeImage from '@/_components/common/FadeImage'
import VerifiedBadge from '@/_components/common/VerifiedBadge'
import { ArrowUpRight } from 'lucide-react'
import Link from 'next/link'

// Shown behind the mosaic tiles, and in place of any the store has no photo for.
const TILE_TINTS = ['bg-tint-rose', 'bg-tint-sky', 'bg-tint-peach']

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
 * A store in a grid. From `sm` up it leads with a big photo mosaic; on a phone
 * the store's name comes first and its photos sit in a row underneath.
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

  const meta = [
    location || (profile.store_username && `@${profile.store_username}`),
    itemCount !== undefined && `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`,
  ]
    .filter(Boolean)
    .join(' · ')
  // Phones have no room for chips, so the top tag joins the meta line.
  const phoneMeta = [meta, tags[0]]
    .filter(Boolean)
    .join(' · ')

  const avatar = (className: string) => (
    <span className={`bg-tint-slate relative block shrink-0 overflow-hidden rounded-full ${className}`}>
      {hasAvatar && (
        <FadeImage src={profile.profile_image!} alt="" className="object-cover" sizes="52px" />
      )}
    </span>
  )

  const name = (
    <>
      <Link prefetch={false} href={storefrontUrl} className="text-primary font-extrabold">
        {profile.name}
      </Link>
      {profile.is_verified && <VerifiedBadge className="ml-1 h-4 w-4 align-[-3px]" />}
    </>
  )

  return (
    <article>
      <Link prefetch={false}
        href={storefrontUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="border-border flex flex-col gap-2.5 rounded-[22px] border p-3 sm:hidden"
      >
        <span className="flex items-center gap-2.5">
          {avatar('h-11 w-11')}
          <span className="min-w-0 flex-1">
            <b className="text-[15px]">{profile.name}</b>
            {profile.is_verified && <VerifiedBadge className="ml-1 h-3.5 w-3.5 align-[-2px]" />}
            {phoneMeta && <span className="text-muted block truncate text-xs">{phoneMeta}</span>}
          </span>
          <span className="bg-fill flex h-9 shrink-0 items-center gap-1 rounded-full px-3.5 text-xs font-bold">
            Visit
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden />
          </span>
        </span>
        <span className="grid grid-cols-3 gap-1">
          {TILE_TINTS.map((tint, i) => (
            <span
              key={tint}
              className={`${tint} relative block aspect-square overflow-hidden ${
                i === 0 ? 'rounded-l-xl rounded-r' : i === 2 ? 'rounded-l rounded-r-xl' : 'rounded'
              }`}
            >
              {covers[i] && (
                <FadeImage src={covers[i]} alt="" className="object-cover" sizes="33vw" />
              )}
            </span>
          ))}
        </span>
      </Link>

      <div className="hidden flex-col gap-3 sm:flex">
        <Link prefetch={false}
          href={storefrontUrl}
          tabIndex={-1}
          aria-hidden
          className="relative grid h-[220px] grid-cols-[2fr_1fr] grid-rows-2 gap-1 overflow-hidden rounded-3xl"
        >
          {newToday && (
            <span className="bg-primary text-surface absolute top-2.5 left-2.5 z-10 rounded-full px-2.5 py-[5px] text-xs font-bold">
              New items today
            </span>
          )}
          {hasVideos && (
            <span className="bg-surface text-primary absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-[5px] rounded-full py-[5px] pr-2.5 pl-2 text-xs font-bold">
              <svg width="10" height="10" viewBox="0 0 24 24" className="fill-primary" aria-hidden>
                <path d="M8 5v14l11-7z" />
              </svg>
              Videos
            </span>
          )}
          {TILE_TINTS.map((tint, i) => (
            <span key={tint} className={`${tint} relative block ${i === 0 ? 'row-span-2' : ''}`}>
              {covers[i] && (
                <FadeImage
                  src={covers[i]}
                  alt=""
                  className="object-cover"
                  sizes={i === 0 ? '260px' : '130px'}
                />
              )}
            </span>
          ))}
        </Link>

        <div className="flex items-start gap-3 px-1">
          {avatar('border-surface ring-border -mt-[30px] h-[52px] w-[52px] border-[3px] ring-1')}
          <div className="min-w-0 flex-1">
            {name}
            {meta && <div className="text-muted mt-0.5 truncate text-[13px]">{meta}</div>}
            {tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span key={tag} className="bg-fill rounded-full px-2.5 py-1 text-xs font-semibold">
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
          <Link prefetch={false}
            href={storefrontUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Visit ${profile.name} (opens in a new tab)`}
            className="bg-fill text-primary hover:bg-primary/10 flex h-10 shrink-0 items-center gap-1 rounded-full px-4 text-[13px] font-bold transition-colors"
          >
            Visit
            <ArrowUpRight className="h-4 w-4" strokeWidth={2.4} aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  )
}

export default StoreCard

/** Placeholder in the shape of a StoreCard: mosaic, avatar, name, Visit. */
export function StoreCardSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      <div className="grid h-[220px] grid-cols-[2fr_1fr] grid-rows-2 gap-1 overflow-hidden rounded-3xl">
        <span className="bg-fill row-span-2 block animate-pulse" />
        <span className="bg-fill block animate-pulse" />
        <span className="bg-fill block animate-pulse" />
      </div>
      <div className="flex items-start gap-3 px-1">
        <span className="bg-fill border-surface -mt-[30px] block h-[52px] w-[52px] shrink-0 animate-pulse rounded-full border-[3px]" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 pt-1">
          <span className="bg-fill block h-4 w-3/5 animate-pulse rounded-full" />
          <span className="bg-fill block h-3 w-2/5 animate-pulse rounded-full" />
        </div>
        <span className="bg-fill block h-10 w-[68px] shrink-0 animate-pulse rounded-full" />
      </div>
    </div>
  )
}
