import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  BATCH_SIZE,
  FLUSH_MS,
  MAX_QUEUE,
  SESSION_GAP_MS,
  currentSessionId,
  enqueueEvent,
  flushEvents,
  handleBackground,
  handleForeground,
  queuedEventsForTests,
  resetSinkForTests,
  restoreSavedEvents,
  setEventWriterForTests,
  type EventRow,
} from "../sink";

const QUEUE_KEY = "@thriftverse/analytics/queue";

const row = (n: number): EventRow => ({
  event_name: "product_viewed",
  params: { item_id: `p${n}` },
  session_id: "s1",
  platform: "android",
  app_version: "1.4.1 (2)",
  active_role: "buyer",
  account_type: "closet",
  roles: "buyer,seller",
  screen: "product/[id]",
  client_ts: "2026-12-09T10:00:00.000Z",
});
const ids = (rows: readonly EventRow[]) => rows.map((r) => r.params.item_id);

/** Records every batch written; `fail` decides per batch whether to throw. */
function recorder(fail: (rows: EventRow[]) => unknown = () => null) {
  const batches: EventRow[][] = [];
  const writer = jest.fn(async (rows: EventRow[]) => {
    const error = fail(rows);
    if (error) throw error;
    batches.push(rows);
  });
  setEventWriterForTests(writer);
  return { batches, writer, sent: () => batches.flat() };
}

const offline = () => new TypeError("Network request failed");
const pg = (code: string) => ({ code, message: code });

beforeEach(async () => {
  jest.useFakeTimers();
  resetSinkForTests();
  await AsyncStorage.clear();
});

afterEach(() => {
  setEventWriterForTests(null);
  jest.useRealTimers();
});

describe("sending", () => {
  it("waits FLUSH_MS and sends what has queued in one batch", async () => {
    const { batches } = recorder();
    enqueueEvent(row(1));
    enqueueEvent(row(2));
    expect(batches).toHaveLength(0);
    jest.advanceTimersByTime(FLUSH_MS);
    await flushEvents();
    expect(batches.map(ids)).toEqual([["p1", "p2"]]);
    expect(queuedEventsForTests()).toHaveLength(0);
  });

  it("sends at once when a batch fills, BATCH_SIZE at a time", async () => {
    const { batches } = recorder();
    for (let n = 0; n < BATCH_SIZE * 2 + 3; n++) enqueueEvent(row(n));
    await flushEvents();
    expect(batches.map((b) => b.length)).toEqual([BATCH_SIZE, BATCH_SIZE, 3]);
  });

  it("stamps one anonymous id per install and keeps it on the device", async () => {
    const { sent } = recorder();
    enqueueEvent(row(1));
    await flushEvents();
    const id = sent()[0].anonymous_id;
    expect(id).toEqual(expect.any(String));
    expect(await AsyncStorage.getItem("@thriftverse/analytics/device-id")).toBe(id);

    resetSinkForTests(); // a new launch: read back from the device
    enqueueEvent(row(2));
    await flushEvents();
    expect(sent()[1].anonymous_id).toBe(id);
  });

  it("never sends user_id (the database stamps it)", async () => {
    const { sent } = recorder();
    enqueueEvent(row(1));
    await flushEvents();
    expect(sent()[0]).not.toHaveProperty("user_id");
  });
});

describe("failures", () => {
  it("keeps events when offline and retries later, waiting longer each time", async () => {
    let down = true;
    const { writer, sent } = recorder(() => (down ? offline() : null));
    enqueueEvent(row(1));
    await flushEvents();
    expect(queuedEventsForTests()).toHaveLength(1);

    // First retry after 2 × FLUSH_MS, not FLUSH_MS.
    jest.advanceTimersByTime(FLUSH_MS);
    expect(writer).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(FLUSH_MS);
    await flushEvents();
    expect(writer).toHaveBeenCalledTimes(2);

    down = false;
    jest.advanceTimersByTime(FLUSH_MS * 4);
    await flushEvents();
    expect(ids(sent())).toEqual(["p1"]);
    expect(queuedEventsForTests()).toHaveLength(0);
  });

  it("drops a batch the database turns down for good (e.g. the table isn't there yet)", async () => {
    const { writer } = recorder(() => pg("PGRST205"));
    enqueueEvent(row(1));
    enqueueEvent(row(2));
    await flushEvents();
    expect(writer).toHaveBeenCalledTimes(1);
    expect(queuedEventsForTests()).toHaveLength(0);
  });

  it("keeps events when the login expired mid-request (PGRST3xx)", async () => {
    recorder(() => pg("PGRST301"));
    enqueueEvent(row(1));
    await flushEvents();
    expect(queuedEventsForTests()).toHaveLength(1);
  });

  it("loses only the row breaking a limit, not its whole batch", async () => {
    const { sent } = recorder((rows) => (rows.some((r) => r.params.item_id === "p2") ? pg("23514") : null));
    [1, 2, 3].forEach((n) => enqueueEvent(row(n)));
    await flushEvents();
    expect(ids(sent())).toEqual(["p1", "p3"]);
    expect(queuedEventsForTests()).toHaveLength(0);
  });

  it("keeps the rest when the connection drops while sending rows one by one", async () => {
    let calls = 0;
    const { sent } = recorder((rows) => {
      calls += 1;
      if (rows.length > 1) return pg("23514"); // bad row somewhere in the batch
      return calls === 2 ? null : offline(); // first row sent, then offline
    });
    [1, 2, 3].forEach((n) => enqueueEvent(row(n)));
    await flushEvents();
    expect(ids(sent())).toEqual(["p1"]);
    expect(ids(queuedEventsForTests())).toEqual(["p2", "p3"]);
  });

  it("keeps at most MAX_QUEUE events, dropping the oldest", async () => {
    recorder(() => offline());
    for (let n = 0; n < MAX_QUEUE + 10; n++) enqueueEvent(row(n));
    await flushEvents();
    const queued = queuedEventsForTests();
    expect(queued).toHaveLength(MAX_QUEUE);
    expect(queued[0].params.item_id).toBe("p10");
  });

  it("does not lose events queued or restored while a write is in flight", async () => {
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify([row(100)]));
    let release: () => void = () => {};
    let started: () => void = () => {};
    const writing = new Promise<void>((done) => (started = done));
    const batches: EventRow[][] = [];
    setEventWriterForTests(async (rows) => {
      if (!batches.length) {
        const held = new Promise<void>((done) => (release = done));
        started();
        await held;
      }
      batches.push(rows);
    });
    enqueueEvent(row(1));
    const first = flushEvents();
    await writing; // p1 is being written
    enqueueEvent(row(2));
    await restoreSavedEvents(); // puts p100 at the front of the queue
    release();
    await first;
    await flushEvents();
    expect(batches.flat().map((r) => r.params.item_id).sort()).toEqual(["p1", "p100", "p2"]);
    expect(queuedEventsForTests()).toHaveLength(0);
  });

  it("never throws", async () => {
    recorder(() => {
      throw new Error("writer exploded");
    });
    enqueueEvent(row(1));
    await expect(flushEvents()).resolves.toBeUndefined();
  });
});

describe("background and launch", () => {
  it("saves unsent events on background and sends them on the next launch", async () => {
    recorder(() => offline());
    enqueueEvent(row(1));
    enqueueEvent(row(2));
    await handleBackground();
    expect(JSON.parse((await AsyncStorage.getItem(QUEUE_KEY))!)).toHaveLength(2);

    resetSinkForTests(); // the app was closed; next launch
    const { sent } = recorder();
    await restoreSavedEvents();
    expect(ids(queuedEventsForTests())).toEqual(["p1", "p2"]);
    jest.advanceTimersByTime(FLUSH_MS);
    await flushEvents();
    expect(ids(sent())).toEqual(["p1", "p2"]);
    expect(await AsyncStorage.getItem(QUEUE_KEY)).toBeNull();
  });

  it("sends on background when online and saves nothing", async () => {
    const { sent } = recorder();
    enqueueEvent(row(1));
    await handleBackground();
    expect(ids(sent())).toEqual(["p1"]);
    expect(await AsyncStorage.getItem(QUEUE_KEY)).toBeNull();
  });

  it("ignores a broken saved queue", async () => {
    await AsyncStorage.setItem(QUEUE_KEY, "{not json");
    await expect(restoreSavedEvents()).resolves.toBeUndefined();
    expect(queuedEventsForTests()).toHaveLength(0);
  });
});

describe("sessions", () => {
  it("keeps the session for a short break and starts a new one after SESSION_GAP_MS", async () => {
    recorder();
    const first = currentSessionId();
    await handleBackground(1_000);
    expect(handleForeground(1_000 + SESSION_GAP_MS - 1)).toBe(false);
    expect(currentSessionId()).toBe(first);

    await handleBackground(5_000_000);
    expect(handleForeground(5_000_000 + SESSION_GAP_MS)).toBe(true);
    expect(currentSessionId()).not.toBe(first);
  });

  it("does not start a new session on a foreground without a background", () => {
    const first = currentSessionId();
    expect(handleForeground(Date.now() + SESSION_GAP_MS * 2)).toBe(false);
    expect(currentSessionId()).toBe(first);
  });
});
