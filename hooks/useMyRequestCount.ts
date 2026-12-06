import { useAuth } from "@/contexts/AuthContext";
import { getMyRequestCount } from "@/lib/buyer-requests";
import { useEffect, useSyncExternalStore } from "react";

/**
 * How many requests the signed-in buyer has posted, asked once per session and
 * shared by every "Make a request" card. A guest has posted none. null means
 * "can't tell" (still loading, the call failed, or 077 isn't applied yet).
 */

interface Snapshot {
  userId: string | null;
  count: number | null;
  loading: boolean;
  /** Asked already this session (even if the answer was null) — don't ask again. */
  checked: boolean;
}

const EMPTY: Snapshot = { userId: null, count: null, loading: false, checked: false };
let snapshot: Snapshot = EMPTY;
const listeners = new Set<() => void>();

function publish(next: Snapshot) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

async function load(userId: string): Promise<void> {
  publish({ userId, count: snapshot.userId === userId ? snapshot.count : null, loading: true, checked: true });
  const count = await getMyRequestCount();
  // An account switch while it was in flight wins.
  if (snapshot.userId === userId) publish({ userId, count, loading: false, checked: true });
}

/**
 * Called after a request is posted: count it at once (the card switches from
 * "first" to the plain look) and confirm with the server in the background.
 */
export function noteRequestPosted(userId: string) {
  if (snapshot.userId === userId) publish({ ...snapshot, count: (snapshot.count ?? 0) + 1 });
  void load(userId);
}

/** Tests only: forget the session's answer. */
export function resetMyRequestCountForTests() {
  snapshot = EMPTY;
}

export type RequestCardLook = "first" | "default";

export function useMyRequestCount(): { count: number | null; loading: boolean; look: RequestCardLook } {
  const { user, isGuest } = useAuth();
  const userId = isGuest ? null : (user?.id ?? null);
  const state = useSyncExternalStore(subscribe, () => snapshot);

  useEffect(() => {
    if (!userId) return;
    if (snapshot.userId === userId && snapshot.checked) return;
    void load(userId);
  }, [userId]);

  if (!userId) return { count: 0, loading: false, look: "first" };
  const mine = state.userId === userId;
  const count = mine ? state.count : null;
  const loading = !mine || state.loading;
  return { count, loading: loading && count === null, look: count === 0 ? "first" : "default" };
}
