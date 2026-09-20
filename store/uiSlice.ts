import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";

export type HomeMode = "buyer" | "seller";

const HOME_MODE_STORAGE_KEY = "@thriftverse/homeMode";

// One saved view per account. The choice used to be one value for the whole
// device and survived sign-out, so a store that once picked Buyer view put
// every store signing in after it on the closet layout.
const storageKeyFor = (userId: string) => `${HOME_MODE_STORAGE_KEY}:${userId}`;

interface UiState {
  // null = we don't know the user's preference yet (storage not read, no manual choice)
  homeMode: HomeMode | null;
  // true once hydrateHomeMode has finished, regardless of whether storage had a value
  hydrated: boolean;
  // true once the user has explicitly picked a mode (and we've persisted it)
  userOverride: boolean;
  // The account this view belongs to; null when signed out or browsing as a guest.
  userId: string | null;
}

const initialState: UiState = {
  homeMode: null,
  hydrated: false,
  userOverride: false,
  userId: null,
};

// Reads this account's saved view (if any). Dispatched by HomeModeSync each
// time the signed-in account changes. Returns null when the account has never
// explicitly chosen — home.tsx then derives the default from
// profile.seller_type via applyDefaultFromSellerType.
export const hydrateHomeMode = createAsyncThunk<HomeMode | null, string | null>(
  "ui/hydrateHomeMode",
  async (userId) => {
    // The old device-wide value can belong to anyone; drop it.
    await AsyncStorage.removeItem(HOME_MODE_STORAGE_KEY);
    if (!userId) return null;
    const stored = await AsyncStorage.getItem(storageKeyFor(userId));
    if (stored === "buyer" || stored === "seller") return stored;
    return null;
  },
);

export const setHomeMode = createAsyncThunk<HomeMode, HomeMode, { state: { ui: UiState } }>(
  "ui/setHomeMode",
  async (mode, { getState }) => {
    const { userId } = getState().ui;
    if (userId) await AsyncStorage.setItem(storageKeyFor(userId), mode);
    return mode;
  },
);

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    // Called after the profile loads — assigns a default mode based on the
    // user's seller_type, but ONLY if the user hasn't explicitly chosen one
    // already (so we never override a deliberate toggle).
    applyDefaultFromSellerType: (
      state,
      action: PayloadAction<"store" | "closet" | "" | null | undefined>,
    ) => {
      if (state.userOverride) return;
      const sellerType = action.payload;
      // Only an explicit "store" seller defaults to the seller dashboard.
      // Everyone else — closet buyers AND new/incomplete profiles whose
      // seller_type is still empty/null — defaults to the buyer marketplace.
      // (New users must land in buyer mode, never seller mode, on first launch.)
      state.homeMode = sellerType === "store" ? "seller" : "buyer";
    },
  },
  extraReducers: (builder) => {
    // A different account (or none): start from a clean slate, so the last
    // account's view never carries over.
    builder.addCase(hydrateHomeMode.pending, (state, action) => {
      state.userId = action.meta.arg;
      state.homeMode = null;
      state.userOverride = false;
      state.hydrated = false;
    });
    builder.addCase(hydrateHomeMode.fulfilled, (state, action) => {
      // A read for an account that has since signed out lands late; ignore it.
      if (action.meta.arg !== state.userId) return;
      state.hydrated = true;
      if (action.payload) {
        state.homeMode = action.payload;
        state.userOverride = true;
      }
    });
    builder.addCase(hydrateHomeMode.rejected, (state, action) => {
      if (action.meta.arg === state.userId) state.hydrated = true;
    });
    builder.addCase(setHomeMode.pending, (state, action) => {
      state.homeMode = action.meta.arg;
      state.userOverride = true;
    });
    builder.addCase(setHomeMode.fulfilled, (state, action) => {
      state.homeMode = action.payload;
      state.userOverride = true;
    });
  },
});

export const { applyDefaultFromSellerType } = uiSlice.actions;
export default uiSlice.reducer;
