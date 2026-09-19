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
  /** When the draft was written (epoch ms). Absent on pre-TTL drafts. */
  savedAt?: number;
}

/**
 * How long a draft may still send the user back to the OTP screen.
 *
 * Migration 026 purges unconfirmed users after 30 minutes, so past that window
 * the emailed code and the placeholder account behind it are both gone and
 * resuming lands on a screen nothing can complete. Kept under the purge window
 * so we never resume a draft the server is about to delete.
 */
export const SIGNUP_DRAFT_RESUME_MS = 25 * 60 * 1000;

/**
 * Should this draft pull the user back into verification on launch?
 *
 * Only a draft that is both present and recent. An expired one — or one written
 * before this timestamp existed — still prefills step 1, but must not hijack
 * the launch: a draft can outlive its purpose (the address turned out to be
 * already registered, the user gave up and wants to sign in), and an unbounded
 * one traps them on an OTP screen every single launch with no way past it.
 */
export function isSignupDraftResumable(draft: SignupDraft | null): boolean {
  if (!draft?.email || !draft.savedAt) return false;
  return Date.now() - draft.savedAt < SIGNUP_DRAFT_RESUME_MS;
}

export async function saveSignupDraft(draft: SignupDraft): Promise<void> {
  try {
    const stamped: SignupDraft = { ...draft, savedAt: Date.now() };
    await AsyncStorage.setItem(SIGNUP_DRAFT_KEY, JSON.stringify(stamped));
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
