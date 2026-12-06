import { useAuth } from "@/contexts/AuthContext";
import { Events, track } from "@/lib/analytics/events";
import { FeatureFlags, useFeatureFlag } from "@/lib/feature-flags";
import {
  allowedActions,
  offerErrorMessage,
  type PriceOfferAction,
  type PriceOfferRole,
} from "@/lib/price-offer-rules";
import {
  fetchMyOfferForProduct,
  fetchMyPriceOffers,
  fetchOffersAwaitingMe,
  fetchPriceOffer,
  makePriceOffer,
  respondAsBuyer,
  respondAsSeller,
  subscribeToPriceOffer,
  withdrawPriceOffer,
  type MyProductOffer,
  type PriceOfferSummary,
  type PriceOfferThread,
  type PriceOfferWriteResult,
} from "@/lib/price-offers";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Make an offer — React hooks over lib/price-offers.ts. Every list reloads
 * when its screen comes back into focus (the same pattern as useMyOrders), and
 * the thread also listens for live changes to its offer row.
 */

/** Is the feature switched on for this build/user? */
export function useMakeOfferEnabled(): boolean {
  return useFeatureFlag(FeatureFlags.MAKE_OFFER);
}

// ── Inbox ───────────────────────────────────────────────────────────────────

export function useMyPriceOffers(role: PriceOfferRole) {
  const { user } = useAuth();
  const userId = user?.id;
  const [offers, setOffers] = useState<PriceOfferSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!userId) {
      setOffers([]);
      return;
    }
    try {
      setOffers(await fetchMyPriceOffers(role));
      setFailed(false);
    } catch {
      setFailed(true);
      setOffers((current) => current ?? []);
    }
  }, [userId, role]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  return { offers: offers ?? [], loading: offers === null, failed, refreshing, refresh };
}

/** Badge counts: negotiations waiting on me. Zeros when signed out or off. */
export function useOffersAwaitingMe() {
  const { user } = useAuth();
  const enabled = useMakeOfferEnabled();
  const userId = user?.id;
  const [counts, setCounts] = useState({ asSeller: 0, asBuyer: 0 });

  useFocusEffect(
    useCallback(() => {
      if (!userId || !enabled) return;
      let live = true;
      fetchOffersAwaitingMe()
        .then((next) => live && setCounts(next))
        .catch(() => undefined);
      return () => {
        live = false;
      };
    }, [userId, enabled]),
  );

  return enabled ? counts : { asSeller: 0, asBuyer: 0 };
}

// ── Product page ────────────────────────────────────────────────────────────

/**
 * The signed-in buyer's live negotiation on this product (or null), plus
 * `send` for the make-offer sheet. Skips the call for guests, the owner, and
 * when the feature is off.
 */
export function useMyProductOffer(productId: string | undefined, opts: { skip?: boolean } = {}) {
  const { user } = useAuth();
  const userId = user?.id;
  const skip = opts.skip || !productId || !userId;
  const [offer, setOffer] = useState<MyProductOffer | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    if (skip || !productId) {
      setOffer(null);
      setLoaded(true);
      return;
    }
    try {
      setOffer(await fetchMyOfferForProduct(productId));
    } catch {
      setOffer(null);
    } finally {
      setLoaded(true);
    }
  }, [skip, productId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  /** Send a new offer. Resolves to the new offer id; throws a friendly Error. */
  const send = useCallback(
    async (amount: number): Promise<string> => {
      if (!productId) throw new Error(offerErrorMessage("PRODUCT_NOT_FOUND"));
      try {
        const result = await makePriceOffer(productId, amount);
        track(Events.OFFER_SENT);
        await load();
        return result.id;
      } catch (error) {
        throw new Error(offerErrorMessage(error));
      }
    },
    [productId, load],
  );

  return { offer, loaded, reload: load, send };
}

// ── Thread ──────────────────────────────────────────────────────────────────

export type ThreadActionResult =
  | { ok: true; result: PriceOfferWriteResult }
  | { ok: false; message: string };

/**
 * One negotiation: the data, my role in it, the buttons I get, and the
 * actions. Reloads on focus and whenever the row changes on the server.
 */
export function usePriceOfferThread(offerId: string | undefined) {
  const { user } = useAuth();
  const userId = user?.id;
  const [thread, setThread] = useState<PriceOfferThread | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "failed">("loading");
  const [busy, setBusy] = useState<PriceOfferAction | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  // Re-render every 30s so countdowns stay honest without a reload.
  const [, setTick] = useState(0);
  const loadRef = useRef<() => Promise<void>>(async () => undefined);

  const load = useCallback(async () => {
    if (!offerId || !userId) return;
    try {
      const next = await fetchPriceOffer(offerId);
      setThread(next);
      setState(next ? "ready" : "missing");
    } catch {
      setState((current) => (current === "ready" ? current : "failed"));
    }
  }, [offerId, userId]);

  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useEffect(() => {
    if (!offerId || !userId) return;
    return subscribeToPriceOffer(offerId, () => loadRef.current());
  }, [offerId, userId]);

  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(timer);
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const role: PriceOfferRole | null = !thread || !userId
    ? null
    : thread.sellerId === userId
      ? "seller"
      : thread.buyerId === userId
        ? "buyer"
        : null;

  const actions = thread && role ? allowedActions(thread, role) : [];

  const run = useCallback(
    async (
      action: Exclude<PriceOfferAction, "buy">,
      amount?: number,
    ): Promise<ThreadActionResult> => {
      if (!thread || !role || busy) return { ok: false, message: offerErrorMessage("INVALID_ACTION") };
      setBusy(action);
      try {
        let result: PriceOfferWriteResult;
        if (action === "withdraw") {
          result = await withdrawPriceOffer(thread.id);
        } else if (role === "seller") {
          result = await respondAsSeller(thread.id, action, amount);
        } else {
          result = await respondAsBuyer(thread.id, action, amount);
        }
        await load();
        if (result.status === "expired") {
          return { ok: false, message: "This offer expired before your reply." };
        }
        if (action === "withdraw") track(Events.OFFER_WITHDRAWN);
        else if (action === "accept") track(Events.OFFER_ACCEPTED);
        else if (action === "counter") track(Events.OFFER_COUNTERED);
        else if (action === "reject") track(Events.OFFER_DECLINED);
        return { ok: true, result };
      } catch (error) {
        await load();
        return { ok: false, message: offerErrorMessage(error) };
      } finally {
        setBusy(null);
      }
    },
    [thread, role, busy, load],
  );

  return { thread, state, role, actions, busy, run, refresh, refreshing, reload: load };
}
