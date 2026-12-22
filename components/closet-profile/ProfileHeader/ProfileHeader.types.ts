import type { OrdersBadge } from "@/lib/home-feed";
import type { ProfileCompletion } from "@/lib/profile-completion";
import type { RefObject } from "react";
import type { ViewInstance } from "react-native";

export interface ProfileHeaderProps {
  name: string;
  /** Store username without the "@"; hidden when empty. */
  handle?: string | null;
  /** Account kind after the handle — "Thrifter", "Store". */
  roleLabel: string;
  /** Read out for the share icon — "Share closet", "Share store". */
  shareLabel: string;
  avatarUri?: string | null;
  /** Under the name, folded to three lines; empty shows an "Add a bio" prompt. */
  bio?: string | null;
  /** District, beside the pin; empty shows an "Add your city" prompt. */
  city?: string | null;
  /** `sold` counts delivered sales. */
  stats: { sold: number; followers: number; following: number };
  /** Draws the completion ring on the avatar while unfinished. null while loading. */
  completion?: ProfileCompletion | null;
  onOpenSettings: () => void;
  /** The ink "+ List item" button — opens the Create sheet. Hidden when absent. */
  onCreate?: () => void;
  /** My Orders — the bag button left of the gear, as on Home. */
  onOpenOrders: () => void;
  /** The bag's count, as on Home: sales waiting to be sent + purchases on their way. */
  ordersBadge?: OrdersBadge;
  /** Edit profile — also where the avatar and the bio / city prompts go. */
  onEditProfile: () => void;
  onShare: () => void;
  /** The closet's public link, shown under the name to copy; null until seller setup is done. */
  link?: { displayUrl: string; url: string } | null;
  onLinkCopied?: () => void;
  /** Home guide anchors (contexts/TourContext): "List item" and the link. */
  createRef?: RefObject<ViewInstance | null>;
  linkRef?: RefObject<ViewInstance | null>;
  /** Tapping the Sold count — opens Earnings → Sales. */
  onPressSold?: () => void;
  /** Tapping the Followers / Following counts — opens those lists. */
  onPressFollowers?: () => void;
  onPressFollowing?: () => void;
}
