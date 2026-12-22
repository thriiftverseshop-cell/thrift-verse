import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState } from "react-native";
import { supabase } from "@/lib/supabase";

/**
 * Feature switches an admin sets in the dashboard (Settings → Features),
 * stored in app_feature_flags (091). No React here: lib/feature-flags.ts reads
 * them through useSyncExternalStore.
 *
 * - The last values are kept on the phone, so a cold start shows them at once.
 * - They're fetched on first use and again whenever the app comes back to the
 *   foreground (at most once a minute), so an admin's change lands without a
 *   new build.
 * - Until anything is known (first launch offline, or 091 not applied) the
 *   snapshot is null and callers fall back to the build's own value.
 */

export type AdminFlags = Readonly<Record<string, boolean>>;

const STORAGE_KEY = "app-feature-flags:v1";
const REFRESH_MS = 60_000;

let flags: AdminFlags | null = null;
let lastFetch = 0;
let inFlight: Promise<void> | null = null;
let started = false;
const listeners = new Set<() => void>();

function sameFlags(a: AdminFlags | null, b: AdminFlags): boolean {
  if (!a) return false;
  const keys = Object.keys(b);
  return keys.length === Object.keys(a).length && keys.every((key) => a[key] === b[key]);
}

function publish(next: AdminFlags) {
  if (sameFlags(flags, next)) return;
  flags = next;
  listeners.forEach((listener) => listener());
}

/** The admin's switches, or null when nothing is known yet. Stable between changes. */
export function getAdminFlags(): AdminFlags | null {
  return flags;
}

/** Fetches the switches now (or joins a fetch already running). Never throws. */
export function refreshAdminFlags(): Promise<void> {
  if (inFlight) return inFlight;
  lastFetch = Date.now();
  inFlight = (async () => {
    try {
      const { data, error } = await supabase.from("app_feature_flags").select("key, enabled");
      // A missing table (091 not applied) or no network: keep what we had.
      if (error || !data) return;
      const next: Record<string, boolean> = {};
      for (const row of data as { key: string; enabled: boolean }[]) next[row.key] = row.enabled === true;
      publish(next);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (error) {
      console.warn("Couldn't load app feature switches:", error);
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

async function loadSaved() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    // A fetch that already finished wins over the saved copy.
    if (raw && !flags) publish(JSON.parse(raw));
  } catch {
    // A bad saved copy is simply ignored; the fetch replaces it.
  }
}

function start() {
  if (started) return;
  started = true;
  void loadSaved();
  void refreshAdminFlags();
  AppState.addEventListener("change", (state) => {
    if (state === "active" && Date.now() - lastFetch >= REFRESH_MS) void refreshAdminFlags();
  });
}

/** For useSyncExternalStore. The first subscriber starts loading. */
export function subscribeAdminFlags(listener: () => void): () => void {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
  };
}

/** Forget everything — for tests. */
export function resetAdminFlagsForTests() {
  flags = null;
  lastFetch = 0;
  inFlight = null;
  started = false;
  listeners.clear();
}
