import { configureStore } from "@reduxjs/toolkit";

import { importDeviceFollowsOnce } from "@/lib/follow-import";
import { fetchFollowingIds, setFollowing } from "@/lib/follows";
import reducer, { loadFollows, toggleFollow } from "../followsSlice";

jest.mock("@/lib/follows", () => ({
  fetchFollowingIds: jest.fn(),
  setFollowing: jest.fn(),
}));
jest.mock("@/lib/follow-import", () => ({
  importDeviceFollowsOnce: jest.fn(() => Promise.resolve()),
}));

const fetchIds = fetchFollowingIds as jest.Mock;
const setFollow = setFollowing as jest.Mock;
const USER = "user-1";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

function makeStore() {
  return configureStore({ reducer: { follows: reducer } });
}

async function loadedStore(ids: string[], userId = USER) {
  const store = makeStore();
  fetchIds.mockResolvedValueOnce(ids);
  await store.dispatch(loadFollows({ userId }));
  return store;
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("followsSlice — Follow buttons stay in step with the server", () => {
  beforeEach(() => {
    fetchIds.mockReset();
    setFollow.mockReset();
  });

  it("imports the phone's old follows before reading the account's", async () => {
    await loadedStore(["a"]);
    expect(importDeviceFollowsOnce).toHaveBeenCalled();
  });

  it("sends follow → unfollow in the order it was tapped", async () => {
    const store = await loadedStore([]);
    const order: string[] = [];
    const follow = deferred<boolean>();
    setFollow.mockImplementation((_u: string, _t: string, on: boolean) => {
      order.push(on ? "follow" : "unfollow");
      return on ? follow.promise : Promise.resolve(true);
    });

    const first = store.dispatch(toggleFollow({ userId: USER, targetId: "s1", follow: true }));
    const second = store.dispatch(toggleFollow({ userId: USER, targetId: "s1", follow: false }));
    await flush();
    expect(order).toEqual(["follow"]); // the unfollow waits its turn

    follow.resolve(true);
    await Promise.all([first, second]);
    expect(order).toEqual(["follow", "unfollow"]);
    expect(store.getState().follows.ids).toEqual([]);
  });

  it("keeps a follow tapped while the list is still loading", async () => {
    const store = makeStore();
    const load = deferred<string[]>();
    fetchIds.mockReturnValueOnce(load.promise);
    setFollow.mockResolvedValue(true);

    const loading = store.dispatch(loadFollows({ userId: USER }));
    await flush();
    await store.dispatch(toggleFollow({ userId: USER, targetId: "s2", follow: true }));
    load.resolve(["s1"]); // read before the follow landed
    await loading;

    expect(store.getState().follows.ids).toEqual(["s2", "s1"]);
  });

  it("rolls back a failed follow", async () => {
    const store = await loadedStore([]);
    setFollow.mockResolvedValue(false);

    await store.dispatch(toggleFollow({ userId: USER, targetId: "s1", follow: true }));

    expect(store.getState().follows.ids).toEqual([]);
    expect(store.getState().follows.toggles).toEqual({});
  });

  it("doesn't let an older failure undo a newer tap", async () => {
    const store = await loadedStore([]);
    const follow = deferred<boolean>();
    setFollow.mockImplementation((_u: string, _t: string, on: boolean) => (on ? follow.promise : Promise.resolve(true)));

    const first = store.dispatch(toggleFollow({ userId: USER, targetId: "s1", follow: true }));
    const second = store.dispatch(toggleFollow({ userId: USER, targetId: "s1", follow: false }));
    follow.resolve(false);
    await Promise.all([first, second]);

    expect(store.getState().follows.ids).toEqual([]);
  });

  it("starts empty for the next account on the same phone", async () => {
    const store = await loadedStore(["s1"]);
    fetchIds.mockResolvedValueOnce(["s9"]);
    await store.dispatch(loadFollows({ userId: "user-2" }));

    expect(store.getState().follows).toMatchObject({ userId: "user-2", ids: ["s9"] });
  });

  it("marks the list unavailable when it can't load (migration not applied)", async () => {
    const store = makeStore();
    fetchIds.mockResolvedValueOnce(null);
    await store.dispatch(loadFollows({ userId: USER }));

    expect(store.getState().follows.status).toBe("unavailable");
  });
});
