import { configureStore } from "@reduxjs/toolkit";

import { fetchSavedProductIds, setProductSaved } from "@/lib/saved-products";
import reducer, { loadSavedProducts, toggleSavedProduct } from "../savedProductsSlice";

jest.mock("@/lib/saved-products", () => ({
  fetchSavedProductIds: jest.fn(),
  setProductSaved: jest.fn(),
}));

const fetchIds = fetchSavedProductIds as jest.Mock;
const setSaved = setProductSaved as jest.Mock;
const USER = "user-1";

/** A promise the test resolves by hand, to control the order requests land in. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

function makeStore() {
  return configureStore({ reducer: { savedProducts: reducer } });
}

async function loadedStore(ids: string[]) {
  const store = makeStore();
  fetchIds.mockResolvedValueOnce(ids);
  await store.dispatch(loadSavedProducts({ userId: USER }));
  return store;
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("savedProductsSlice — hearts stay in step with the server", () => {
  it("sends a quick unsave → Undo in the order it was tapped", async () => {
    // Otherwise a DELETE that lands after the re-save unsaves it for good.
    const store = await loadedStore(["p1"]);
    const order: string[] = [];
    const unsave = deferred<boolean>();
    setSaved.mockImplementation((_u: string, _p: string, save: boolean) => {
      order.push(save ? "save" : "unsave");
      return save ? Promise.resolve(true) : unsave.promise;
    });

    const first = store.dispatch(toggleSavedProduct({ userId: USER, productId: "p1", save: false }));
    const undo = store.dispatch(toggleSavedProduct({ userId: USER, productId: "p1", save: true }));
    await flush();
    expect(order).toEqual(["unsave"]); // the save waits its turn

    unsave.resolve(true);
    await Promise.all([first, undo]);
    expect(order).toEqual(["unsave", "save"]);
    expect(store.getState().savedProducts.ids).toEqual(["p1"]);
  });

  it("keeps a heart tapped while the ids are still loading", async () => {
    const store = makeStore();
    const load = deferred<string[]>();
    fetchIds.mockReturnValueOnce(load.promise);
    setSaved.mockResolvedValue(true);

    const loading = store.dispatch(loadSavedProducts({ userId: USER }));
    await store.dispatch(toggleSavedProduct({ userId: USER, productId: "p2", save: true }));
    load.resolve(["p1"]); // read before the save landed
    await loading;

    expect(store.getState().savedProducts.ids).toEqual(["p2", "p1"]);
  });

  it("keeps an unsave tapped while the ids are still loading", async () => {
    const store = await loadedStore(["p1"]);
    const reload = deferred<string[]>();
    fetchIds.mockReturnValueOnce(reload.promise);
    setSaved.mockResolvedValue(true);

    const loading = store.dispatch(loadSavedProducts({ userId: USER, force: true }));
    await store.dispatch(toggleSavedProduct({ userId: USER, productId: "p1", save: false }));
    reload.resolve(["p1"]);
    await loading;

    expect(store.getState().savedProducts.ids).toEqual([]);
  });

  it("ignores an older load that resolves after a newer one", async () => {
    const store = makeStore();
    const stale = deferred<string[]>();
    fetchIds.mockReturnValueOnce(stale.promise).mockResolvedValueOnce(["fresh"]);

    const older = store.dispatch(loadSavedProducts({ userId: USER }));
    await store.dispatch(loadSavedProducts({ userId: USER, force: true }));
    stale.resolve(["stale"]);
    await older;

    expect(store.getState().savedProducts.ids).toEqual(["fresh"]);
  });

  it("rolls back a failed save", async () => {
    const store = await loadedStore([]);
    setSaved.mockResolvedValue(false);

    await store.dispatch(toggleSavedProduct({ userId: USER, productId: "p1", save: true }));

    expect(store.getState().savedProducts.ids).toEqual([]);
    expect(store.getState().savedProducts.toggles).toEqual({});
  });

  it("doesn't let an older failure undo a newer tap", async () => {
    const store = await loadedStore([]);
    const save = deferred<boolean>();
    setSaved.mockImplementation((_u: string, _p: string, s: boolean) => (s ? save.promise : Promise.resolve(true)));

    const first = store.dispatch(toggleSavedProduct({ userId: USER, productId: "p1", save: true }));
    const second = store.dispatch(toggleSavedProduct({ userId: USER, productId: "p1", save: false }));
    save.resolve(false);
    await Promise.all([first, second]);

    // The user's last tap was "unsave", and that write succeeded.
    expect(store.getState().savedProducts.ids).toEqual([]);
  });
});
