import { checkEmailExists, getUserAuthMethod } from "@/lib/database-helpers";

export const SIGN_IN_MESSAGES = {
  noAccount: "No account found with this email. Check it for typos or sign up.",
  wrongPassword: "Incorrect password. Try again or tap Forgot password.",
  googleAccount:
    "This email is signed up with Google. Use the Google button below to sign in.",
  unknownCredentials: "Incorrect email or password.",
  tooManyAttempts: "Too many sign-in attempts. Wait a minute and try again.",
  offline: "Can't reach Thriftverse. Check your connection and try again.",
  fallback: "Couldn't sign you in. Please try again.",
} as const;

/**
 * Turn a failed signInWithPassword into a message the user can act on.
 *
 * Supabase answers `invalid_credentials` alike for an unknown email, a wrong
 * password, and a Google account that has no password at all, so on its own it
 * can't say which. We ask the same RPCs forgot-password already uses to tell
 * them apart; that screen already reveals whether an email has an account, so
 * this leaks nothing new.
 *
 * "Email not confirmed" is not handled here: the form routes that to the
 * verification step instead of showing a message.
 */
export async function explainSignInError(
  email: string,
  error: { message?: string; code?: string; status?: number } | null,
): Promise<string> {
  const code = error?.code ?? "";
  const msg = error?.message?.toLowerCase() ?? "";

  if (
    code === "invalid_credentials" ||
    msg.includes("invalid login credentials") ||
    msg.includes("user not found")
  ) {
    const check = await checkEmailExists(email);
    // A failed lookup can't be trusted either way — don't send a real user
    // off to sign up, or tell a stranger their password is wrong.
    if (check.error) return SIGN_IN_MESSAGES.unknownCredentials;
    if (!check.exists) return SIGN_IN_MESSAGES.noAccount;

    const method = await getUserAuthMethod(email);
    if (method === "google") return SIGN_IN_MESSAGES.googleAccount;
    return SIGN_IN_MESSAGES.wrongPassword;
  }

  if (
    error?.status === 429 ||
    code === "over_request_rate_limit" ||
    msg.includes("rate limit")
  ) {
    return SIGN_IN_MESSAGES.tooManyAttempts;
  }

  if (msg.includes("network") || msg.includes("fetch")) {
    return SIGN_IN_MESSAGES.offline;
  }

  return SIGN_IN_MESSAGES.fallback;
}
