'use client';

import FadeImage from '@/_components/common/FadeImage';
import { PosterComingSoonTag, PosterImageLink } from '@/_components/posters/PosterImageLink';
import { fetchPosters, type Poster } from '@/lib/posters';
import { loadCached, peekCached } from '@/lib/session-cache';
import { useEffect, useState } from 'react';

const INTERVAL_MS = 5000;
const POSTERS_CACHE_KEY = 'posters-web_home';

/** A 3:1 web_home poster as a hero slide, centred on a soft tint. */
function PosterSlide({ poster }: { poster: Poster }) {
  return (
    <PosterImageLink
      poster={poster}
      className="bg-tint-sand relative flex min-w-0 items-center justify-center overflow-hidden rounded-[26px] p-3 pb-9 sm:rounded-[32px] sm:p-6 sm:pb-12"
    >
      <span className="relative block aspect-[3/1] w-full overflow-hidden rounded-[18px] shadow-[0_14px_34px_rgba(51,37,34,0.14)] sm:rounded-[24px]">
        <FadeImage src={poster.imageUrl} alt="" className="object-cover" sizes="(max-width: 1024px) 100vw, 640px" />
      </span>
      {poster.comingSoon && <PosterComingSoonTag className="top-4 left-4 sm:top-6 sm:left-6" />}
    </PosterImageLink>
  );
}

/**
 * The hero cell as a carousel. Slides are server-rendered nodes stacked in one
 * grid cell, so the cell is as tall as the tallest slide and nothing jumps.
 * It advances on a timer, pauses while hovered or focused, stays put for
 * visitors who prefer reduced motion, and has dots to jump to a slide.
 *
 * With `withPosters`, the admin's live web_home posters (migration 070) are
 * fetched in the browser and added after the given slides: the homepage is
 * cached for a day, a poster schedule is not.
 */
export default function HeroCarousel({
  slides: baseSlides,
  labels: baseLabels,
  withPosters = false,
}: {
  slides: React.ReactNode[];
  labels: string[];
  withPosters?: boolean;
}) {
  const [posters, setPosters] = useState<Poster[]>(
    () => (withPosters ? peekCached<Poster[]>(POSTERS_CACHE_KEY) : undefined) ?? []
  );

  useEffect(() => {
    if (!withPosters) return;
    loadCached(POSTERS_CACHE_KEY, () => fetchPosters('web_home'))
      .then(setPosters)
      .catch(() => {
        /* no posters */
      });
  }, [withPosters]);

  const slides = [...baseSlides, ...posters.map((poster) => <PosterSlide key={poster.id} poster={poster} />)];
  const labels = [...baseLabels, ...posters.map((poster) => poster.title || 'poster')];

  const [rawIndex, setIndex] = useState(0);
  const index = rawIndex % slides.length;
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduceMotion(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (paused || reduceMotion || slides.length < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % slides.length), INTERVAL_MS);
    return () => clearInterval(timer);
  }, [paused, reduceMotion, slides.length]);

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured"
      className="relative col-span-2 grid min-w-0 lg:row-span-2"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {slides.map((slide, i) => (
        <div
          key={i}
          role="group"
          aria-roledescription="slide"
          aria-label={`${i + 1} of ${slides.length}`}
          aria-hidden={i !== index}
          inert={i !== index}
          className={`col-start-1 row-start-1 flex min-w-0 transition-opacity duration-700 *:flex-1 ${
            i === index ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          {slide}
        </div>
      ))}
      {slides.length > 1 && (
        <div className="absolute inset-x-0 bottom-3 z-20 flex justify-center gap-1.5 sm:bottom-4">
          {slides.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Show ${labels[i] ?? `slide ${i + 1}`}`}
              aria-current={i === index}
              onClick={() => setIndex(i)}
              className={`h-2 cursor-pointer rounded-full transition-all ${
                i === index ? 'bg-primary w-6' : 'bg-primary/30 w-2'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
