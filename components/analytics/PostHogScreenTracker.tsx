import { usePathname, useGlobalSearchParams } from 'expo-router';
import { usePostHog } from 'posthog-react-native';
import { useEffect, useRef } from 'react';

/**
 * Reports screen views to PostHog.
 *
 * PostHog's own screen autocapture (`captureScreens`, on by default) reads the
 * navigation state through the external `@react-navigation/native` package. As
 * of Expo SDK 57, expo-router ships its own vendored copy of react-navigation
 * and no longer populates that package's context, so PostHog's tracker
 * silently degrades to a no-op and `$screen` events stop arriving.
 *
 * This reports the same events from expo-router's own routing state instead.
 * Must be rendered inside <PostHogProvider>.
 */
export function PostHogScreenTracker() {
  const posthog = usePostHog();
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const lastReported = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || pathname === lastReported.current) return;
    lastReported.current = pathname;
    posthog.screen(pathname, Object.keys(params).length ? { ...params } : undefined);
  }, [pathname, params, posthog]);

  return null;
}
