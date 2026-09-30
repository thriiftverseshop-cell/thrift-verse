import { useNetInfo } from "@react-native-community/netinfo";

/**
 * True unless the device is known to be offline.
 *
 * NetInfo reports `null` for both fields until its first check completes, and
 * `isInternetReachable` stays `null` on some Android builds. Unknown counts as
 * online: a false "you're offline" blocks a real purchase, while a false
 * "online" just lets the request fail the way it already does.
 */
export function useIsOnline(): boolean {
  const { isConnected, isInternetReachable } = useNetInfo();
  return isConnected !== false && isInternetReachable !== false;
}
