import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@/lib/supabase";

/**
 * "Remember me" — the sign-in preference, in one place.
 *
 * Supabase persists the session unconditionally (`persistSession: true`), so
 * the checkbox cannot work by not-saving the session. Instead the preference is
 * recorded here and enforced once per cold start: opt out, and the stored
 * session is discarded at launch and you sign in again.
 *
 * A missing flag counts as remembered. Only an explicit opt-out ends a session,
 * so nobody who signed in before this shipped gets logged out by the upgrade.
 */

const REMEMBER_ME_KEY = "@thriftverse:remember_me";
const SAVED_EMAIL_KEY = "@thriftverse:saved_email";

export async function isRemembered(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(REMEMBER_ME_KEY)) !== "false";
  } catch {
    // Storage is unreadable — stay signed in rather than eject the user.
    return true;
  }
}

/** The email to prefill on the sign-in form, or null when not remembering. */
export async function getSavedEmail(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(SAVED_EMAIL_KEY);
  } catch {
    return null;
  }
}

/**
 * Record the preference. Pass the email on opt-in so the next sign-in prefills;
 * opting out drops it, since a shared device shouldn't show the last address.
 */
export async function setRememberMe(
  remember: boolean,
  email?: string,
): Promise<void> {
  try {
    await AsyncStorage.setItem(REMEMBER_ME_KEY, remember ? "true" : "false");
    if (remember) {
      if (email) await AsyncStorage.setItem(SAVED_EMAIL_KEY, email);
    } else {
      await AsyncStorage.removeItem(SAVED_EMAIL_KEY);
    }
  } catch (error) {
    // Never fail a sign-in over a preference write.
    console.error("[rememberMe] Failed to persist preference:", error);
  }
}

/**
 * Called once at launch, before the app resolves where to route. Returns true
 * when it actually ended a session, so the caller knows the boot state changed.
 */
export async function enforceRememberMeOnLaunch(): Promise<boolean> {
  try {
    if (await isRemembered()) return false;

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) return false;

    await supabase.auth.signOut();
    return true;
  } catch (error) {
    console.error("[rememberMe] Launch check failed:", error);
    return false;
  }
}
