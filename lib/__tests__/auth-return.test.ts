import AsyncStorage from "@react-native-async-storage/async-storage";

import { consumeReturnTo, setReturnTo } from "../auth-return";

const KEY = "@thriftverse:return_to";
const ONE_HOUR = 60 * 60 * 1000;

describe("auth-return — the guest's interrupted intent", () => {
  it("round-trips the path a guest was headed to", async () => {
    await setReturnTo("/checkout");
    await expect(consumeReturnTo()).resolves.toBe("/checkout");
  });

  it("consumes the intent exactly once", async () => {
    // Otherwise every later sign-in would yank the user back to a checkout they
    // already completed.
    await setReturnTo("/checkout");
    await consumeReturnTo();
    await expect(consumeReturnTo()).resolves.toBeNull();
  });

  it("returns null when nothing was saved", async () => {
    await expect(consumeReturnTo()).resolves.toBeNull();
  });

  it("ignores an intent older than the one-hour TTL", async () => {
    await AsyncStorage.setItem(
      KEY,
      JSON.stringify({ path: "/checkout", ts: Date.now() - ONE_HOUR - 1000 }),
    );
    await expect(consumeReturnTo()).resolves.toBeNull();
  });

  it("still accepts an intent just inside the TTL", async () => {
    await AsyncStorage.setItem(
      KEY,
      JSON.stringify({ path: "/checkout", ts: Date.now() - (ONE_HOUR - 5000) }),
    );
    await expect(consumeReturnTo()).resolves.toBe("/checkout");
  });

  it("clears an expired intent instead of leaving it to rot", async () => {
    await AsyncStorage.setItem(
      KEY,
      JSON.stringify({ path: "/checkout", ts: Date.now() - ONE_HOUR - 1000 }),
    );
    await consumeReturnTo();
    await expect(AsyncStorage.getItem(KEY)).resolves.toBeNull();
  });

  it("survives a corrupt or half-written entry", async () => {
    await AsyncStorage.setItem(KEY, "{not json");
    await expect(consumeReturnTo()).resolves.toBeNull();
  });

  it("rejects an entry missing either field", async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ ts: Date.now() }));
    await expect(consumeReturnTo()).resolves.toBeNull();

    await AsyncStorage.setItem(KEY, JSON.stringify({ path: "/checkout" }));
    await expect(consumeReturnTo()).resolves.toBeNull();
  });

  it("overwrites a previous intent rather than queueing", async () => {
    await setReturnTo("/checkout");
    await setReturnTo("/product/42");
    await expect(consumeReturnTo()).resolves.toBe("/product/42");
  });
});
