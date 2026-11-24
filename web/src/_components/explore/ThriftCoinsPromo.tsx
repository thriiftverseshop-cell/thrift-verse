'use client'

import { BLUR_DATA_URL } from '@/utils/imagePlaceholder'
import { ChevronRight, BadgePercent, Coins, Smartphone } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'

const MODEL_IMAGE =
  'https://images.pexels.com/photos/19965553/pexels-photo-19965553.jpeg?auto=compress&cs=tinysrgb&w=1000'

const perks = [
  { Icon: Coins, label: '200 coins free', sub: 'Straight to your wallet' },
  { Icon: Smartphone, label: 'Sign up in app', sub: 'Takes under a minute' },
  { Icon: BadgePercent, label: 'Spend on finds', sub: 'Save on your first haul' },
]

/**
 * First-onboarding promotion - gives shoppers 200 Thrift Coins for signing up,
 * and nudges sellers to register. The CTA points at /start-selling (the app
 * download + registration page).
 */
export default function ThriftCoinsPromo() {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 sm:pt-14 lg:px-8">
      <div className="from-primary via-primary to-primary/90 relative overflow-hidden rounded-3xl bg-linear-to-br">
        {/* Ambient glows + grain to match the seller CTA language */}
        <div
          aria-hidden
          className="animate-float-slow from-secondary/25 pointer-events-none absolute -top-24 -right-16 h-56 w-56 rounded-full bg-linear-to-br to-transparent blur-3xl"
        />
        <div
          aria-hidden
          className="animate-float-slow from-accent-2/20 pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-linear-to-tr to-transparent blur-3xl"
          style={{ animationDelay: '-3s' }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.05] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:18px_18px]"
        />

        <div className="relative grid gap-0 sm:grid-cols-[0.85fr_1.15fr] sm:items-stretch">
          {/* Model image panel */}
          <div className="relative h-60 overflow-hidden sm:h-auto sm:min-h-[420px]">
            <Image
              src={MODEL_IMAGE}
              alt="Thriftverse shopper styling a preloved denim jacket"
              fill
              loading="lazy"
              placeholder="blur"
              blurDataURL={BLUR_DATA_URL}
              sizes="(max-width: 640px) 100vw, 40vw"
              className="object-cover object-top"
            />
            {/* Blend the image into the dark card */}
            <div
              aria-hidden
              className="from-primary absolute inset-0 bg-gradient-to-t to-transparent sm:bg-gradient-to-r"
            />

            {/* Floating coin badge */}
            <div className="border-secondary/50 bg-primary/70 animate-float-slow absolute top-4 left-4 flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 backdrop-blur-md sm:top-6 sm:left-6">
              <span className="bg-secondary/20 text-secondary inline-flex h-9 w-9 items-center justify-center rounded-full">
                <Coins className="h-5 w-5" strokeWidth={2.2} />
              </span>
              <div>
                <p className="font-heading text-secondary text-lg leading-none font-black">
                  200
                </p>
                <p className="text-surface/70 font-sans text-[10px] font-semibold tracking-wide uppercase">
                  Thrift Coins
                </p>
              </div>
            </div>
          </div>

          {/* Copy */}
          <div className="p-6 sm:p-10 lg:p-12">
            <span className="border-secondary/40 bg-secondary/10 text-secondary inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-sans text-[10px] font-semibold tracking-[0.22em] uppercase sm:text-[11px]">
              <Coins className="h-3 w-3" strokeWidth={2.4} />
              First-onboarding bonus
            </span>

            <h2 className="font-heading text-surface mt-4 text-2xl leading-tight font-bold tracking-tight sm:text-4xl">
              Get{' '}
              <span className="from-secondary via-accent-2 to-secondary inline-block bg-linear-to-r bg-clip-text pr-1 text-transparent">
                200 Thrift Coins
              </span>{' '}
              when you join
            </h2>
            <p className="text-surface/75 mt-3 max-w-lg font-sans text-sm leading-relaxed sm:mt-4 sm:text-base">
              Create your account on the Thriftverse app today and we&apos;ll drop
              200 Thrift Coins into your wallet, a welcome gift to spend on your
              first preloved haul. Register now, shop sustainably, and earn as you
              sell.
            </p>

            <ul className="mt-6 grid grid-cols-3 gap-2.5 sm:max-w-md sm:gap-3">
              {perks.map(({ Icon, label, sub }) => (
                <li
                  key={label}
                  className="border-surface/15 bg-surface/5 hover:border-secondary/50 group flex flex-col items-start gap-1.5 rounded-2xl border px-3 py-3 backdrop-blur-sm transition-colors duration-300"
                >
                  <span className="bg-secondary/15 text-secondary inline-flex h-7 w-7 items-center justify-center rounded-full transition-transform duration-300 group-hover:scale-110">
                    <Icon className="h-3.5 w-3.5" strokeWidth={2.4} />
                  </span>
                  <div>
                    <p className="text-surface font-sans text-[11px] leading-tight font-semibold sm:text-xs">
                      {label}
                    </p>
                    <p className="text-surface/55 font-sans text-[10px] leading-tight tracking-wide">
                      {sub}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/start-selling"
                className="group bg-secondary text-primary hover:bg-secondary/90 relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full px-6 py-3 font-sans text-sm font-bold tracking-wide shadow-[0_12px_30px_-10px_rgba(212,163,115,0.8)] transition-colors duration-200"
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full"
                  style={{ transition: 'transform 900ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                >
                  <span className="absolute inset-y-0 left-0 w-1/3 bg-white/40 blur-md" />
                </span>
                <span className="relative">Get registered now</span>
                <ChevronRight
                  className="relative h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5"
                  strokeWidth={2.5}
                />
              </Link>

              <Link
                href="/seller-guide"
                className="group text-surface/80 hover:text-surface inline-flex items-center gap-1.5 font-sans text-sm font-semibold tracking-wide transition-colors"
              >
                <span className="relative">
                  See how it works
                  <span
                    aria-hidden
                    className="via-secondary absolute -bottom-0.5 left-0 h-px w-full origin-left scale-x-0 bg-linear-to-r from-transparent to-transparent transition-transform duration-300 group-hover:scale-x-100"
                  />
                </span>
                <ChevronRight
                  className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5"
                  strokeWidth={2.4}
                />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
