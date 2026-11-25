import { useSyncExternalStore } from 'react';

const noSubscribe = () => () => {};

/** `m:ss`, the length of a video or how far into it playback is. */
export function formatClock(seconds: number) {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;

export function timeAgo(iso: string, now: number) {
  const age = now - new Date(iso).getTime();
  if (age < HOUR) return 'Just now';
  if (age < DAY) return `${Math.floor(age / HOUR)} h ago`;
  if (age < 2 * DAY) return 'Yesterday';
  if (age < 30 * DAY) return `${Math.floor(age / DAY)} days ago`;
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
}

// One clock per page load. Null on the server and while hydrating: these pages
// are cached, so a time rendered there would be stale and fail to match.
const loadedAt = typeof window === 'undefined' ? 0 : Date.now();

export function useNow() {
  return useSyncExternalStore<number | null>(
    noSubscribe,
    () => loadedAt,
    () => null
  );
}

const DESKTOP = '(min-width: 1024px)';

/**
 * Null until the browser can answer. The phone and desktop layouts are both in
 * the HTML and CSS shows one; this decides which of them may play video.
 */
export function useIsDesktop() {
  return useSyncExternalStore<boolean | null>(
    (onChange) => {
      const query = window.matchMedia(DESKTOP);
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => null
  );
}

// Videos start with sound on. If the browser blocks autoplay with sound (no
// interaction yet), ReelMedia falls back to muted playback. The choice holds
// for the rest of the visit, from one video to the next.
let muted = false;
const muteListeners = new Set<() => void>();

export function setVideoMuted(next: boolean) {
  muted = next;
  muteListeners.forEach((listener) => listener());
}

export function useVideoMuted() {
  return useSyncExternalStore(
    (onChange) => {
      muteListeners.add(onChange);
      return () => muteListeners.delete(onChange);
    },
    () => muted,
    () => false
  );
}
