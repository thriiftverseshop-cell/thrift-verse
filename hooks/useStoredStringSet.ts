import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

/** Storage keys for the device-only sets, so every screen reads the same one. */
export const STORED_SETS = {
  followedStores: "explore.followedStores",
  savedSearches: "explore.savedSearches",
} as const;

type Listener = (values: string[]) => void;
const listeners = new Map<string, Set<Listener>>();
// The current set per key, once read from storage. Every toggle starts from
// here, never from a hook's own state (which is empty until the read lands).
const current = new Map<string, string[]>();
const reads = new Map<string, Promise<void>>();

function publish(storageKey: string, values: string[]) {
  current.set(storageKey, values);
  listeners.get(storageKey)?.forEach((listener) => listener(values));
}

function parse(raw: string | null): string[] {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return []; // corrupt — start over
  }
}

/** Reads the stored set once per key; later calls reuse that read. */
function readStored(storageKey: string): Promise<void> {
  let read = reads.get(storageKey);
  if (!read) {
    read = AsyncStorage.getItem(storageKey).then(
      (raw) => {
        if (!current.has(storageKey)) current.set(storageKey, parse(raw));
      },
      // Unreadable right now: try again next time rather than risk overwriting it.
      () => {
        reads.delete(storageKey);
      },
    );
    reads.set(storageKey, read);
  }
  return read;
}

/**
 * A set of strings saved on this device under `storageKey` — for front-end
 * stand-ins (followed stores, saved searches) until they have a backend.
 * Every mounted user of the same key stays in sync: follow a store in Explore
 * and the profile's Following count updates too.
 */
export function useStoredStringSet(storageKey: string) {
  const [values, setValues] = useState<string[]>(() => current.get(storageKey) ?? []);

  useEffect(() => {
    let active = true;
    const subscribers = listeners.get(storageKey) ?? new Set<Listener>();
    subscribers.add(setValues);
    listeners.set(storageKey, subscribers);

    readStored(storageKey).then(() => {
      if (active) setValues(current.get(storageKey) ?? []);
    });
    return () => {
      active = false;
      subscribers.delete(setValues);
    };
  }, [storageKey]);

  // Waits for the stored set, so a tap before it loads adds to it instead of replacing it.
  const toggle = useCallback(
    (value: string) => {
      readStored(storageKey).then(() => {
        const stored = current.get(storageKey);
        if (!stored) return;
        const next = stored.includes(value) ? stored.filter((v) => v !== value) : [...stored, value];
        publish(storageKey, next);
        AsyncStorage.setItem(storageKey, JSON.stringify(next)).catch(() => {});
      });
    },
    [storageKey],
  );

  const has = useCallback((value: string) => values.includes(value), [values]);

  // `values` is needed by callers that query by the set itself — the
  // Following reels feed asks the server for these ids.
  return { has, toggle, values, count: values.length };
}
