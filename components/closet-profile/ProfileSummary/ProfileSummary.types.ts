import type { RefObject } from "react";
import type { ViewInstance } from "react-native";

export interface ProfileSummaryStat {
  label: string;
  /** null while the count is still loading — shows 0. */
  value: number | null;
  /** Makes the stat a button (Sold → Earnings, Followers → the list). */
  onPress?: () => void;
}

export interface ProfileSummaryProps {
  name: string;
  /** "Thrifter", "Thrifter · Influencer" — the tan tag after the name. */
  roleLabel: string;
  /** Amber check after the name. */
  verified?: boolean;
  /** A quiet "Follows you" tag after the role (someone else's closet). */
  followsYou?: boolean;
  avatarUri?: string | null;
  /** 0–1 draws the completion ring; null or absent draws the plain ring. */
  completion?: number | null;
  /** Makes the avatar a button (your own profile → Edit profile). */
  onPressAvatar?: () => void;
  /** Read out for the avatar button. */
  avatarLabel?: string;
  /** Up to four, beside the avatar. */
  stats: ProfileSummaryStat[];
  bio?: string | null;
  /** With no bio, shows a faint "Add a bio" prompt that runs this. Without it, nothing shows. */
  onAddBio?: () => void;
  /** District, beside the pin. */
  city?: string | null;
  /** With no city, shows a faint "Add your city" prompt that runs this. Without it, nothing shows. */
  onAddCity?: () => void;
  /** The closet's public link — tap to copy. */
  link?: { displayUrl: string; url: string } | null;
  onLinkCopied?: () => void;
  /** Home guide anchor on the link. */
  linkRef?: RefObject<ViewInstance | null>;
}
