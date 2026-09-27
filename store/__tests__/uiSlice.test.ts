import AsyncStorage from "@react-native-async-storage/async-storage";
import { configureStore } from "@reduxjs/toolkit";

import reducer, { applyDefaultFromSellerType, hydrateHomeMode, setHomeMode } from "../uiSlice";

const STORE_A = "store-a";
const STORE_B = "store-b";

function makeStore() {
  return configureStore({ reducer: { ui: reducer } });
}

describe("uiSlice — each account keeps its own Buyer/Seller view", () => {
  it("a new store owner opens in Seller view, even after another store picked Buyer view", async () => {
    const store = makeStore();
    await store.dispatch(hydrateHomeMode(STORE_A));
    await store.dispatch(setHomeMode("buyer"));

    // Store A signs out, store B signs in on the same phone.
    await store.dispatch(hydrateHomeMode(null));
    await store.dispatch(hydrateHomeMode(STORE_B));
    expect(store.getState().ui.userOverride).toBe(false);

    store.dispatch(applyDefaultFromSellerType("store"));
    expect(store.getState().ui.homeMode).toBe("seller");
  });

  it("an account gets back the view it picked itself", async () => {
    const store = makeStore();
    await store.dispatch(hydrateHomeMode(STORE_A));
    await store.dispatch(setHomeMode("buyer"));

    await store.dispatch(hydrateHomeMode(null));
    await store.dispatch(hydrateHomeMode(STORE_A));
    expect(store.getState().ui).toMatchObject({ homeMode: "buyer", userOverride: true, hydrated: true });
  });

  it("puts a store that once saved Buyer view back in Seller view — stores can't switch", async () => {
    await AsyncStorage.setItem("@thriftverse/homeMode:store-a", "buyer");
    const store = makeStore();
    await store.dispatch(hydrateHomeMode(STORE_A));
    expect(store.getState().ui.homeMode).toBe("buyer");

    store.dispatch(applyDefaultFromSellerType("store"));
    expect(store.getState().ui.homeMode).toBe("seller");
  });

  it("ignores the old device-wide value, which could belong to anyone", async () => {
    await AsyncStorage.setItem("@thriftverse/homeMode", "buyer");
    const store = makeStore();
    await store.dispatch(hydrateHomeMode(STORE_A));

    expect(store.getState().ui).toMatchObject({ homeMode: null, userOverride: false, hydrated: true });
    expect(await AsyncStorage.getItem("@thriftverse/homeMode")).toBeNull();
  });

  it("drops a read that lands after the account changed", async () => {
    await AsyncStorage.setItem("@thriftverse/homeMode:store-a", "buyer");
    const store = makeStore();
    const staleRead = store.dispatch(hydrateHomeMode(STORE_A));
    const currentRead = store.dispatch(hydrateHomeMode(STORE_B));
    await Promise.all([staleRead, currentRead]);

    expect(store.getState().ui).toMatchObject({ userId: STORE_B, homeMode: null, userOverride: false });
  });
});
