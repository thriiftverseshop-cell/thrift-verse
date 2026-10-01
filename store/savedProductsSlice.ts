import { fetchSavedProductIds, setProductSaved } from "@/lib/saved-products";
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

/**
 * Which listings the signed-in user has hearted — one copy shared by every
 * heart in the app (Home, Explore, profile Saved), so they always agree.
 * Toggles are optimistic and roll back if the write fails.
 */
interface Toggle {
  save: boolean;
  requestId: string;
  /** The write has landed; a load that starts from now on already includes it. */
  settled: boolean;
}

interface SavedProductsState {
  /** Whose ids these are; ids for any other user are ignored. */
  userId: string | null;
  ids: string[];
  status: "idle" | "loading" | "ready" | "unavailable";
  /** The newest load; an older one resolving late is ignored. */
  loadRequestId: string | null;
  /**
   * The latest toggle per listing that a load might not include yet. Replayed
   * over every load result, so a heart tapped while ids load isn't undone.
   */
  toggles: Record<string, Toggle>;
}

const initialState: SavedProductsState = { userId: null, ids: [], status: "idle", loadRequestId: null, toggles: {} };

type SliceState = { savedProducts: SavedProductsState };

export const loadSavedProducts = createAsyncThunk<
  string[],
  { userId: string; force?: boolean },
  { state: SliceState; rejectValue: string }
>(
  "savedProducts/load",
  async ({ userId }, { rejectWithValue }) => {
    const ids = await fetchSavedProductIds(userId);
    return ids ?? rejectWithValue("unavailable");
  },
  {
    // Every heart asks for the ids on mount; only the first request runs.
    condition: ({ userId, force }, { getState }) => {
      const { savedProducts } = getState();
      return force || savedProducts.userId !== userId || savedProducts.status === "idle";
    },
  },
);

// Writes for one listing go out one at a time, so a quick unsave → Undo lands
// in that order instead of racing (a late DELETE would unsave it for good).
const writeQueues = new Map<string, Promise<unknown>>();

export const toggleSavedProduct = createAsyncThunk<
  true,
  { userId: string; productId: string; save: boolean },
  { rejectValue: string }
>("savedProducts/toggle", async ({ userId, productId, save }, { rejectWithValue }) => {
  const key = `${userId}:${productId}`;
  const write = (writeQueues.get(key) ?? Promise.resolve())
    .catch(() => {})
    .then(() => setProductSaved(userId, productId, save));
  writeQueues.set(key, write);
  try {
    return (await write) ? true : rejectWithValue("failed");
  } finally {
    if (writeQueues.get(key) === write) writeQueues.delete(key);
  }
});

function apply(state: SavedProductsState, productId: string, save: boolean) {
  const without = state.ids.filter((id) => id !== productId);
  state.ids = save ? [productId, ...without] : without;
}

const savedProductsSlice = createSlice({
  name: "savedProducts",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadSavedProducts.pending, (state, { meta }) => {
        if (state.userId !== meta.arg.userId) {
          state.userId = meta.arg.userId;
          state.ids = [];
          state.toggles = {};
        }
        state.loadRequestId = meta.requestId;
        // Writes that already landed are in what this load reads.
        for (const [productId, toggle] of Object.entries(state.toggles)) {
          if (toggle.settled) delete state.toggles[productId];
        }
        if (state.status !== "ready") state.status = "loading";
      })
      .addCase(loadSavedProducts.fulfilled, (state, { payload, meta }) => {
        if (state.userId !== meta.arg.userId || state.loadRequestId !== meta.requestId) return;
        state.ids = payload;
        for (const [productId, toggle] of Object.entries(state.toggles)) apply(state, productId, toggle.save);
        state.status = "ready";
      })
      .addCase(loadSavedProducts.rejected, (state, { meta }) => {
        if (state.userId === meta.arg.userId && state.status !== "ready") state.status = "unavailable";
      })
      .addCase(toggleSavedProduct.pending, (state, { meta }) => {
        if (state.userId !== meta.arg.userId) return;
        state.toggles[meta.arg.productId] = { save: meta.arg.save, requestId: meta.requestId, settled: false };
        apply(state, meta.arg.productId, meta.arg.save);
      })
      .addCase(toggleSavedProduct.fulfilled, (state, { meta }) => {
        const toggle = state.toggles[meta.arg.productId];
        if (toggle?.requestId === meta.requestId) toggle.settled = true;
      })
      .addCase(toggleSavedProduct.rejected, (state, { meta }) => {
        // Only the newest toggle rolls back; an older failure is already
        // superseded by what the user tapped since.
        if (state.userId !== meta.arg.userId || state.toggles[meta.arg.productId]?.requestId !== meta.requestId) return;
        delete state.toggles[meta.arg.productId];
        apply(state, meta.arg.productId, !meta.arg.save);
      });
  },
});

export default savedProductsSlice.reducer;
