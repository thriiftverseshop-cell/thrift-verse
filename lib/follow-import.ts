import AsyncStorage from "@react-native-async-storage/async-storage";
import { importFollows } from "@/lib/follows";

/**
 * Before 047, follows were saved on the phone under this key — one list for
 * the whole device. The first account to sign in after the update takes them
 * over; the key is deleted only once the server has them, so a failed or
 * not-yet-deployed import is retried on the next load. No React here.
 */
export const LEGACY_FOLLOWS_KEY = "explore.followedStores";

/** The server takes at most this many in one import (import_follows). */
const IMPORT_LIMIT = 500;

function parseIds(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string" && v.length > 0) : [];
  } catch {
    return [];
  }
}

export async function importDeviceFollowsOnce(): Promise<void> {
  let raw: string | null;
  try {
    raw = await AsyncStorage.getItem(LEGACY_FOLLOWS_KEY);
  } catch {
    return;
  }
  if (raw === null) return;

  const ids = [...new Set(parseIds(raw))].slice(0, IMPORT_LIMIT);
  const imported = ids.length === 0 ? 0 : await importFollows(ids);
  if (imported !== null) await AsyncStorage.removeItem(LEGACY_FOLLOWS_KEY).catch(() => {});
}
