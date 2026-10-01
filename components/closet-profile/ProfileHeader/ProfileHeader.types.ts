import type { ProfileCompletion } from "@/lib/profile-completion";

export interface ProfileHeaderProps {
  name: string;
  /** Store username without the "@"; hidden when empty. */
  handle?: string | null;
  /** Account kind after the handle — "Thrifter", "Store". */
  roleLabel: string;
  /** Share button text — "Share closet", "Share store". */
  shareLabel: string;
  avatarUri?: string | null;
  /** `sold` counts delivered sales. */
  stats: { listings: number; sold: number; followers: number; following: number };
  /** Draws the completion ring on the avatar; unfinished also adds the "Complete your profile" card. null while loading. */
  completion?: ProfileCompletion | null;
  onOpenSettings: () => void;
  /** The "+" at the top bar's left edge — opens the Create sheet. Hidden when absent. */
  onCreate?: () => void;
  /** My Orders — the bag button left of the gear, as on Home. */
  onOpenOrders: () => void;
  /** Amber dot on the bag: an order is on its way. */
  hasOrderInTransit?: boolean;
  /** Edit profile — also where the ring and completion card go. */
  onEditProfile: () => void;
  onShare: () => void;
  /** Tapping the Sold count — opens Earnings → Sales. */
  onPressSold?: () => void;
  /** Tapping the Followers / Following counts — opens those lists. */
  onPressFollowers?: () => void;
  onPressFollowing?: () => void;
}
