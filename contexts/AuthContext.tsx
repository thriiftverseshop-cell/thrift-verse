import { Events, track } from "@/lib/analytics/events";
import { logOAuthResult, logOAuthStart, probeOAuthUrl } from "@/lib/auth/oauthDebug";
import { setRememberMe } from "@/lib/auth/rememberMe";
import { clearSignupDraft } from "@/lib/auth/signupDraft";
import {
  savePushTokenToProfile,
  unregisterPushToken,
} from "@/lib/push-notifications";
import { supabase } from "@/lib/supabase";
import {
  clearAuth,
  clearNotifications,
  clearProfile,
  fetchCurrentSession,
  fetchUnreadCount,
  fetchUserProfile,
  resetCheckout,
  resetSignup,
  setSession,
  setUser,
} from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Session, User } from "@supabase/supabase-js";
import * as AppleAuthentication from "expo-apple-authentication";
import { makeRedirectUri } from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import React, { createContext, useContext, useEffect } from "react";
import { Linking, Platform } from "react-native";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isGuest: boolean;
  signIn: (
    email: string,
    password: string,
    rememberMe?: boolean,
  ) => Promise<{ error: any }>;
  signUp: (email: string, password: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
  resetPasswordForEmail: (email: string) => Promise<{ error: any }>;
  verifyOtp: (email: string, token: string) => Promise<{ error: any }>;
  updatePassword: (newPassword: string) => Promise<{ error: any }>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<{ error: any }>;
  verifyOtpAndResetPassword: (
    email: string,
    token: string,
    newPassword: string,
  ) => Promise<{ error: any }>;
  hasPasswordAuth: () => boolean;
  getAuthProvider: () => string | null;
  signInWithGoogle: () => Promise<{ error: any }>;
  signInWithApple: () => Promise<{ error: any }>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** How long to wait for a late OAuth redirect after Android reports "dismiss". */
const ANDROID_REDIRECT_GRACE_MS = 1500;

/**
 * Opens the OAuth page and resolves with the redirect URL, or null if the user
 * backed out.
 *
 * On Android, expo-web-browser races "app returned to the foreground" against
 * the redirect deep link. When the foreground event wins — typical on the first
 * attempt after launch — it reports "dismiss" and drops the redirect, so the
 * first sign-in silently did nothing and only the second worked. We listen for
 * the redirect ourselves and give it a moment to land after a dismiss.
 */
async function openOAuthSession(
  authUrl: string,
  redirectTo: string,
): Promise<string | null> {
  let redirectUrl: string | null = null;
  let onRedirect: (() => void) | null = null;
  const subscription = Linking.addEventListener("url", ({ url }) => {
    if (url.startsWith(redirectTo)) {
      redirectUrl = url;
      onRedirect?.();
    }
  });

  try {
    // Dev only: what Cloudflare says to the app's own request (see oauthDebug).
    probeOAuthUrl(authUrl);
    const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectTo);
    logOAuthResult(result as { type: string; url?: string });
    if (result.type === "success") return result.url;
    if (Platform.OS !== "android") return null;

    if (!redirectUrl) {
      await new Promise<void>((resolve) => {
        onRedirect = resolve;
        setTimeout(resolve, ANDROID_REDIRECT_GRACE_MS);
      });
    }
    return redirectUrl;
  } finally {
    subscription.remove();
  }
}

/**
 * Analytics for a finished Google or Apple sign-in. The provider event always
 * fires; login_success only for an account that already exists. A first
 * sign-in has no finished profile yet and goes on to the profile setup screen,
 * which reports it as a signup (signup_started), so counting it here as a login
 * would inflate logins with signups. "Already exists" mirrors the onboarding
 * resolver: a profile row past the OAuth profile step. Not awaited by callers,
 * and it never throws, so it can't slow or break the sign-in.
 */
async function trackOAuthSignIn(provider: "google" | "apple") {
  track(provider === "google" ? Events.GOOGLE_LOGIN : Events.APPLE_LOGIN);
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const userId = session?.user.id;
    if (!userId) return;
    const { data: profile } = await supabase
      .from("profiles")
      .select("auth_completed, signup_step")
      .eq("id", userId)
      .maybeSingle();
    const returning =
      !!profile && (profile.auth_completed || (profile.signup_step ?? 0) > 1);
    if (returning) track(Events.LOGIN_SUCCESS, { method: provider });
  } catch {
    // Analytics only.
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const session = useAppSelector((state) => state.auth.session);
  const loading = useAppSelector((state) => state.auth.loading);
  const isGuest = useAppSelector((state) => state.auth.isGuest);

  useEffect(() => {
    // Do NOT call getSession()/getUser() here — that would race with
    // initializeApp() in app/index.tsx and risk concurrent token refreshes
    // tripping refresh-token reuse detection. Rely on INITIAL_SESSION instead.
    //
    // IMPORTANT: keep this callback sync. Async callbacks run inside an
    // exclusive lock; calling supabase.auth.* APIs from inside would deadlock.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      console.log(`🔐 [auth] ${event}`, session ? `user=${session.user.id}` : "no session");

      if (event === "TOKEN_REFRESHED") {
        const expiresAt = session?.expires_at
          ? new Date(session.expires_at * 1000).toISOString()
          : "unknown";
        console.log(`🔄 [auth] TOKEN_REFRESHED — new expiry: ${expiresAt}`);
      }

      dispatch(setSession(session));
      dispatch(setUser(session?.user ?? null));

      if (event === "PASSWORD_RECOVERY") {
        // Recovery session — user verified OTP but hasn't set password yet.
        // Persist a flag so initializeApp can detect this on app re-open and
        // route back to forgot-password-change instead of home.
        AsyncStorage.setItem("@thriftverse:recovery_pending", "true").catch(console.error);
        console.log("🔑 [auth] PASSWORD_RECOVERY — awaiting password change");
      }

      if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && session) {
        // Once authenticated, any pending signup draft is meaningless — drop it
        // so it can't prefill the signup screen later (e.g. after signing in).
        clearSignupDraft().catch(console.error);
        // TODO: these three dispatches are duplicated inside signIn() and the
        // OAuth flows — on every fresh sign-in they fire twice. Remove them
        // from signIn/signInWithGoogle/signInWithApple now that the listener
        // handles them.
        dispatch(fetchUserProfile(session.user.id));
        dispatch(fetchUnreadCount(session.user.id));
        savePushTokenToProfile(session.user.id).catch((err) =>
          console.warn("⚠️  Failed to save push token:", err),
        );
      }

      if (event === "SIGNED_OUT") {
        console.warn("🚪 [auth] SIGNED_OUT received — session ended (could be manual signOut, token revoked, or refresh failed)");
        AsyncStorage.removeItem("@thriftverse:recovery_pending").catch(console.error);
        clearSignupDraft().catch(console.error);
        dispatch(clearAuth());
        dispatch(clearProfile());
        dispatch(clearNotifications());
        dispatch(resetSignup());
        // The checkout form remembers name, email and address between visits;
        // the next account must not inherit them (its orders would be filed
        // under this account's email).
        dispatch(resetCheckout());
      }
    });

    return () => subscription.unsubscribe();
  }, [dispatch]);

  const signIn = async (
    email: string,
    password: string,
    rememberMe = false,
  ) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (!error && data.session) {
      // Opting out means this session is discarded at the next cold start —
      // see lib/auth/rememberMe.ts.
      await setRememberMe(rememberMe, email);

      dispatch(setSession(data.session));
      dispatch(setUser(data.user));
      track(Events.LOGIN_SUCCESS, { method: "email" });

      if (data.user) {
        await dispatch(fetchUserProfile(data.user.id));
        dispatch(fetchUnreadCount(data.user.id));
        // The push token is saved by the SIGNED_IN listener above, in the
        // background: push setup must never hold up or fail a sign-in.
      }
    } else {
      track(Events.LOGIN_FAILED, { method: "email", error_code: error?.code ?? "unknown" });
    }

    return { error };
  };

  const signInWithGoogle = async () => {
    try {
      const redirectTo = makeRedirectUri();

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });

      if (error) {
        if (__DEV__) console.warn("🔐 [oauth] signInWithOAuth failed:", error);
        return { error };
      }
      if (!data.url) {
        return { error: { message: "Failed to get Google sign-in URL" } };
      }

      logOAuthStart("google", data.url, redirectTo);
      const redirectUrl = await openOAuthSession(data.url, redirectTo);

      if (!redirectUrl) {
        return { error: { message: "Sign in was cancelled" } };
      }

      // Parse the redirect URL manually to avoid new URL() crashing on custom
      // app schemes (e.g. thriftverse://) in React Native's Hermes URL polyfill.
      // PKCE flow (Supabase v2 default): code is in the query string.
      // Implicit flow (legacy): tokens are in the hash fragment.
      const queryPart = redirectUrl.split("?")[1]?.split("#")[0] ?? "";
      const code = new URLSearchParams(queryPart).get("code");

      let sessionError;
      if (code) {
        // PKCE: pass only the code string, not the full URL
        ({ error: sessionError } =
          await supabase.auth.exchangeCodeForSession(code));
      } else {
        const hashParams = new URLSearchParams(
          redirectUrl.split("#")[1] ?? "",
        );
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");

        if (!accessToken || !refreshToken) {
          return {
            error: {
              message: "Failed to complete sign in. Please try again.",
            },
          };
        }

        ({ error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        }));
      }

      if (sessionError) {
        if (
          sessionError.message &&
          (sessionError.message.toLowerCase().includes("email") ||
            sessionError.message.toLowerCase().includes("already"))
        ) {
          return {
            error: {
              message:
                "Account exists with this email, please use email/password",
            },
          };
        }
        return { error: sessionError };
      }

      await setRememberMe(true);

      void trackOAuthSignIn("google");
      return { error: null };
    } catch (error) {
      console.error("Unexpected Google sign in error:", error);
      return {
        error: {
          message: "An unexpected error occurred. Please try again.",
        },
      };
    }
  };

  const signInWithApple = async () => {
    try {
      // Check if device supports Apple Authentication
      const isAvailable = await AppleAuthentication.isAvailableAsync();
      if (!isAvailable) {
        // Fall back to OAuth flow for Android or older devices
        return await signInWithAppleOAuth();
      }

      // Native Sign in with Apple for iOS
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      if (!credential.identityToken) {
        return { error: { message: "No identity token received from Apple" } };
      }

      // Sign in via Supabase with the identity token
      const { error: authError, data } = await supabase.auth.signInWithIdToken({
        provider: "apple",
        token: credential.identityToken,
      });

      if (authError) {
        console.error("❌ Apple Sign-In Auth Error:", authError);
        // Check for email conflict error
        if (
          authError.message &&
          (authError.message.toLowerCase().includes("email") ||
            authError.message.toLowerCase().includes("already"))
        ) {
          return {
            error: {
              message:
                "Account exists with this email, please use email/password",
            },
          };
        }
        return { error: authError };
      }

      // Save full name from credential (only available on first sign-in)
      if (credential.fullName) {
        const nameParts = [];
        if (credential.fullName.givenName) {
          nameParts.push(credential.fullName.givenName);
        }
        if (credential.fullName.middleName) {
          nameParts.push(credential.fullName.middleName);
        }
        if (credential.fullName.familyName) {
          nameParts.push(credential.fullName.familyName);
        }

        const fullName = nameParts.join(" ");

        try {
          await supabase.auth.updateUser({
            data: {
              full_name: fullName,
              given_name: credential.fullName.givenName || "",
              family_name: credential.fullName.familyName || "",
            },
          });
        } catch (updateError) {
          console.warn(
            "⚠️  Failed to update user with full name:",
            updateError,
          );
          // Continue even if name update fails - user is already signed in
        }
      }

      await setRememberMe(true);

      void trackOAuthSignIn("apple");
      return { error: null };
    } catch (error: any) {
      if (error.code === "ERR_REQUEST_CANCELED") {
        return { error: { message: "Sign in was cancelled" } };
      }
      console.error("Unexpected Apple sign in error:", error);
      return {
        error: {
          message: "An unexpected error occurred. Please try again.",
        },
      };
    }
  };

  const signInWithAppleOAuth = async () => {
    try {
      const redirectTo = makeRedirectUri();

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "apple",
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });

      if (error) {
        if (__DEV__) console.warn("🔐 [oauth] signInWithOAuth failed:", error);
        return { error };
      }
      if (!data.url) {
        return { error: { message: "Failed to get Apple sign-in URL" } };
      }

      logOAuthStart("apple", data.url, redirectTo);
      const redirectUrl = await openOAuthSession(data.url, redirectTo);

      if (!redirectUrl) {
        return { error: { message: "Sign in was cancelled" } };
      }

      const queryPart = redirectUrl.split("?")[1]?.split("#")[0] ?? "";
      const code = new URLSearchParams(queryPart).get("code");

      let sessionError;
      if (code) {
        ({ error: sessionError } =
          await supabase.auth.exchangeCodeForSession(code));
      } else {
        const hashParams = new URLSearchParams(
          redirectUrl.split("#")[1] ?? "",
        );
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");

        if (!accessToken || !refreshToken) {
          return {
            error: {
              message: "Failed to complete sign in. Please try again.",
            },
          };
        }

        ({ error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        }));
      }

      if (sessionError) {
        if (
          sessionError.message &&
          (sessionError.message.toLowerCase().includes("email") ||
            sessionError.message.toLowerCase().includes("already"))
        ) {
          return {
            error: {
              message:
                "Account exists with this email, please use email/password",
            },
          };
        }
        return { error: sessionError };
      }

      await setRememberMe(true);

      void trackOAuthSignIn("apple");
      return { error: null };
    } catch (error) {
      console.error("Unexpected Apple OAuth error:", error);
      return {
        error: {
          message: "An unexpected error occurred. Please try again.",
        },
      };
    }
  };

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
    });
    return { error };
  };

  const signOut = async () => {
    console.log("🚪 Signing out user...");

    // Unregister push token. A failure here must not stop the sign-out.
    if (user?.id) {
      await unregisterPushToken(user.id).catch((err) =>
        console.warn("⚠️  Failed to remove push token:", err),
      );
    }

    // An explicit sign-out clears the preference and the saved email, so the
    // next visitor to this device gets an empty, unchecked form.
    await setRememberMe(false);

    // Sign out from Supabase
    await supabase.auth.signOut();

    // Clear all auth/profile data from Redux
    dispatch(clearAuth());
    dispatch(clearProfile());
    dispatch(clearNotifications());
    dispatch(resetSignup());
    dispatch(resetCheckout());

    console.log("✅ Sign out complete");
  };

  const resetPasswordForEmail = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: "thriftverse://reset-password",
    });

    return { error };
  };

  const verifyOtp = async (email: string, token: string) => {
    const { error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: "recovery",
    });
    return { error };
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    return { error };
  };

  const changePassword = async (
    currentPassword: string,
    newPassword: string,
  ) => {
    try {
      // Get the current user's email
      const email = user?.email;
      if (!email) {
        return { error: { message: "User email not found" } };
      }

      // First, verify the current password by attempting to sign in
      const { data: signInData, error: signInError } =
        await supabase.auth.signInWithPassword({
          email,
          password: currentPassword,
        });

      if (signInError) {
        return {
          error: {
            message: "Current password is incorrect",
            code: signInError.code,
          },
        };
      }

      // If sign in was successful, update to the new password
      if (signInData.session) {
        const { error: updateError } = await supabase.auth.updateUser({
          password: newPassword,
        });

        if (updateError) {
          return { error: updateError };
        }

        // Refresh the current session to ensure it's still valid
        await dispatch(fetchCurrentSession());
      }

      return { error: null };
    } catch (err) {
      console.error("❌ changePassword error:", err);
      return {
        error: {
          message: "An unexpected error occurred",
        },
      };
    }
  };

  /**
   * Checks if user has email/password authentication
   * Returns false for OAuth-only users (Google, Apple)
   */
  const hasPasswordAuth = (): boolean => {
    if (!user?.identities) return false;
    // Check if user has 'password' identity type
    return user.identities.some((identity) => identity.provider === "email");
  };

  /**
   * Gets the primary authentication provider
   * Returns 'email', 'google', 'apple', or null
   */
  const getAuthProvider = (): string | null => {
    if (!user?.identities || user.identities.length === 0) return null;
    // Return the first (primary) provider
    return user.identities[0]?.provider || null;
  };

  const verifyOtpAndResetPassword = async (
    email: string,
    token: string,
    newPassword: string,
  ) => {
    // First verify the OTP
    const { error: verifyError } = await supabase.auth.verifyOtp({
      email,
      token,
      type: "recovery",
    });

    if (verifyError) {
      console.error("❌ AuthContext: OTP verification failed:", verifyError);
      return { error: verifyError };
    }

    // Then update the password
    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    return { error: updateError };
  };

  const refreshProfile = async () => {
    if (user) {
      await dispatch(fetchUserProfile(user.id));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        isGuest,
        signIn,
        signInWithGoogle,
        signInWithApple,
        signUp,
        signOut,
        resetPasswordForEmail,
        verifyOtp,
        updatePassword,
        changePassword,
        hasPasswordAuth,
        getAuthProvider,
        verifyOtpAndResetPassword,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
