export interface HomeHeaderProps {
  firstName: string;
  avatarUrl: string | null;
  /** Profile completion, 0–1. Under 1 rings the avatar with progress; null for guests and while loading. */
  profileCompletion?: number | null;
  /** Thrift Coin balance; null for guests (shows an invite instead). */
  coins: number | null;
  hasOrderInTransit: boolean;
  hasUnreadNotifications: boolean;
  onPressCoins: () => void;
  onPressOrders: () => void;
  onPressNotifications: () => void;
  /** Store accounts in Buyer view: opens the Buyer/Seller switch. Omitted → no store button. */
  onPressSwitchView?: () => void;
  /** Avatar tap — finish the profile, or open it once it's done. Omitted → the avatar isn't a button (guests). */
  onPressAvatar?: () => void;
}
