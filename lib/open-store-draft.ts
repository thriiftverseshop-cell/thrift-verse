import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Store-signup draft (verify-then-create).
 *
 * Between step 1 and the OTP in step 2 there is no profile row to save into —
 * the account does not exist yet — so the store's own answers live here. Step 1
 * writes on every keystroke (debounced), which is what makes its "Saved as you
 * go" promise true before any account exists.
 *
 * Deliberately NOT the shared `signupDraft`: the app initializer reads that one
 * as "resume the CLOSET OTP screen", which would land a store signup on
 * signup-step2 and build a closet profile out of it.
 *
 * The PASSWORD is never stored on disk. Supabase already holds it on the
 * unconfirmed auth user created by signUp(), and it is never needed again.
 */
const STORE_DRAFT_KEY = "@thriftverse:open_store_draft";

export interface StoreSignupDraft {
  /** Local file URI; uploaded once the account exists. */
  storeLogo: string;
  storeName: string;
  username: string;
  email: string;
  phoneNumber: string;
  /**
   * True only once signUp() has run and a code is actually in the user's inbox.
   *
   * Load-bearing for resume: without it, typing an address into step 1 and
   * leaving would send the user to an OTP screen waiting on a code that was
   * never sent. A draft is resumable at step 2 only when this is set.
   */
  awaitingVerification?: boolean;
}

export async function getStoreSignupDraft(): Promise<StoreSignupDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(STORE_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as StoreSignupDraft) : null;
  } catch (e) {
    console.warn("[openStoreDraft] read failed:", e);
    return null;
  }
}

/**
 * Merge into the stored draft. A merge, not a replace: the autosave writes form
 * fields while `awaitingVerification` is owned by the submit path, and a blind
 * overwrite from either side would drop the other's work.
 */
export async function patchStoreSignupDraft(
  patch: Partial<StoreSignupDraft>,
): Promise<void> {
  try {
    const current = (await getStoreSignupDraft()) ?? {};
    await AsyncStorage.setItem(
      STORE_DRAFT_KEY,
      JSON.stringify({ ...current, ...patch }),
    );
  } catch (e) {
    console.warn("[openStoreDraft] save failed:", e);
  }
}

export async function clearStoreSignupDraft(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORE_DRAFT_KEY);
  } catch (e) {
    console.warn("[openStoreDraft] clear failed:", e);
  }
}
