import { checkEmailExists } from "@/lib/database-helpers";

/**
 * Does this address already have an account?
 *
 * Asked BEFORE supabase.auth.signUp(), because signUp cannot be relied on to
 * say so. With "Prevent email enumeration" enabled (Supabase's default) signUp
 * answers 200 for an address that already exists: an obfuscated user, no error,
 * and no code mailed. The only tell is an empty `identities` array, and a
 * response that omits the field reads as a brand-new user — which is how the
 * signup wizard ends up on a verification screen no code will ever reach.
 *
 * Fails OPEN. When the RPC is missing or the network is down `checkEmailExists`
 * reports a hit *and* an error, deliberately, so callers can pick their own
 * default; blocking here would lock every new signup out of the app. In that
 * case we let signUp be the judge, exactly as before.
 */
export async function isEmailTaken(email: string): Promise<boolean> {
  const { exists, error } = await checkEmailExists(email);
  return exists && !error;
}
