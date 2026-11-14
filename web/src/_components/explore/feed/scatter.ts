import { useSyncExternalStore } from 'react';

// mulberry32: a small seeded generator, so a seed always gives the same feed.
function seededRandom(seed: number) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rank(key: string, seed: number) {
  let hash = seed | 0;
  for (let i = 0; i < key.length; i++) {
    hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
  }
  return hash >>> 0;
}

/**
 * Shuffles the cards with the seed and spreads them 1-3 products apart,
 * starting before the first or second product. Each card's place in the
 * shuffle depends only on its key, so a card arriving late (reels load after
 * the page) slots in without reshuffling the rest.
 */
export function scatter<T extends { key: string }>(items: T[], seed: number) {
  const order = [...items].sort((a, b) => rank(a.key, seed) - rank(b.key, seed));
  const random = seededRandom(seed);
  let at = Math.floor(random() * 2);
  return order.map((item) => {
    const slot = { at, item };
    at += 1 + Math.floor(random() * 3);
    return slot;
  });
}

// One seed per page load. The server and the hydrating render use the fixed
// one, so the HTML matches; the browser then re-renders with its own.
const SERVER_SEED = 1;
const browserSeed =
  typeof window === 'undefined' ? SERVER_SEED : Math.floor(Math.random() * 2 ** 31);
const subscribe = () => () => {};

export function useFeedSeed() {
  return useSyncExternalStore(
    subscribe,
    () => browserSeed,
    () => SERVER_SEED
  );
}
