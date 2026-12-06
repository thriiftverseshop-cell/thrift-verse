'use client';

import { getLivePlatformOffers } from '@/actions/platform-offers';
import type { LivePlatformOffer } from '@/lib/platform-offers';
import { useEffect, useState } from 'react';

/**
 * The live automatic Thriftverse offers, for sale prices on cards, the product
 * page and the cart.
 *
 * Same sharing as useFreeDeliveryCampaign: called per product card, so the
 * lookup is cached at module scope and every card awaits one promise. Server
 * rendered markup has no offers (the list price), and cards upgrade once this
 * resolves. Display only: every order is re-priced on the server.
 */

const CACHE_TTL_MS = 5 * 60 * 1000;
const EMPTY: LivePlatformOffer[] = [];

let inflight: Promise<LivePlatformOffer[]> | null = null;
let cachedValue: LivePlatformOffer[] = EMPTY;
let cachedAt = 0;

function loadOffers(): Promise<LivePlatformOffer[]> {
  const now = Date.now();
  if (inflight && now - cachedAt < CACHE_TTL_MS) return inflight;
  cachedAt = now;

  const pending: Promise<LivePlatformOffer[]> = getLivePlatformOffers()
    .then((offers) => {
      cachedValue = offers.length > 0 ? offers : EMPTY;
      return cachedValue;
    })
    .catch(() => {
      // Retry on the next mount instead of serving a failure for the TTL.
      inflight = null;
      return EMPTY;
    });

  inflight = pending;
  return pending;
}

export function usePlatformOffers(): LivePlatformOffer[] {
  const [offers, setOffers] = useState<LivePlatformOffer[]>(cachedValue);

  useEffect(() => {
    let active = true;
    loadOffers().then((result) => {
      if (active) setOffers(result);
    });
    return () => {
      active = false;
    };
  }, []);

  return offers;
}
