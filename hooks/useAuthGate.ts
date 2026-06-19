import { useAuth } from "@/contexts/AuthContext";
import { setReturnTo } from "@/lib/auth-return";
import { useRouter } from "expo-router";
import { useCallback } from "react";

/**
 * Returns a `requireAuth` function that runs `action` when the user is signed
 * in, or otherwise stashes the intended destination and routes the guest to
 * the sign-in screen.
 *
 * @example
 * const requireAuth = useAuthGate();
 * const onBuy = () =>
 *   requireAuth(
 *     () => router.push(`/checkout?productId=${id}`),
 *     `/checkout?productId=${id}`,
 *   );
 */
export function useAuthGate() {
  const { user } = useAuth();
  const router = useRouter();

  return useCallback(
    (action: () => void, returnTo?: string) => {
      if (user) {
        action();
        return;
      }

      if (returnTo) {
        // Fire-and-forget; routing to sign-in shouldn't wait on storage.
        setReturnTo(returnTo);
      }

      router.push("/(auth)/signin?reason=guest");
    },
    [user, router],
  );
}
