import FadeImage from '@/_components/common/FadeImage';
import VerifiedBadge from '@/_components/common/VerifiedBadge';
import { CATEGORY_ICONS } from '@/lib/category-icons';
import type { CatalogueProduct, CatalogueStore } from '@/lib/seo/catalogue-types';
import { getOriginalPrice } from '@/utils/formatPrice';
import { ChevronRight, ArrowUpRight, Tag } from 'lucide-react';
import Link from 'next/link';
import HeroCarousel from './HeroCarousel';

// The homepage's visual blocks from the canvas's updated "0 · Home": the top
// bar, the hero collage and highlight tiles, the category bento and the budget
// cards. Every photo, price and count is a real listing; only the video tile's
// phone frames are decoration.

const npr = (n: number) => n.toLocaleString('en-IN');

export const savingOf = (product: CatalogueProduct) => {
  const original = getOriginalPrice(product.details, product.price);
  return original ? 1 - product.price / original : 0;
};

/** Savings above this are almost always a mistyped original price. */
export const MAX_BELIEVABLE_SAVING = 0.9;

const withPhoto = (products: CatalogueProduct[]) => products.filter((p) => p.cover_image);

/** A photo in a white frame, tilted until the card around it is hovered. */
function Polaroid({
  src,
  className,
  frame = 'border-4 rounded-[14px]',
  children,
}: {
  src?: string | null;
  className: string;
  frame?: string;
  children?: React.ReactNode;
}) {
  return (
    <span
      className={`bg-tint-sand border-surface absolute box-border overflow-hidden shadow-[0_8px_22px_rgba(51,37,34,0.14)] transition-transform duration-[250ms] group-hover:-translate-y-1 group-hover:rotate-0 ${frame} ${className}`}
    >
      {src && <FadeImage src={src} alt="" className="object-cover" sizes="200px" />}
      {children}
    </span>
  );
}

function PricePill({ product, struck = true }: { product: CatalogueProduct; struck?: boolean }) {
  const original = struck ? getOriginalPrice(product.details, product.price) : null;
  return (
    <span className="bg-surface text-primary absolute bottom-2.5 left-2.5 z-10 flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-extrabold whitespace-nowrap">
      NPR {npr(product.price)}
      {original && <s className="text-deal-was font-medium">{npr(original)}</s>}
    </span>
  );
}

/**
 * The ↗ in a link card's corner: says the whole card opens somewhere. Nudges
 * toward its corner while the card (a `group`) is hovered. `light` is for dark
 * cards.
 */
export function CornerArrow({ light = false, className = '' }: { light?: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full sm:h-9 sm:w-9 ${
        light ? 'bg-surface text-primary' : 'bg-primary text-surface'
      } ${className}`}
    >
      <ArrowUpRight
        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:h-[18px] sm:w-[18px]"
        strokeWidth={2.4}
      />
    </span>
  );
}

const TILE =
  'group relative flex flex-col gap-3.5 overflow-hidden rounded-[20px] p-3.5 transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(51,37,34,0.12)] sm:rounded-[28px] sm:px-[22px] sm:pt-5 sm:pb-[22px]';
const EYEBROW =
  'relative inline-flex h-6 items-center self-start rounded-full px-2.5 text-[10px] font-extrabold tracking-[0.08em] uppercase sm:h-7 sm:px-3 sm:text-[11px]';
const TILE_TITLE = 'block text-base leading-[1.15] font-bold tracking-[-0.03em] sm:text-[22px]';
const TILE_SUB = 'mt-0.5 inline-flex items-center gap-1 text-[13px] sm:text-sm';
const VISUAL = 'relative hidden min-h-[92px] flex-1 items-center sm:flex';

interface HighlightsProps {
  products: CatalogueProduct[];
  newest: CatalogueProduct[];
  stores: CatalogueStore[];
  buddyHref: string | null;
}

/** The hero and the four highlight tiles beside it. */
export function Highlights({ products, newest, stores, buddyHref }: HighlightsProps) {
  const bySaving = products
    .filter((p) => savingOf(p) > 0 && savingOf(p) <= MAX_BELIEVABLE_SAVING)
    .sort((a, b) => savingOf(b) - savingOf(a));

  // The hero collage: the best deals with photos, topped up with the newest.
  const collage = withPhoto([...bySaving, ...newest])
    .filter((p, i, all) => all.findIndex((q) => q.id === p.id) === i)
    .slice(0, 3);
  const fresh = withPhoto(newest).slice(0, 3);

  const avatarStores = stores.slice(0, 4);
  const moreStores = stores.length - avatarStores.length;
  const initials = (name: string | null) =>
    (name ?? '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('');
  const AVATAR_TINTS = ['bg-tint-rose', 'bg-tint-sky', 'bg-tint-lilac', 'bg-tint-butter'];

  const collageSlots = [
    'left-[2%] top-[12%] h-[58%] w-[56%] -rotate-[8deg]',
    'left-[42%] top-0 h-[52%] w-[58%] rotate-[6deg]',
    'left-[30%] top-[52%] h-[46%] w-[58%] -rotate-3',
  ];

  return (
    <section aria-label="Highlights" className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:auto-rows-[minmax(230px,auto)] lg:grid-cols-4">
      {/* Hero: the intro and the Black Friday sale, rotating */}
      <HeroCarousel
        labels={['Pre-loved. One of one.', 'Black Friday sale']}
        slides={[
      <div key="intro" className="bg-tint-peach @container relative flex min-w-0 flex-col justify-between gap-4 overflow-hidden rounded-[26px] p-5 pb-9 sm:gap-5 sm:rounded-[32px] sm:p-10 sm:pb-12">
        <span aria-hidden className="pointer-events-none absolute -top-[140px] -right-[120px] h-[460px] w-[460px] rounded-full bg-[radial-gradient(circle,#FBE9E1_0%,rgba(251,233,225,0)_70%)]" />
        <span aria-hidden className="pointer-events-none absolute right-6 bottom-6 hidden h-[120px] w-40 rounded-[20px] bg-[radial-gradient(rgba(51,37,34,0.13)_1.4px,transparent_1.6px)] bg-[length:16px_16px] sm:block" />
        <span aria-hidden className="border-primary/15 pointer-events-none absolute -bottom-20 -left-[60px] h-[220px] w-[220px] rounded-full border-2 border-dashed" />
        {collage.length === 3 && (
          <span aria-hidden className="absolute top-8 right-9 bottom-24 hidden w-[40%] @[480px]:block">
            {collage.map((product, i) => {
              const off = Math.round(savingOf(product) * 100);
              return (
                <span
                  key={product.id}
                  className={`border-surface absolute box-border overflow-visible rounded-[22px] border-[6px] shadow-[0_14px_34px_rgba(51,37,34,0.16)] ${collageSlots[i]}`}
                >
                  <span className="bg-tint-sand absolute inset-0 overflow-hidden rounded-2xl">
                    <FadeImage src={product.cover_image} alt="" className="object-cover" sizes="260px" />
                  </span>
                  {i === 1 && off >= 5 && (
                    <span className="bg-deal-was text-surface absolute -top-2.5 -right-2.5 z-10 flex h-[52px] w-[52px] rotate-12 items-center justify-center rounded-full text-[13px] font-extrabold">
                      −{off}%
                    </span>
                  )}
                  <PricePill product={product} />
                </span>
              );
            })}
          </span>
        )}
        <span className="bg-surface relative inline-flex h-7 items-center gap-2 self-start rounded-full px-2.5 text-xs font-bold sm:h-8 sm:px-3 sm:text-[13px]">
          <span aria-hidden className="bg-deal h-2 w-2 rounded-full shadow-[0_0_0_4px_#DCEBDD]" />
          {products.length} pieces live right now
        </span>
        <div className={`relative ${collage.length === 3 ? '@[480px]:max-w-[56%]' : ''}`}>
          <h1
            className={`text-[34px] leading-none font-extrabold tracking-[-0.045em] sm:text-[clamp(40px,4.4vw,62px)] ${
              collage.length === 3 ? '@[480px]:text-[clamp(40px,3.9vw,54px)]' : ''
            }`}
          >
            Pre-loved.
            <br className="hidden sm:block" /> One of one.
            <br className="hidden sm:block" /> All of Nepal.
          </h1>
          <p className="mt-3 text-[15px] leading-[1.55] sm:mt-3.5 sm:text-base">
            Nepal’s online thrift store: clothes, books, home, electronics and more from verified
            independent sellers. Order as a guest, pay on delivery.
          </p>
        </div>
        <div className="relative flex flex-wrap gap-2 sm:gap-2.5">
          <Link prefetch={false}
            href="/shop"
            className="bg-primary text-surface inline-flex h-[46px] flex-1 items-center justify-center rounded-full px-6 font-bold whitespace-nowrap sm:h-[52px] sm:flex-none"
          >
            <span className="sm:hidden">Explore</span>
            <span className="hidden sm:inline">Start exploring</span>
          </Link>
          {buddyHref && (
            <Link prefetch={false}
              href={buddyHref}
              className="bg-surface inline-flex h-[46px] flex-1 items-center justify-center gap-2 rounded-full px-5 font-bold whitespace-nowrap sm:h-[52px] sm:flex-none"
            >
              <svg viewBox="0 0 24 24" aria-hidden className="fill-secondary h-[18px] w-[18px] shrink-0">
                <path d="M12 2l2 6.5L20.5 10.5 14 12.5 12 19l-2-6.5L3.5 10.5 10 8.5z" />
              </svg>
              <span className="sm:hidden">Ask Buddy</span>
              <span className="hidden sm:inline">Ask Thrift Buddy</span>
            </Link>
          )}
        </div>
      </div>,
      <Link
        key="black-friday"
        prefetch={false}
        href="/shop"
        aria-label="Black Friday sale: up to 80% off. Shop now"
        className="@container relative flex min-w-0 flex-col justify-between gap-4 overflow-hidden rounded-[26px] bg-[#FCE3D6] p-5 pb-9 sm:gap-5 sm:rounded-[32px] sm:p-10 sm:pb-12"
      >
        <span aria-hidden className="pointer-events-none absolute -top-16 -right-12 h-40 w-[340px] rotate-[24deg] rounded-full bg-[linear-gradient(90deg,#F97316,#EA580C)] opacity-90" />
        <span aria-hidden className="pointer-events-none absolute -bottom-10 -left-16 h-24 w-[260px] rotate-[24deg] rounded-full bg-[linear-gradient(90deg,#EA580C,#F97316)] opacity-90" />
        <span aria-hidden className="pointer-events-none absolute top-1/2 -right-24 h-[260px] w-[260px] rounded-full border-2 border-dashed border-[#C98F4E]/40" />
        <span className="bg-surface relative inline-flex h-7 items-center gap-2 self-start rounded-full px-2.5 text-xs font-bold sm:h-8 sm:px-3 sm:text-[13px]">
          <Tag className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden />
          Limited time
        </span>
        <div className="relative">
          <p className="font-heading italic text-[28px] leading-none font-bold text-[#EA580C] sm:text-[36px]">Sale</p>
          <p className="text-primary -mt-1 text-[44px] leading-[0.92] font-extrabold tracking-[-0.045em] sm:text-[clamp(52px,5.4vw,78px)]">
            Black
            <br />
            Friday
          </p>
          <span className="mt-4 inline-flex h-11 items-center rounded-full bg-[#EA580C] px-6 text-lg font-extrabold tracking-wide text-white sm:h-12 sm:text-xl">
            UP TO 80% OFF
          </span>
          <p className="mt-3 text-[15px] leading-[1.55] sm:text-base">
            Explore over {products.length} pre-loved pieces from verified sellers across Nepal.
          </p>
        </div>
        <span className="bg-primary text-surface relative inline-flex h-[46px] items-center gap-1.5 self-start rounded-full px-6 font-bold whitespace-nowrap sm:h-[52px]">
          Shop the sale
          <ArrowUpRight className="h-4 w-4" strokeWidth={2.4} aria-hidden />
        </span>
      </Link>,
        ]}
      />

      {/* Fresh drops */}
      <Link prefetch={false} href="/shop" className={`bg-tint-sky ${TILE}`}>
        <span aria-hidden className="absolute inset-0 bg-[repeating-linear-gradient(135deg,rgba(255,255,255,0.3)_0_2px,transparent_2px_18px)]" />
        <span className="relative flex items-start justify-between gap-2">
          <span className={`bg-surface/75 ${EYEBROW}`}>Fresh drops</span>
          <CornerArrow />
        </span>
        {fresh.length === 3 && (
          <span aria-hidden className={`${VISUAL} gap-2`}>
            {fresh.map((product, i) => (
              <span key={product.id} className="relative h-[74px] w-14 shrink-0">
                <Polaroid
                  src={product.cover_image}
                  className={`inset-0 ${['-rotate-[5deg]', 'rotate-0', 'rotate-[5deg]'][i]}`}
                />
                {i === 1 && (
                  <span className="bg-primary text-surface absolute -bottom-2.5 left-1/2 z-10 flex h-5 -translate-x-1/2 items-center rounded-full px-[7px] text-[10px] font-extrabold">
                    NEW
                  </span>
                )}
              </span>
            ))}
          </span>
        )}
        <span className="relative mt-auto">
          <b className={TILE_TITLE}>Just listed</b>
          <span className={TILE_SUB}>Newest pieces first</span>
        </span>
      </Link>

      {/* Can't find it: the Looking for board, where the form opens */}
      <Link prefetch={false} href="/requests" className={`bg-tint-butter ${TILE}`}>
        <span aria-hidden className="absolute -right-10 -bottom-10 h-[180px] w-[180px] rounded-full bg-[radial-gradient(circle,#FBF2DC_0%,rgba(251,242,220,0)_70%)]" />
        <span className="relative flex items-start justify-between gap-2">
          <span className={`bg-surface/75 whitespace-nowrap ${EYEBROW}`}>
            <span className="sm:hidden">Can&apos;t find?</span>
            <span className="hidden sm:inline">Can&apos;t find it?</span>
          </span>
          <CornerArrow />
        </span>
        <span aria-hidden className={VISUAL}>
          <span className="bg-surface flex -rotate-[5deg] flex-col rounded-2xl px-4 py-2.5 shadow-[0_8px_20px_rgba(51,37,34,0.12)] transition-transform duration-[250ms] group-hover:-translate-y-1 group-hover:rotate-0">
            <span className="text-muted text-xs">looking for</span>
            <b className="text-primary text-lg">your perfect piece</b>
          </span>
        </span>
        <span className="relative mt-auto">
          <b className={TILE_TITLE}>Tell sellers what you want</b>
          <span className={TILE_SUB}>Post it and sellers come to you</span>
        </span>
      </Link>

      {/* Verified stores */}
      <Link prefetch={false} href="/shop?tab=stores" className={`bg-tint-sage hidden sm:flex ${TILE}`}>
        <svg
          aria-hidden
          width="170"
          height="170"
          viewBox="0 0 24 24"
          fill="none"
          stroke="rgba(4,120,87,0.08)"
          strokeWidth="1.6"
          strokeLinejoin="round"
          className="absolute -right-10 -bottom-[30px]"
        >
          <path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z" />
          <path d="M8.5 12l2.5 2.5 4.5-5" />
        </svg>
        <span className="relative flex items-start justify-between gap-2">
          <span className={`bg-surface/75 gap-1.5 ${EYEBROW}`}>
            Verified stores
            <VerifiedBadge className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
          </span>
          <CornerArrow />
        </span>
        <span aria-hidden className={VISUAL}>
          {avatarStores.map((store, i) => {
            const photo =
              store.profile_image?.startsWith('http://') || store.profile_image?.startsWith('https://')
                ? store.profile_image
                : null;
            return (
              <span
                key={store.id}
                className={`${AVATAR_TINTS[i]} border-surface relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-[3px] text-[11px] font-extrabold ${i > 0 ? '-ml-2.5' : ''}`}
              >
                {photo ? <FadeImage src={photo} alt="" className="object-cover" sizes="40px" /> : initials(store.name)}
              </span>
            );
          })}
          {moreStores > 0 && (
            <span className="bg-primary text-surface border-surface relative -ml-2.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[3px] text-[11px] font-extrabold">
              +{moreStores}
            </span>
          )}
        </span>
        <span className="relative mt-auto">
          <b className={TILE_TITLE}>
            {stores.length} reviewed {stores.length === 1 ? 'seller' : 'sellers'}
          </b>
          <span className={TILE_SUB}>Every store checked</span>
        </span>
      </Link>

      {/* Watch & shop */}
      <Link prefetch={false} href="/watch" className={`bg-primary text-surface hidden sm:flex ${TILE}`}>
        <span aria-hidden className="absolute -bottom-[90px] -left-[60px] h-60 w-60 rounded-full bg-[radial-gradient(circle,rgba(201,143,78,0.35)_0%,rgba(201,143,78,0)_70%)]" />
        <span className="relative flex items-start justify-between gap-2">
          <span className={`bg-surface/15 ${EYEBROW}`}>Watch &amp; shop</span>
          <CornerArrow light />
        </span>
        <span aria-hidden className={VISUAL}>
          <span className="border-surface/85 relative z-[1] h-[84px] w-[52px] shrink-0 -rotate-[7deg] rounded-xl border-[3px] bg-[linear-gradient(165deg,#E8D5DC,#9A6670_55%,#2B1E1C)] transition-transform duration-[250ms] group-hover:rotate-0" />
          <span className="border-surface relative z-[2] -mx-2 flex h-24 w-[62px] shrink-0 items-center justify-center rounded-xl border-[3px] bg-[linear-gradient(165deg,#D6E4EE,#5E7486_55%,#1F1A1A)] transition-transform duration-[250ms] group-hover:-translate-y-1">
            <span className="bg-surface flex h-[26px] w-[26px] items-center justify-center rounded-full">
              <svg width="11" height="11" viewBox="0 0 24 24" className="fill-primary">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
            <span className="bg-surface/40 absolute inset-x-1.5 top-1.5 h-0.5 rounded-sm">
              <span className="bg-surface block h-full w-3/5" />
            </span>
          </span>
          <span className="border-surface/85 relative z-[1] h-[84px] w-[52px] shrink-0 rotate-[7deg] rounded-xl border-[3px] bg-[linear-gradient(165deg,#DCEBDD,#5F7F66_55%,#1B1D1A)] transition-transform duration-[250ms] group-hover:rotate-0" />
        </span>
        <span className="relative mt-auto">
          <b className={TILE_TITLE}>See it on video</b>
          <span className={`${TILE_SUB} text-line`}>Real fit, real flaws</span>
        </span>
      </Link>
    </section>
  );
}

const CATEGORY_TINTS = ['bg-tint-sky', 'bg-tint-peach', 'bg-tint-lilac', 'bg-tint-sage', 'bg-tint-butter', 'bg-tint-slate', 'bg-tint-sand', 'bg-tint-rose'];

interface CategoryInfo {
  name: string;
  count: number;
  from: number | null;
  photos: CatalogueProduct[];
}

/** Category counts, lowest prices and a few photos, in the admin's order. */
export function categoryInfo(categories: string[], products: CatalogueProduct[]): CategoryInfo[] {
  return categories.map((name) => {
    const inCategory = products.filter((p) => p.category === name);
    return {
      name,
      count: inCategory.length,
      from: inCategory.length ? Math.min(...inCategory.map((p) => p.price)) : null,
      photos: withPhoto(inCategory).slice(0, 3),
    };
  });
}

const shopCategory = (name: string) => `/shop?category=${encodeURIComponent(name)}`;

/**
 * "Shop every category". From sm a bento: the best-stocked category large with
 * a photo collage, the rest as photo tiles, then a tile naming the empty ones.
 * Phones get the plain three-across grid from the mobile board.
 */
export function CategoryBento({ info }: { info: CategoryInfo[] }) {
  const live = info.filter((c) => c.count > 0).sort((a, b) => b.count - a.count);
  const soon = info.filter((c) => c.count === 0).map((c) => c.name);
  const [hero, ...rest] = live;
  const card =
    'group relative overflow-hidden transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(51,37,34,0.12)]';
  const heroSlots = [
    'left-[4%] top-[14%] h-[70%] w-[52%] -rotate-[7deg]',
    'left-[44%] top-0 h-[64%] w-[54%] rotate-[5deg]',
    'left-[40%] top-[46%] h-[52%] w-1/2 -rotate-2',
  ];

  return (
    <>
      {/* Phones */}
      <div className="grid grid-cols-3 gap-2 sm:hidden">
        {live.map((category, i) => {
          const Icon = CATEGORY_ICONS[category.name] ?? Tag;
          return (
            <Link prefetch={false}
              key={category.name}
              href={shopCategory(category.name)}
              className={`${CATEGORY_TINTS[i % CATEGORY_TINTS.length]} flex flex-col gap-2.5 rounded-[18px] px-2.5 py-3`}
            >
              <span className="bg-surface flex h-9 w-9 items-center justify-center rounded-full">
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden />
              </span>
              <span className="min-w-0">
                <b className="block text-xs leading-tight">{category.name}</b>
                <span className="text-[11px]">{category.count}</span>
              </span>
            </Link>
          );
        })}
        <Link prefetch={false} href="/shop" className="group bg-fill flex flex-col gap-2.5 rounded-[18px] px-2.5 py-3">
          <CornerArrow />
          <b className="text-xs leading-tight">All categories</b>
        </Link>
      </div>

      {/* sm and up */}
      <div className="hidden auto-rows-[210px] grid-flow-dense grid-cols-2 gap-3 sm:grid lg:grid-cols-4">
        {hero && (
          <Link prefetch={false}
            href={shopCategory(hero.name)}
            className={`${card} bg-tint-rose col-span-2 row-span-2 flex flex-col justify-between rounded-[28px] p-7`}
          >
            <span className="relative z-[1] flex max-w-[46%] flex-col gap-2.5">
              <span className="bg-surface flex h-7 items-center self-start rounded-full px-3 text-xs font-bold">
                Most loved
              </span>
              <b className="text-[34px] leading-none tracking-[-0.04em] lg:text-[40px]">{hero.name}</b>
              <span className="text-[15px] leading-[1.45]">
                {hero.count} {hero.count === 1 ? 'piece' : 'pieces'} from independent sellers across
                Nepal. Every one of them one of a kind.
              </span>
            </span>
            <span className="relative z-[1] flex flex-wrap items-center gap-3">
              <span className="bg-primary text-surface flex h-12 items-center gap-2 rounded-full px-[22px] text-[15px] font-bold">
                Shop {hero.name.toLowerCase()}
                <ChevronRight className="h-4 w-4" strokeWidth={2.4} aria-hidden />
              </span>
              {hero.from !== null && (
                <span className="text-sm">
                  from <b className="text-deal">NPR {npr(hero.from)}</b>
                </span>
              )}
            </span>
            {hero.photos.length > 0 && (
              <span aria-hidden className="absolute top-7 right-7 bottom-7 w-[46%]">
                {hero.photos.map((product, i) => (
                  <Polaroid
                    key={product.id}
                    src={product.cover_image}
                    frame="border-[5px] rounded-[20px]"
                    className={heroSlots[i]}
                  >
                    <PricePill product={product} struck={false} />
                  </Polaroid>
                ))}
              </span>
            )}
          </Link>
        )}

        {rest.map((category, i) => {
          const Icon = CATEGORY_ICONS[category.name] ?? Tag;
          const [p1, p2] = category.photos;
          return (
            <Link prefetch={false}
              key={category.name}
              href={shopCategory(category.name)}
              className={`${card} ${CATEGORY_TINTS[i % CATEGORY_TINTS.length]} flex flex-col justify-between rounded-3xl p-[18px]`}
            >
              <span className="bg-surface relative z-[1] flex h-10 w-10 items-center justify-center rounded-full">
                <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden />
              </span>
              <span aria-hidden className="absolute top-3.5 right-3.5 h-[120px] w-[120px]">
                <Polaroid src={p2?.cover_image} className="top-2.5 right-[34px] h-[98px] w-[78px] -rotate-[8deg]" />
                <Polaroid src={p1?.cover_image} className="top-0 right-0 h-[104px] w-[82px] rotate-6" />
              </span>
              <span className="relative z-[1] flex items-end justify-between gap-2">
                <span className="min-w-0">
                  <b className="block truncate text-[17px] tracking-[-0.02em]">{category.name}</b>
                  <span className="text-[13px]">
                    {category.count} {category.count === 1 ? 'piece' : 'pieces'}
                    {category.from !== null && (
                      <>
                        {' '}
                        · from <b className="text-deal">NPR {npr(category.from)}</b>
                      </>
                    )}
                  </span>
                </span>
                <CornerArrow />
              </span>
            </Link>
          );
        })}

        {soon.length > 0 && (
          <div className="border-line flex flex-col justify-between gap-3 overflow-hidden rounded-3xl border-[1.5px] border-dashed p-[18px]">
            <span>
              <b className="block text-[17px] tracking-[-0.02em]">Coming soon</b>
              <span className="text-muted text-[13px]">New categories opening as stores join</span>
            </span>
            <span className="flex flex-wrap gap-1.5 overflow-hidden">
              {soon.slice(0, 4).map((name) => (
                <span key={name} className="bg-panel text-muted flex h-[30px] items-center rounded-full px-3 text-xs font-semibold">
                  {name}
                </span>
              ))}
              {soon.length > 4 && (
                <span className="bg-panel text-muted flex h-[30px] items-center rounded-full px-3 text-xs font-semibold">
                  +{soon.length - 4} more
                </span>
              )}
            </span>
            <Link prefetch={false} href="/start-selling" className="text-[13px] font-bold underline">
              Sell one of these? Open a store
            </Link>
          </div>
        )}
      </div>
    </>
  );
}

const BUDGETS = [
  { pre: 'Under', label: 'NPR 500', href: '/shop?max=500', tint: 'bg-tint-butter', test: (p: number) => p <= 500 },
  { pre: 'Under', label: 'NPR 1,000', href: '/shop?max=1000', tint: 'bg-tint-sage', test: (p: number) => p <= 1000 },
  { pre: 'Up to', label: 'NPR 2,500', href: '/shop?max=2500', tint: 'bg-tint-sky', test: (p: number) => p <= 2500 },
  { pre: 'Treat yourself', label: 'NPR 2,500+', href: '/shop?min=2500', tint: 'bg-tint-lilac', test: (p: number) => p >= 2500 },
];

/**
 * "Shop by budget". From sm, a card per budget with three pieces it buys and
 * what is mostly in that range; phones keep the scrolling row of amounts.
 */
export function BudgetCards({ products, newest }: { products: CatalogueProduct[]; newest: CatalogueProduct[] }) {
  const cards = BUDGETS.map((budget) => {
    const inRange = products.filter((p) => budget.test(p.price));
    const counts = new Map<string, number>();
    for (const p of inRange) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    const top = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([name]) => name.toLowerCase());
    const note = inRange.length
      ? `${inRange.length} ${inRange.length === 1 ? 'piece' : 'pieces'} · mostly ${top.join(' & ')}`
      : 'Nothing at this price right now';
    // Varied picks: the newest three in range with photos.
    const picks = withPhoto(newest.filter((p) => budget.test(p.price))).slice(0, 3);
    return { ...budget, note, picks };
  });

  return (
    <>
      <div className="hide-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 sm:hidden">
        {cards.map((budget) => (
          <Link prefetch={false} key={budget.href} href={budget.href} className="border-border shrink-0 rounded-[18px] border px-4 py-3">
            <span className="text-muted block text-[11px]">{budget.pre}</span>
            <b className="text-lg tracking-[-0.04em]">{budget.label}</b>
          </Link>
        ))}
      </div>
      <div className="hidden grid-cols-2 gap-3 sm:grid lg:grid-cols-4">
        {cards.map((budget) => (
          <Link prefetch={false}
            key={budget.href}
            href={budget.href}
            className={`group ${budget.tint} flex flex-col gap-4 rounded-3xl p-5 transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(51,37,34,0.12)]`}
          >
            <span className="flex items-start justify-between">
              <span>
                <span className="block text-[13px] font-semibold">{budget.pre}</span>
                <b className="block text-[30px] leading-[1.05] tracking-[-0.04em] xl:text-[34px]">{budget.label}</b>
              </span>
              <CornerArrow />
            </span>
            {budget.picks.length > 0 && (
              <span className="grid grid-cols-3 gap-1.5">
                {budget.picks.map((product) => (
                  <span key={product.id} className="flex min-w-0 flex-col gap-1">
                    <span className="bg-surface relative block aspect-[3/4] overflow-hidden rounded-xl">
                      <span className="bg-tint-sand absolute inset-[5px] overflow-hidden rounded-[9px]">
                        <FadeImage src={product.cover_image} alt="" className="object-cover" sizes="90px" />
                      </span>
                    </span>
                    <span className="truncate text-[11px] leading-tight">{product.title}</span>
                    <b className="text-deal text-xs">{npr(product.price)}</b>
                  </span>
                ))}
              </span>
            )}
            <span className="mt-auto text-xs font-semibold">{budget.note}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
