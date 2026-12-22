import type { OrdersBadge } from "@/lib/home-feed";

export interface HomeHeaderProps {
  firstName: string;
  avatarUrl: string | null;
  /** Profile completion, 0–1. Under 1 rings the avatar with progress; null for guests and while loading. */
  profileCompletion?: number | null;
  /** Thrift Coin balance; null for guests (shows an invite instead). */
  coins: number | null;
  /** Purchases on their way + sales waiting to be sent; both 0 hides the badge. */
  ordersBadge: OrdersBadge;
  /** Unread notifications; 0 hides the badge. */
  unreadNotifications: number;
  onPressCoins: () => void;
  onPressOrders: () => void;
  onPressNotifications: () => void;
  /** Avatar tap — finish the profile, or open it once it's done. Omitted → the avatar isn't a button (guests). */
  onPressAvatar?: () => void;
}
