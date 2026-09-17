export interface HomeHeaderProps {
  firstName: string;
  avatarUrl: string | null;
  /** Thrift Coin balance; null for guests (shows an invite instead). */
  coins: number | null;
  hasOrderInTransit: boolean;
  hasUnreadNotifications: boolean;
  onPressCoins: () => void;
  onPressOrders: () => void;
  onPressNotifications: () => void;
  /** Store accounts in Buyer view: opens the Buyer/Seller switch. Omitted → no store button. */
  onPressSwitchView?: () => void;
}
