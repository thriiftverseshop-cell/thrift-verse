export interface ProfileHeaderProps {
  name: string;
  /** Store username without the "@"; hidden when empty. */
  handle?: string | null;
  /** Account kind after the handle — "Thrifter", "Store". */
  roleLabel: string;
  /** Share button text — "Share closet", "Share store". */
  shareLabel: string;
  avatarUri?: string | null;
  stats: { listings: number; followers: number; following: number };
  onOpenSettings: () => void;
  onEditProfile: () => void;
  onShare: () => void;
}
