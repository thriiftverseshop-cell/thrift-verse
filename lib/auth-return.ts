import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Where a guest was headed when they hit an account-gated action. Set when the
 * gate routes them to sign-in (see hooks/useAuthGate.ts) and consumed once,
 * after a successful sign-in, to send them back (signin.tsx / app/index.tsx).
 */
const RETURN_TO_KEY = "@thriftverse:return_to";

// Ignore intents older than this — a guest may abandon and return much later,
// and we don't want to yank them to a stale checkout on a future sign-in.
const RETURN_TO_TTL_MS = 60 * 60 * 1000; // 1 hour

export async function setReturnTo(path: string): Promise<void> {
  try {
    await AsyncStorage.setItem(
      RETURN_TO_KEY,
      JSON.stringify({ path, ts: Date.now() }),
    );
  } catch {
    // Non-fatal — sign-in just won't redirect back.
  }
}

/**
 * Returns the saved destination once (clearing it), or null if absent/expired.
 */
export async function consumeReturnTo(): Promise<string | null> {
  try {
    const raw = await AsyncStorage.getItem(RETURN_TO_KEY);
    if (!raw) return null;
    await AsyncStorage.removeItem(RETURN_TO_KEY);

    const { path, ts } = JSON.parse(raw) as { path?: string; ts?: number };
    if (!path || !ts) return null;
    if (Date.now() - ts > RETURN_TO_TTL_MS) return null;
    return path;
  } catch {
    return null;
  }
}
