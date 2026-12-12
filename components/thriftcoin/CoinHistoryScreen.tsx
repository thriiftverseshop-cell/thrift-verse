import { CoinBadge, LineIcon, type LineIconName } from "@/components/_atomic/atoms";
import { ListGroup, NoticeCard, OutlinePillButton } from "@/components/_atomic/molecules";
import { SettingsPage } from "@/components/settings-screens/SettingsPage";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius, spacing } from "@/constants/tokens";
import {
  COIN_HISTORY_PAGE_SIZE,
  fetchMyCoinHistory,
  type CoinHistoryReason,
  type CoinHistoryRow,
} from "@/lib/thriftcoin-history-api";
import { fetchUserProfile } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

/** What each kind of change is called on screen, and its icon. */
const REASONS: Record<CoinHistoryReason, { label: string; icon: LineIconName }> = {
  opening: { label: "Starting balance", icon: "coins" },
  welcome: { label: "Welcome bonus", icon: "gem" },
  cashback: { label: "Cashback on your order", icon: "bag" },
  review: { label: "Reward for your review", icon: "comment" },
  topup: { label: "Bought with eSewa", icon: "wallet" },
  purchase: { label: "Paid for an order", icon: "package" },
  refund: { label: "Refund for an order", icon: "refresh" },
  admin: { label: "From Thriftverse", icon: "shield-check" },
  other: { label: "Balance update", icon: "coins" },
};

function rowLabel(row: CoinHistoryRow): string {
  if (row.reason === "admin" && row.amount < 0) return "Removed by Thriftverse";
  return REASONS[row.reason]?.label ?? REASONS.other.label;
}

const monthKey = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "long", year: "numeric" });

const dayLabel = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { day: "numeric", month: "short" });

const formatCoins = (n: number) => Math.abs(n).toLocaleString("en-US");

type FirstPage = { ok: true; rows: CoinHistoryRow[] } | { ok: false; error: string };

async function fetchFirstPage(): Promise<FirstPage> {
  try {
    return { ok: true, rows: await fetchMyCoinHistory(0) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Couldn't load your coin history." };
  }
}

/**
 * Every coin the user earned, bought, spent or got back (migration 082),
 * newest first, grouped by month. Tapping an order row opens that order.
 */
export function CoinHistoryScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const userId = useAppSelector((s) => s.profile.profile?.id);
  const balance = useAppSelector((s) => s.profile.profile?.thriftcoin ?? 0);

  const [rows, setRows] = useState<CoinHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyFirstPage = useCallback((result: FirstPage) => {
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setRows(result.rows);
    setHasMore(result.rows.length === COIN_HISTORY_PAGE_SIZE);
    setError(null);
  }, []);

  useEffect(() => {
    let active = true;
    fetchFirstPage().then((result) => {
      if (active) applyFirstPage(result);
    });
    return () => {
      active = false;
    };
  }, [applyFirstPage]);

  const refresh = async () => {
    setRefreshing(true);
    // The balance at the top comes from the profile.
    const [result] = await Promise.all([
      fetchFirstPage(),
      userId ? dispatch(fetchUserProfile(userId)) : null,
    ]);
    applyFirstPage(result);
    setRefreshing(false);
  };

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const page = await fetchMyCoinHistory(rows.length);
      setRows((prev) => [...prev, ...page]);
      setHasMore(page.length === COIN_HISTORY_PAGE_SIZE);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load more.");
    } finally {
      setLoadingMore(false);
    }
  };

  const months = useMemo(() => {
    const groups: { month: string; rows: CoinHistoryRow[] }[] = [];
    for (const row of rows) {
      const month = monthKey(row.createdAt);
      const last = groups[groups.length - 1];
      if (last?.month === month) last.rows.push(row);
      else groups.push({ month, rows: [row] });
    }
    return groups;
  }, [rows]);

  return (
    <SettingsPage title="Coin history" onRefresh={refresh} refreshing={refreshing}>
      <View style={styles.balance}>
        <CoinBadge size={36} />
        <View style={styles.balanceText}>
          {/* overline = 11/14 caps · h2 = 20/26 */}
          <Typography variation="overline" style={styles.balanceLabel}>
            Your balance
          </Typography>
          <Typography variation="h2" style={styles.balanceValue}>
            {formatCoins(balance)} coins
          </Typography>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.ink} style={styles.loading} />
      ) : error && rows.length === 0 ? (
        <NoticeCard tone="error" title="Couldn't load your coin history" lines={[error]} />
      ) : rows.length === 0 ? (
        <NoticeCard
          tone="info"
          title="No coin history yet"
          lines={["Coins you earn from orders and reviews, buy, or spend will show up here."]}
        />
      ) : (
        <>
          {months.map((group) => (
            <ListGroup key={group.month} label={group.month}>
              {group.rows.map((row) => (
                <CoinRow
                  key={row.id}
                  row={row}
                  onOpenOrder={
                    row.orderId ? () => router.push(`/purchase/${row.orderId}` as never) : undefined
                  }
                />
              ))}
            </ListGroup>
          ))}

          {error ? <NoticeCard tone="error" title="Couldn't load more" lines={[error]} /> : null}

          {hasMore ? (
            loadingMore ? (
              <ActivityIndicator color={colors.ink} style={styles.loading} />
            ) : (
              <OutlinePillButton label="Show more" onPress={loadMore} />
            )
          ) : null}
        </>
      )}
    </SettingsPage>
  );
}

function CoinRow({ row, onOpenOrder }: { row: CoinHistoryRow; onOpenOrder?: () => void }) {
  const added = row.amount > 0;
  const meta = REASONS[row.reason] ?? REASONS.other;
  const detail = [dayLabel(row.createdAt), row.orderCode ? `Order ${row.orderCode}` : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <Pressable
      onPress={onOpenOrder}
      disabled={!onOpenOrder}
      accessibilityRole={onOpenOrder ? "button" : undefined}
      accessibilityLabel={`${rowLabel(row)}, ${added ? "plus" : "minus"} ${formatCoins(row.amount)} coins`}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.icon}>
        <LineIcon name={meta.icon} size={18} color={colors.caramel} />
      </View>
      <View style={styles.rowText}>
        {/* label = 14/18 · body-xs = 12/16 */}
        <Typography variation="label" numberOfLines={1} style={styles.rowTitle}>
          {rowLabel(row)}
        </Typography>
        <Typography variation="body-xs" numberOfLines={1} style={styles.rowDetail}>
          {detail}
        </Typography>
      </View>
      <View style={styles.rowAmount}>
        <Typography variation="label" style={[styles.amount, { color: added ? colors.successText : colors.errorText }]}>
          {added ? "+" : "−"}
          {formatCoins(row.amount)}
        </Typography>
        <Typography variation="body-xs" style={styles.rowDetail}>
          Bal {formatCoins(row.balanceAfter)}
        </Typography>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: spacing.lg },
  balance: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.tanLine,
    backgroundColor: colors.tanWash,
  },
  balanceText: { gap: 2 },
  balanceLabel: { color: colors.caramel },
  balanceValue: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  rowPressed: { backgroundColor: colors.canvasSunk },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.tanWash,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { color: colors.ink },
  rowDetail: { color: colors.inkSoft },
  rowAmount: { alignItems: "flex-end", gap: 2 },
  amount: { fontFamily: fonts.bold, fontVariant: ["tabular-nums"] },
});
