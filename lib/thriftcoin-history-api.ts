import { supabase } from "@/lib/supabase";

/**
 * The signed-in user's ThriftCoin history (migration 082), newest first,
 * through get_my_thriftcoin_history. Until 082 is applied the RPC doesn't
 * exist and the screen shows an empty history instead of an error.
 */

export type CoinHistoryReason =
  | "opening"
  | "welcome"
  | "cashback"
  | "review"
  | "topup"
  | "purchase"
  | "refund"
  | "admin"
  | "other";

export interface CoinHistoryRow {
  id: string;
  /** Signed: + added, − taken. */
  amount: number;
  balanceAfter: number;
  reason: CoinHistoryReason;
  orderId: string | null;
  orderCode: string | null;
  createdAt: string;
}

interface CoinHistoryRpcRow {
  id: string;
  amount: number;
  balance_after: number;
  reason: CoinHistoryReason;
  order_id: string | null;
  order_code: string | null;
  created_at: string;
}

export const COIN_HISTORY_PAGE_SIZE = 30;

const notMigrated = (error: { code?: string }) =>
  error.code === "PGRST202" || error.code === "PGRST205" || error.code === "42P01" || error.code === "42883";

export async function fetchMyCoinHistory(offset = 0): Promise<CoinHistoryRow[]> {
  const { data, error } = await supabase.rpc("get_my_thriftcoin_history", {
    p_limit: COIN_HISTORY_PAGE_SIZE,
    p_offset: offset,
  });
  if (error) {
    if (notMigrated(error)) return [];
    throw new Error(error.message);
  }
  return ((data ?? []) as CoinHistoryRpcRow[]).map((row) => ({
    id: row.id,
    amount: row.amount,
    balanceAfter: row.balance_after,
    reason: row.reason,
    orderId: row.order_id,
    orderCode: row.order_code,
    createdAt: row.created_at,
  }));
}
