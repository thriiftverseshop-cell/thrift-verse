import { usePagedList } from "@/hooks/usePagedList";
import { fetchBoard, fetchMyResponses, withdrawResponse, type MyResponse } from "@/lib/buyer-requests";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

export type BuyerRequestsTab = "open" | "mine";

/**
 * The Buyer requests screen: the board of live requests (most urgent first)
 * and the seller's own responses. Both reload when the screen comes back into
 * focus — answering a request on its detail screen changes both lists.
 */
export function useBuyerRequests() {
  const [tab, setTab] = useState<BuyerRequestsTab>("open");
  const [mine, setMine] = useState<MyResponse[] | null>(null);
  const [mineFailed, setMineFailed] = useState(false);
  const [mineRefreshing, setMineRefreshing] = useState(false);

  const fetchPage = useCallback((offset: number, limit: number) => fetchBoard(null, offset, limit), []);
  const board = usePagedList("board", fetchPage);
  const { refresh: refreshBoard } = board;

  const loadMine = useCallback(async () => {
    const responses = await fetchMyResponses();
    setMineFailed(responses === null);
    if (responses) setMine(responses);
  }, []);

  // The first run is the mount — the lists have just loaded themselves.
  const seen = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (seen.current) refreshBoard();
      seen.current = true;
      loadMine();
    }, [refreshBoard, loadMine]),
  );

  const refreshMine = useCallback(async () => {
    setMineRefreshing(true);
    await loadMine();
    setMineRefreshing(false);
  }, [loadMine]);

  const withdraw = useCallback(
    async (id: string) => {
      const ok = await withdrawResponse(id);
      await Promise.all([loadMine(), refreshBoard()]);
      return ok;
    },
    [loadMine, refreshBoard],
  );

  return {
    tab,
    setTab,
    board,
    mine: {
      items: mine ?? [],
      loading: mine === null && !mineFailed,
      failed: mineFailed,
      refreshing: mineRefreshing,
      refresh: refreshMine,
    },
    withdraw,
  };
}
