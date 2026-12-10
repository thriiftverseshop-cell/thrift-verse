import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ParamValue } from "./params";

/**
 * Where analytics events are stored: the Supabase table analytics_events
 * (migration 083). Events are queued in memory and written in batches —
 * every FLUSH_MS, once BATCH_SIZE are waiting, and when the app goes to the
 * background — so tracking never waits on the network or slows a screen.
 *
 * - Unsent events are saved on the device when the app is backgrounded and
 *   sent on the next launch, so a closed app loses nothing.
 * - Offline or failing writes stay queued and are retried, waiting longer
 *   after each failure (up to MAX_RETRY_MS); the queue keeps at most
 *   MAX_QUEUE events, dropping the oldest.
 * - A batch the database turns down (a row breaking 083's limits, the table
 *   not created yet) is dropped, not retried; where one row is the problem,
 *   the rest of its batch is still sent.
 * - user_id is NOT sent: the database stamps it from the login (083's
 *   trigger). Guests are counted by anonymous_id, a random id per install.
 * - Nothing here ever throws.
 */

export type EventRow = {
  event_name: string;
  params: Record<string, ParamValue>;
  anonymous_id?: string | null;
  session_id: string;
  platform: string;
  app_version: string | null;
  active_role: string;
  account_type: string | null;
  roles: string | null;
  screen: string | null;
  client_ts: string;
};

type Writer = (rows: EventRow[]) => Promise<void>;

export const BATCH_SIZE = 25;
export const FLUSH_MS = 10_000;
export const MAX_QUEUE = 500;
export const MAX_RETRY_MS = 5 * 60 * 1000;
/** Back after this long in the background is a new session. */
export const SESSION_GAP_MS = 30 * 60 * 1000;

const QUEUE_KEY = "@thriftverse/analytics/queue";
const DEVICE_KEY = "@thriftverse/analytics/device-id";

let queue: EventRow[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let flushing: Promise<void> | null = null;
let deviceId: string | null = null;
let sessionId = randomId();
let backgroundedAt: number | null = null;
let savedOnDevice = false;
let failures = 0;

function randomId(): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Crypto = require("expo-crypto") as typeof import("expo-crypto");
    const id = Crypto.randomUUID();
    if (typeof id === "string" && id) return id;
  } catch {
    // Fall through.
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

// Required lazily: lib/supabase imports lib/analytics (for failed-request
// tracking), so a top-level import here would be circular.
const supabaseWriter: Writer = async (rows) => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { supabase } = require("../supabase") as typeof import("../supabase");
  const { error } = await supabase.from("analytics_events").insert(rows);
  if (error) throw error;
};

let write: Writer = supabaseWriter;

/** The session this event belongs to: new each launch and after a long break. */
export function currentSessionId(): string {
  return sessionId;
}

/** Adds an event to the queue. Sent within FLUSH_MS, or sooner when the batch fills. */
export function enqueueEvent(row: EventRow) {
  queue.push(row);
  if (queue.length > MAX_QUEUE) queue.splice(0, queue.length - MAX_QUEUE);
  if (queue.length >= BATCH_SIZE) void flushEvents();
  else schedule();
}

function schedule(delay = FLUSH_MS) {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    void flushEvents();
  }, delay);
}

function retryLater() {
  failures += 1;
  schedule(Math.min(FLUSH_MS * 2 ** failures, MAX_RETRY_MS));
}

/**
 * Did the database answer and say no (as opposed to the request not getting
 * through)? PostgREST and Postgres errors carry a code; network failures
 * don't. An expired login (PGRST3xx) is temporary, so it counts as a retry.
 */
function rejectedByServer(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && code !== "" && !code.startsWith("PGRST3");
}

/** Postgres data / constraint errors: something in a row, not the whole request. */
function rowProblem(error: unknown): boolean {
  const code = String((error as { code?: unknown } | null)?.code ?? "");
  return code.startsWith("22") || code.startsWith("23");
}

/**
 * Sends `rows` and returns the ones that are finished with — written, or
 * turned down for good — or null to try them all again later.
 */
async function send(rows: EventRow[], id: string): Promise<EventRow[] | null> {
  const stamp = (row: EventRow) => ({ ...row, anonymous_id: row.anonymous_id ?? id });
  try {
    await write(rows.map(stamp));
    return rows;
  } catch (error) {
    if (!rejectedByServer(error)) return null;
    if (rows.length === 1 || !rowProblem(error)) return rows;
  }
  // One bad row fails the whole insert: send them one at a time so only it is lost.
  const done: EventRow[] = [];
  for (const row of rows) {
    try {
      await write([stamp(row)]);
    } catch (error) {
      if (!rejectedByServer(error)) break;
    }
    done.push(row);
  }
  return done.length ? done : null;
}

async function anonymousId(): Promise<string> {
  if (deviceId) return deviceId;
  try {
    deviceId = await AsyncStorage.getItem(DEVICE_KEY);
    if (!deviceId) {
      deviceId = randomId();
      await AsyncStorage.setItem(DEVICE_KEY, deviceId);
    }
  } catch {
    deviceId = deviceId ?? randomId();
  }
  return deviceId;
}

/** Writes everything queued, a batch at a time. Concurrent calls share one run. */
export function flushEvents(): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    try {
      const id = await anonymousId();
      while (queue.length) {
        const batch = queue.slice(0, BATCH_SIZE);
        const done = await send(batch, id);
        // Removed by identity: the queue may have changed during the write.
        if (done) {
          const finished = new Set(done);
          queue = queue.filter((row) => !finished.has(row));
        }
        if (!done || done.length < batch.length) {
          // Offline: keep them and try later.
          retryLater();
          return;
        }
        failures = 0;
      }
      if (savedOnDevice) {
        savedOnDevice = false;
        await AsyncStorage.removeItem(QUEUE_KEY);
      }
    } catch {
      // Analytics only.
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

/** The app went to the background: send what we can, and keep the rest on the device. */
export async function handleBackground(now = Date.now()) {
  backgroundedAt = now;
  await flushEvents();
  try {
    if (queue.length) {
      await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
      savedOnDevice = true;
    }
  } catch {
    // Best effort.
  }
}

/** Back in the foreground. Returns true when a new session started (a long break). */
export function handleForeground(now = Date.now()): boolean {
  const away = backgroundedAt === null ? 0 : now - backgroundedAt;
  backgroundedAt = null;
  if (away < SESSION_GAP_MS) return false;
  sessionId = randomId();
  return true;
}

/** On launch: queue the events a previous run saved but never sent. */
export async function restoreSavedEvents() {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (!raw) return;
    await AsyncStorage.removeItem(QUEUE_KEY);
    const saved = JSON.parse(raw);
    if (Array.isArray(saved) && saved.length) {
      queue = [...saved.slice(-MAX_QUEUE), ...queue].slice(-MAX_QUEUE);
      schedule();
    }
  } catch {
    // Best effort.
  }
}

/** Test hooks. */
export function setEventWriterForTests(writer: Writer | null) {
  write = writer ?? supabaseWriter;
}
export function resetSinkForTests() {
  queue = [];
  if (timer) clearTimeout(timer);
  timer = null;
  flushing = null;
  deviceId = null;
  backgroundedAt = null;
  savedOnDevice = false;
  failures = 0;
  sessionId = randomId();
}
export function queuedEventsForTests(): readonly EventRow[] {
  return queue;
}
