'use client'

import { BLUR_DATA_URL } from '@/utils/imagePlaceholder'
import { ChevronLeft, ChevronRight, Coins } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'

interface HeroSlide {
  image: string
  eyebrow: string
  title: string
  highlight: string
  description: string
  cta: string
  /** When set, the CTA links here; otherwise it scrolls to the results grid. */
  href?: string
  /** Optional bonus pill rendered above the headline (e.g. the coin offer). */
  badge?: string
}

const REGISTER_HREF = '/start-selling'

const SLIDES: HeroSlide[] = [
  {
    image:
      'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=1280&q=70&auto=format&fit=crop',
    badge: '200 Thrift Coins on sign-up',
    eyebrow: 'Welcome gift',
    title: 'Join today, get',
    highlight: '200 Thrift Coins',
    description:
      'New here? Create your account on the Thriftverse app and we drop 200 Thrift Coins in your wallet, your onboarding bonus to spend on preloved finds.',
    cta: 'Claim your coins',
    href: REGISTER_HREF,
  },
  {
    image:
      'https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=1280&q=70&auto=format&fit=crop',
    eyebrow: 'Sell & earn',
    title: 'Turn your closet',
    highlight: 'into cash',
    description:
      'List your preloved pieces in minutes and start earning. We handle eSewa payouts, NCM shipping, and orders, so you just curate.',
    cta: 'Get registered now',
    href: REGISTER_HREF,
  },
  {
    image:
      'https://images.unsplash.com/photo-1487222477894-8943e31ef7b2?w=1280&q=70&auto=format&fit=crop',
    eyebrow: 'New finds, every day',
    title: 'Vintage finds,',
    highlight: 'thrift prices',
    description:
      'One-of-a-kind vintage and secondhand pieces, clothing, jewelry, shoes, retro tech and more, from independent thrift stores, curated, verified, and ready to ship.',
    cta: 'Start browsing',
  },
]

const AUTOPLAY_MS = 6000

interface HeroCarouselProps {
  onShopNow: () => void
}

export default function HeroCarousel({ onShopNow }: HeroCarouselProps) {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const touchStartX = useRef<number | null>(null)

  const go = useCallback((dir: number) => {
    setActive((prev) => (prev + dir + SLIDES.length) % SLIDES.length)
  }, [])

  const goTo = useCallback((index: number) => setActive(index), [])

  useEffect(() => {
    if (paused) return
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) return

    const id = window.setInterval(() => {
      setActive((prev) => (prev + 1) % SLIDES.length)
    }, AUTOPLAY_MS)
    return () => window.clearInterval(id)
  }, [paused, active])

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX
  }
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return
    const delta = e.changedTouches[0].clientX - touchStartX.current
    if (Math.abs(delta) > 48) go(delta < 0 ? 1 : -1)
    touchStartX.current = null
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured thrift collections"
      className="relative mx-auto mt-4 max-w-6xl px-4 sm:mt-6 sm:px-6 lg:px-8"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        className="group relative h-[360px] overflow-hidden rounded-[26px] sm:h-[420px] lg:h-[480px]"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {/* Slides */}
        {SLIDES.map((slide, i) => {
          const isActive = i === active
          return (
            <div
              key={slide.image}
              aria-hidden={!isActive}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                isActive ? 'opacity-100' : 'pointer-events-none opacity-0'
              }`}
            >
              <Image
                src={slide.image}
                alt={`${slide.title} ${slide.highlight}`}
                fill
                priority={i === 0}
                placeholder="blur"
                blurDataURL={BLUR_DATA_URL}
                sizes="(max-width: 1024px) 100vw, 1152px"
                className={`object-cover transition-transform duration-[6000ms] ease-out ${
                  isActive ? 'scale-110' : 'scale-100'
                }`}
              />
              {/* Warm readability gradient */}
              <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-r from-[#2B211C]/92 via-[#2B211C]/55 to-transparent"
              />
              <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-[#2B211C]/70 via-transparent to-transparent"
              />
            </div>
          )
        })}

        {/* Copy - tied to active slide */}
        <div className="relative flex h-full items-center">
          <div className="max-w-xl px-6 sm:px-10 lg:px-14">
            {SLIDES.map(
              (slide, i) =>
                i === active && (
                  <div key={slide.image} className="animate-fade-up">
                    {slide.badge && (
                      <span className="border-secondary/60 bg-secondary/20 text-secondary mb-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-sans text-[11px] font-bold tracking-wide backdrop-blur-sm sm:text-xs">
                        <Coins className="h-3.5 w-3.5" strokeWidth={2.5} />
                        {slide.badge}
                      </span>
                    )}
                    {!slide.badge && (
                      <span className="border-secondary/40 bg-white/10 text-secondary flex w-fit items-center gap-1.5 rounded-full border px-3 py-1 font-sans text-[11px] font-semibold tracking-[0.18em] uppercase backdrop-blur-sm sm:text-xs">
                        {slide.eyebrow}
                      </span>
                    )}
                    {/* h2, not h1: this is a promo carousel that renders one
                        heading per slide, and it sits under the page's real h1.
                        As h1 it produced several competing top-level headings on
                        the homepage. */}
                    <h2 className="font-heading mt-4 text-3xl leading-[1.05] font-black tracking-tight text-white sm:mt-5 sm:text-5xl lg:text-6xl">
                      {slide.title}{' '}
                      <span className="text-secondary block sm:inline">
                        {slide.highlight}
                      </span>
                    </h2>
                    <p className="mt-3 max-w-md font-sans text-sm leading-relaxed text-white/85 sm:mt-4 sm:text-base">
                      {slide.description}
                    </p>
                    {slide.href ? (
                      <Link prefetch={false}
                        href={slide.href}
                        className="group/cta bg-secondary text-primary hover:bg-secondary/90 relative mt-6 inline-flex cursor-pointer items-center gap-2 overflow-hidden rounded-full px-6 py-3 font-sans text-sm font-bold tracking-wide shadow-[0_12px_30px_-10px_rgba(212,163,115,0.8)] transition-colors duration-200 sm:mt-7"
                      >
                        <CtaSheen />
                        <span className="relative">{slide.cta}</span>
                        <ChevronRight
                          className="relative h-4 w-4 transition-transform duration-300 group-hover/cta:translate-x-0.5"
                          strokeWidth={2.5}
                        />
                      </Link>
                    ) : (
                      <button
                        onClick={onShopNow}
                        className="group/cta bg-secondary text-primary hover:bg-secondary/90 relative mt-6 inline-flex cursor-pointer items-center gap-2 overflow-hidden rounded-full px-6 py-3 font-sans text-sm font-bold tracking-wide shadow-[0_12px_30px_-10px_rgba(212,163,115,0.8)] transition-colors duration-200 sm:mt-7"
                      >
                        <CtaSheen />
                        <span className="relative">{slide.cta}</span>
                        <ChevronRight
                          className="relative h-4 w-4 transition-transform duration-300 group-hover/cta:translate-x-0.5"
                          strokeWidth={2.5}
                        />
                      </button>
                    )}
                  </div>
                )
            )}
          </div>
        </div>

        {/* Prev / Next arrows */}
        <button
          type="button"
          aria-label="Previous slide"
          onClick={() => go(-1)}
          className="absolute top-1/2 left-3 z-10 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-white/15 text-white opacity-0 backdrop-blur-md transition-all duration-300 hover:bg-white/30 focus-visible:opacity-100 focus-visible:outline-none group-hover:opacity-100 sm:flex sm:left-5"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2.5} />
        </button>
        <button
          type="button"
          aria-label="Next slide"
          onClick={() => go(1)}
          className="absolute top-1/2 right-3 z-10 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-white/15 text-white opacity-0 backdrop-blur-md transition-all duration-300 hover:bg-white/30 focus-visible:opacity-100 focus-visible:outline-none group-hover:opacity-100 sm:flex sm:right-5"
        >
          <ChevronRight className="h-5 w-5" strokeWidth={2.5} />
        </button>

        {/* Dots */}
        <div className="absolute bottom-5 left-6 z-10 flex items-center gap-2 sm:left-10 lg:left-14">
          {SLIDES.map((slide, i) => (
            <button
              key={slide.image}
              type="button"
              aria-label={`Go to slide ${i + 1}`}
              aria-current={i === active}
              onClick={() => goTo(i)}
              className={`h-1.5 cursor-pointer rounded-full transition-all duration-300 focus-visible:outline-none ${
                i === active
                  ? 'bg-secondary w-7'
                  : 'w-2.5 bg-white/45 hover:bg-white/70'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

/** Diagonal light sweep shared by the hero CTAs. */
function CtaSheen() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 -translate-x-full group-hover/cta:translate-x-full"
      style={{ transition: 'transform 900ms cubic-bezier(0.22, 1, 0.36, 1)' }}
    >
      <span className="absolute inset-y-0 left-0 w-1/3 bg-white/40 blur-md" />
    </span>
  )
}
