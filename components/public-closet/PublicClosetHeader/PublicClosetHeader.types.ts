export interface PublicClosetHeaderProps {
  name: string;
  /** Store username without the "@"; hidden when empty. */
  handle?: string | null;
  /** Account kind after the handle — "Thrifter", "Store". */
  roleLabel: string;
  verified: boolean;
  avatarUri?: string | null;
  bio?: string | null;
  district?: string | null;
  /** Followers and following are null until the counts land. */
  stats: { listings: number; sold: number; followers: number | null; following: number | null };
  onPressFollowers?: () => void;
  onPressFollowing?: () => void;
  following: boolean;
  /** They follow the viewer — the button reads "Follow back". */
  followsYou?: boolean;
  /** Hidden on your own closet — you can't follow yourself. */
  showFollow: boolean;
  onToggleFollow: () => void;
}
