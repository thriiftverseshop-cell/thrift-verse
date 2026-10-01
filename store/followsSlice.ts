import { importDeviceFollowsOnce } from "@/lib/follow-import";
import { fetchFollowingIds, setFollowing } from "@/lib/follows";
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

/**
 * Whom the signed-in user follows — one copy shared by every Follow button
 * (Explore, reels, public profiles, follower lists) and the Following count,
 * so they always agree. Toggles are optimistic and roll back if the write
 * fails. Mirrors savedProductsSlice.
 */
interface Toggle {
  follow: boolean;
  requestId: string;
  /** The write has landed; a load that starts from now on already includes it. */
  settled: boolean;
}

interface FollowsState {
  /** Whose follows these are; ids for any other user are ignored. */
  userId: string | null;
  ids: string[];
  status: "idle" | "loading" | "ready" | "unavailable";
  /** The newest load; an older one resolving late is ignored. */
  loadRequestId: string | null;
  /** The latest toggle per account that a load might not include yet — replayed over every load. */
  toggles: Record<string, Toggle>;
}

const initialState: FollowsState = { userId: null, ids: [], status: "idle", loadRequestId: null, toggles: {} };

type SliceState = { follows: FollowsState };

export const loadFollows = createAsyncThunk<
  string[],
  { userId: string; force?: boolean },
  { state: SliceState; rejectValue: string }
>(
  "follows/load",
  async (_arg, { rejectWithValue }) => {
    // Follows made on this phone before 047 move onto the account first.
    await importDeviceFollowsOnce();
    const ids = await fetchFollowingIds();
    return ids ?? rejectWithValue("unavailable");
  },
  {
    // Every Follow button asks on mount; only the first request runs.
    condition: ({ userId, force }, { getState }) => {
      const { follows } = getState();
      return force || follows.userId !== userId || follows.status === "idle";
    },
  },
);

// Writes for one account go out one at a time, so follow → unfollow → follow
// lands in the order tapped instead of racing.
const writeQueues = new Map<string, Promise<unknown>>();

export const toggleFollow = createAsyncThunk<
  true,
  { userId: string; targetId: string; follow: boolean },
  { rejectValue: string }
>("follows/toggle", async ({ userId, targetId, follow }, { rejectWithValue }) => {
  const key = `${userId}:${targetId}`;
  const write = (writeQueues.get(key) ?? Promise.resolve())
    .catch(() => {})
    .then(() => setFollowing(userId, targetId, follow));
  writeQueues.set(key, write);
  try {
    return (await write) ? true : rejectWithValue("failed");
  } finally {
    if (writeQueues.get(key) === write) writeQueues.delete(key);
  }
});

function apply(state: FollowsState, targetId: string, follow: boolean) {
  const without = state.ids.filter((id) => id !== targetId);
  state.ids = follow ? [targetId, ...without] : without;
}

const followsSlice = createSlice({
  name: "follows",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadFollows.pending, (state, { meta }) => {
        if (state.userId !== meta.arg.userId) {
          state.userId = meta.arg.userId;
          state.ids = [];
          state.toggles = {};
          state.status = "idle";
        }
        state.loadRequestId = meta.requestId;
        // Writes that already landed are in what this load reads.
        for (const [targetId, toggle] of Object.entries(state.toggles)) {
          if (toggle.settled) delete state.toggles[targetId];
        }
        if (state.status !== "ready") state.status = "loading";
      })
      .addCase(loadFollows.fulfilled, (state, { payload, meta }) => {
        if (state.userId !== meta.arg.userId || state.loadRequestId !== meta.requestId) return;
        state.ids = payload;
        for (const [targetId, toggle] of Object.entries(state.toggles)) apply(state, targetId, toggle.follow);
        state.status = "ready";
      })
      .addCase(loadFollows.rejected, (state, { meta }) => {
        if (state.userId === meta.arg.userId && state.status !== "ready") state.status = "unavailable";
      })
      .addCase(toggleFollow.pending, (state, { meta }) => {
        if (state.userId !== meta.arg.userId) return;
        state.toggles[meta.arg.targetId] = { follow: meta.arg.follow, requestId: meta.requestId, settled: false };
        apply(state, meta.arg.targetId, meta.arg.follow);
      })
      .addCase(toggleFollow.fulfilled, (state, { meta }) => {
        const toggle = state.toggles[meta.arg.targetId];
        if (toggle?.requestId === meta.requestId) toggle.settled = true;
      })
      .addCase(toggleFollow.rejected, (state, { meta }) => {
        // Only the newest toggle rolls back; an older failure is already
        // superseded by what the user tapped since.
        if (state.userId !== meta.arg.userId || state.toggles[meta.arg.targetId]?.requestId !== meta.requestId) return;
        delete state.toggles[meta.arg.targetId];
        apply(state, meta.arg.targetId, !meta.arg.follow);
      });
  },
});

export default followsSlice.reducer;
