import Image from 'next/image'
import Link from 'next/link'

/**
 * Stripped-back navbar for the relief drive, in place of the site Header.
 *
 * No nav links, no search, no cart, no "Start selling" CTA: a donor part-way
 * through packing a box should have nothing to click that takes them off this
 * page. Same reasoning as FounderCircleNavbar.
 *
 * The logo still links home. That is the escape hatch every page needs, not a
 * navigation item, and it is the one thing people look for when they want to
 * know who is asking them for something.
 *
 * Renders on bg-primary so it merges into the top of ReliefHero rather than
 * sitting as a separate light band above it.
 */
export default function ReliefNavbar() {
  return (
    <header className="relative z-50 bg-primary">
      <div className="mx-auto flex h-16 max-w-4xl items-center gap-3 px-4 sm:h-20 sm:px-6 lg:px-8">
        <Link href="/" aria-label="Thriftverse home" className="flex flex-shrink-0 items-center">
          <Image
            src="/images/horizontal-logo.png"
            alt="Thriftverse"
            height={40}
            width={142}
            priority
            className="object-contain"
          />
        </Link>

        <div className="hidden h-4 w-px bg-surface/15 sm:block" />

        <span className="hidden text-xs font-semibold tracking-[0.18em] text-secondary uppercase sm:inline">
          Relief Drive
        </span>
      </div>
    </header>
  )
}
