'use client';

import {
  getActiveFreeDeliveryCampaign,
  type ActiveFreeDeliveryCampaign,
} from '@/actions/free-delivery';
import { useEffect, useState } from 'react';

/**
 * The free-delivery campaign currently running, or null.
 *
 * ── Why the lookup is shared ──────────────────────────────────────────────
 * This hook is called per PRODUCT CARD, so a results grid mounts it dozens of
 * times at once. The campaign is platform-wide and identical for every caller,
 * so the request is cached at module scope and all of those callers await one
 * promise rather than firing one server action each.
 *
 * The cached value is also the initial state, so cards mounted later (as the
 * user scrolls or filters) render the badge immediately instead of flashing in
 * a frame later.
 *
 * A campaign an admin starts or stops mid-session shows up within the TTL.
 * That staleness is safe by design: this only drives promotional display, and
 * the price a buyer is actually charged is re-resolved server-side on every
 * order and payment path.
 */

const CACHE_TTL_MS = 5 * 60 * 1000;

let inflight: Promise<ActiveFreeDeliveryCampaign | null> | null = null;
let cachedValue: ActiveFreeDeliveryCampaign | null = null;
let cachedAt = 0;
let hasResolved = false;

function loadCampaign(): Promise<ActiveFreeDeliveryCampaign | null> {
  const now = Date.now();

  if (inflight && now - cachedAt < CACHE_TTL_MS) {
    return inflight;
  }

  cachedAt = now;

  // Held in a local as well as the module slot: the catch below clears
  // `inflight`, so returning the local is what guarantees callers get this
  // promise rather than a null that a concurrent failure just wrote.
  const pending: Promise<ActiveFreeDeliveryCampaign | null> = getActiveFreeDeliveryCampaign()
    .then((campaign) => {
      cachedValue = campaign;
      hasResolved = true;
      return campaign;
    })
    .catch(() => {
      // Drop the cache so the next mount retries rather than serving a failure
      // for the whole TTL. No campaign and a failed lookup look the same to a
      // shopper either way — they pay the normal delivery fee.
      inflight = null;
      hasResolved = true;
      return null;
    });

  inflight = pending;
  return pending;
}

export function useFreeDeliveryCampaign() {
  const [campaign, setCampaign] = useState<ActiveFreeDeliveryCampaign | null>(
    cachedValue
  );
  const [loading, setLoading] = useState(!hasResolved);

  useEffect(() => {
    let active = true;

    loadCampaign().then((result) => {
      if (!active) return;
      setCampaign(result);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  return { campaign, loading };
}
