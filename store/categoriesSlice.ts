import { getCategories } from "@/lib/api-helpers";
import { Category } from "@/lib/types/database";
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

interface CategoriesState {
  // Last successfully loaded categories. Kept as a cache so the seller form
  // still has options if a later refresh fails (e.g. offline).
  categories: Category[];
  loading: boolean;
  error: string | null;
  loaded: boolean;
}

const initialState: CategoriesState = {
  categories: [],
  loading: false,
  error: null,
  loaded: false,
};

// Fetch active categories (used at app startup and by the product forms)
export const fetchCategories = createAsyncThunk(
  "categories/fetchCategories",
  async () => {
    return await getCategories();
  },
);

const categoriesSlice = createSlice({
  name: "categories",
  initialState,
  reducers: {
    clearCategories: (state) => {
      state.categories = [];
      state.error = null;
      state.loaded = false;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(fetchCategories.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchCategories.fulfilled, (state, action) => {
      state.loading = false;
      state.loaded = true;
      // Don't wipe a good cache if a refresh returns empty due to an error
      if (action.payload.length > 0 || !state.categories.length) {
        state.categories = action.payload;
      }
    });
    builder.addCase(fetchCategories.rejected, (state, action) => {
      state.loading = false;
      state.error = action.error.message ?? "Failed to fetch categories";
    });
  },
});

export const { clearCategories } = categoriesSlice.actions;

export default categoriesSlice.reducer;
