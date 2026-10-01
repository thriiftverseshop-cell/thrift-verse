import { useAppSelector } from '@/store/hooks';
import { usePostHog } from 'posthog-react-native';
import { useEffect } from 'react';

/**
 * Syncs the authenticated Supabase user into PostHog so that feature flags
 * and analytics events are scoped to the correct user identity.
 * Must be rendered inside both <Provider> (Redux) and <PostHogProvider>.
 */
export function PostHogSync() {
  const posthog = usePostHog();
  const user = useAppSelector((s) => s.auth.user);
  const profile = useAppSelector((s) => s.profile.profile);

  useEffect(() => {
    if (!user) {
      posthog.reset();
      return;
    }

    // PostHog rejects undefined values, so send only the fields we have.
    const traits: Record<string, string> = {};
    for (const [key, value] of Object.entries({
      email: user.email,
      name: profile?.name,
      store_username: profile?.store_username,
      role: profile?.role,
      plan: profile?.plan,
    })) {
      if (value) traits[key] = String(value);
    }

    posthog.identify(user.id, traits);
  }, [user?.id, profile?.id]);

  return null;
}
