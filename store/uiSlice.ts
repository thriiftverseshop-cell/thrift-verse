import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";

export type HomeMode = "buyer" | "seller";

const HOME_MODE_STORAGE_KEY = "@thriftverse/homeMode";

interface UiState {
  // null = we don't know the user's preference yet (storage not read, no manual choice)
  homeMode: HomeMode | null;
  // true once hydrateHomeMode has finished, regardless of whether storage had a value
  hydrated: boolean;
  // true once the user has explicitly picked a mode (and we've persisted it)
  userOverride: boolean;
}

const initialState: UiState = {
  homeMode: null,
  hydrated: false,
  userOverride: false,
};

// Reads the persisted preference (if any). Returns null when the user has
// never explicitly chosen — in that case home.tsx will fall back to deriving
// the default from profile.seller_type via applyDefaultFromSellerType.
export const hydrateHomeMode = createAsyncThunk<HomeMode | null>(
  "ui/hydrateHomeMode",
  async () => {
    const stored = await AsyncStorage.getItem(HOME_MODE_STORAGE_KEY);
    if (stored === "buyer" || stored === "seller") return stored;
    return null;
  },
);

export const setHomeMode = createAsyncThunk<HomeMode, HomeMode>(
  "ui/setHomeMode",
  async (mode) => {
    await AsyncStorage.setItem(HOME_MODE_STORAGE_KEY, mode);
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
    builder.addCase(hydrateHomeMode.fulfilled, (state, action) => {
      state.hydrated = true;
      if (action.payload) {
        state.homeMode = action.payload;
        state.userOverride = true;
      }
    });
    builder.addCase(hydrateHomeMode.rejected, (state) => {
      state.hydrated = true;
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
