import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Persisted signup draft (verify-then-create flow).
 *
 * Between entering details (step 1) and verifying the emailed code (step 2) the
 * real account (profile) does not exist yet. We persist the non-sensitive draft
 * to AsyncStorage so the input fields stay prefilled if the user backs out or the
 * app is killed/reloaded. The PASSWORD is never stored on disk — Supabase already
 * holds it on the unconfirmed auth user created by signUp(), and we never need it
 * again after verification.
 */
const SIGNUP_DRAFT_KEY = "@thriftverse:signup_draft";

export interface SignupDraft {
  name: string;
  email: string;
  /** WhatsApp number (10 digits, no prefix) collected in step 1. */
  phone?: string;
}

export async function saveSignupDraft(draft: SignupDraft): Promise<void> {
  try {
    await AsyncStorage.setItem(SIGNUP_DRAFT_KEY, JSON.stringify(draft));
  } catch (e) {
    console.warn("[signupDraft] save failed:", e);
  }
}

export async function getSignupDraft(): Promise<SignupDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(SIGNUP_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as SignupDraft) : null;
  } catch (e) {
    console.warn("[signupDraft] read failed:", e);
    return null;
  }
}

export async function clearSignupDraft(): Promise<void> {
  try {
    await AsyncStorage.removeItem(SIGNUP_DRAFT_KEY);
  } catch (e) {
    console.warn("[signupDraft] clear failed:", e);
  }
}
