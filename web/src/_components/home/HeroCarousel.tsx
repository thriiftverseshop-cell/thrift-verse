'use client';

import { useEffect, useState } from 'react';

const INTERVAL_MS = 5000;

/**
 * The hero cell as a carousel. Slides are server-rendered nodes stacked in one
 * grid cell, so the cell is as tall as the tallest slide and nothing jumps.
 * It advances on a timer, pauses while hovered or focused, stays put for
 * visitors who prefer reduced motion, and has dots to jump to a slide.
 */
export default function HeroCarousel({ slides, labels }: { slides: React.ReactNode[]; labels: string[] }) {
  const [index, setIndex] = useState(0);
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
