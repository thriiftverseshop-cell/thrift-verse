import { useAuth } from "@/contexts/AuthContext";
import { useTaggableListings } from "@/hooks/useTaggableListings";
import {
  fetchRequest,
  parseOfferedPrice,
  respondToRequest,
  type BuyerRequestDetail,
} from "@/lib/buyer-requests";
import { listingStatus } from "@/lib/listing-status";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

/** A response offers up to three of the seller's listings. */
export const MAX_OFFERED_LISTINGS = 3;
export const MESSAGE_MAX = 200;

/**
 * One buyer request and the "I have this" flow: pick one to three of your own
 * listings, add a short note and an optional price, send. Stores get search and
 * paging in the picker, closets one short list (as in the reel tag sheet).
 */
export function useBuyerRequestDetail(id: string | undefined) {
  const { user } = useAuth();
  const [request, setRequest] = useState<BuyerRequestDetail | null>(null);
  const [loaded, setLoaded] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [priceText, setPriceText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const picker = useTaggableListings({ searchable: true });

  const load = useCallback(async () => {
    if (!id) return;
    setRequest(await fetchRequest(id));
    setLoaded(true);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const toggle = useCallback((productId: string) => {
    setSelectedIds((current) => {
      if (current.includes(productId)) return current.filter((value) => value !== productId);
      return current.length >= MAX_OFFERED_LISTINGS ? current : [...current, productId];
    });
  }, []);

  const openSheet = useCallback(() => {
    setError(null);
    setSheetOpen(true);
  }, []);

  const closeSheet = useCallback(() => {
    if (!sending) setSheetOpen(false);
  }, [sending]);

  const send = useCallback(async () => {
    if (!request || sending) return;
    if (selectedIds.length === 0) {
      setError("Pick at least one of your listings.");
      return;
    }
    const offeredPrice = parseOfferedPrice(priceText);
    if (offeredPrice === "invalid") {
      setError("Enter the price as a whole number, or leave it empty.");
      return;
    }
    setSending(true);
    setError(null);
    const result = await respondToRequest({
      requestId: request.id,
      productIds: selectedIds,
      message,
      offeredPrice,
    });
    setSending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSheetOpen(false);
    setSelectedIds([]);
    setMessage("");
    setPriceText("");
    await load();
  }, [request, sending, selectedIds, priceText, message, load]);

  return {
    userId: user?.id,
    request,
    /** False until the first load settles. */
    loading: !loaded,
    notFound: loaded && request === null,

    sheetOpen,
    openSheet,
    closeSheet,
    picker,
    selectedIds,
    toggle,
    /** A listing waiting for verification isn't visible to buyers, so it can't be offered. */
    isOfferable: (product: Parameters<typeof listingStatus>[0]) => listingStatus(product) === "active",
    message,
    setMessage,
    priceText,
    setPriceText,
    sending,
    error,
    send,
  };
}
