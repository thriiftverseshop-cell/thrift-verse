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
  stats: { listings: number; sold: number };
  following: boolean;
  /** Hidden on your own closet — you can't follow yourself. */
  showFollow: boolean;
  onToggleFollow: () => void;
}
