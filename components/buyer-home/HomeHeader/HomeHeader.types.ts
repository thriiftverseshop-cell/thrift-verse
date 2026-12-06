export interface HomeHeaderProps {
  firstName: string;
  avatarUrl: string | null;
  /** Profile completion, 0–1. Under 1 rings the avatar with progress; null for guests and while loading. */
  profileCompletion?: number | null;
  /** Thrift Coin balance; null for guests (shows an invite instead). */
  coins: number | null;
  /** Orders on their way (processing / with the courier); 0 hides the badge. */
  ordersInTransit: number;
  /** Unread notifications; 0 hides the badge. */
  unreadNotifications: number;
  onPressCoins: () => void;
  onPressOrders: () => void;
  onPressNotifications: () => void;
  /** Avatar tap — finish the profile, or open it once it's done. Omitted → the avatar isn't a button (guests). */
  onPressAvatar?: () => void;
}
