'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useIsDesktop } from './watch-utils';

const WHEEL_THRESHOLD = 30;
const WHEEL_MIN_GAP_MS = 450;
const WHEEL_QUIET_MS = 120;

/**
 * A vertical feed that moves one video at a time. Touch swipes are the browser's
 * own scroll snapping. A wheel is not: a mouse notch is too short to pass the
 * halfway point and snaps back, and a trackpad flick keeps firing long after the
 * fingers lift and would skip videos. So wheel input is counted as gestures, each
 * moving one video, and the next waits for the previous to finish.
 *
 * The wheel counts anywhere on the screen, not just over the video, except on a
 * panel with its own scrolling to do (marked `data-own-scroll`).
 */
export function useSnapScroller(count: number, start: number, enabled: boolean) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(start);
  // Scroll position can't be in the HTML, so the server and the hydrating render
  // leave out the videos before `start`; they join just before the first paint.
  const hydrated = useIsDesktop() !== null;
  const latest = useRef({ active: start, count });

  useLayoutEffect(() => {
    latest.current = { active, count };
  });

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (hydrated && box) box.scrollTop = start * box.clientHeight;
  }, [hydrated, start]);

  const goTo = useCallback((index: number) => {
    const box = boxRef.current;
    if (!box) return;
    const target = Math.max(0, Math.min(index, latest.current.count - 1));
    const glide =
      Math.abs(target - latest.current.active) === 1 &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({
      top: target * box.clientHeight,
      behavior: glide ? 'smooth' : 'auto',
    });
  }, []);

  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const box = e.currentTarget;
    if (box.clientHeight === 0) return;
    const index = Math.round(box.scrollTop / box.clientHeight);
    setActive(Math.max(0, Math.min(index, count - 1)));
  };

  const hasSlides = count > 0;
  useEffect(() => {
    const box = boxRef.current;
    if (!box || !hasSlides) return;

    let sum = 0;
    let locked = false;
    let lockedUntil = 0;
    let lastWheel = 0;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

      const now = Date.now();
      const quiet = now - lastWheel > WHEEL_QUIET_MS;
      lastWheel = now;
      if (locked && quiet && now >= lockedUntil) locked = false;

      const panel = (e.target as HTMLElement).closest('[data-own-scroll]');
      if (panel && panel.scrollHeight > panel.clientHeight) return;

      const { active: current, count: total } = latest.current;
      const next = current + Math.sign(e.deltaY);
      if (locked) {
        // The tail of the gesture that already moved.
        e.preventDefault();
        return;
      }
      if (next < 0 || next >= total) return;

      e.preventDefault();
      if (quiet) sum = 0;
      sum += e.deltaY;
      if (Math.abs(sum) < WHEEL_THRESHOLD) return;

      locked = true;
      lockedUntil = now + WHEEL_MIN_GAP_MS;
      sum = 0;
      goTo(next);
    };

    const screen = box.parentElement ?? box;
    screen.addEventListener('wheel', onWheel, { passive: false });
    return () => screen.removeEventListener('wheel', onWheel);
  }, [hasSlides, goTo]);

  // The arrow keys move through videos too, unless the shopper is typing.
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      if ((e.target as HTMLElement).closest('input, textarea, select')) return;
      e.preventDefault();
      goTo(latest.current.active + (e.key === 'ArrowDown' ? 1 : -1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled, goTo]);

  return { boxRef, active, goTo, onScroll, hydrated };
}
