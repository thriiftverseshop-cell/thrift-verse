export interface StoreIdentityProps {
  /** Store name. */
  name: string;
  /** Store username without the "@"; the subtitle reads just the role without it. */
  handle: string | null;
  /** "Store", or for influencers "Store · Influencer" / "Thrifter · Influencer". */
  roleLabel: string;
  /** Shown under the handle, up to three lines; hidden when empty. */
  bio: string | null;
  avatarUri: string | null;
  /** Adds the FOUNDER badge beside the name. */
  isFounder: boolean;
  /** Adds the amber tick — the store passed verification. */
  isVerified: boolean;
  /** The three counts under the name; null while one is still loading. */
  stats: { products: number; followers: number | null; following: number | null };
  /** "Products" taps through to My Shop, where they're managed. */
  onOpenShop: () => void;
  onOpenFollowers: () => void;
  onOpenFollowing: () => void;
  /** Amber dot on the bell. */
  hasUnreadNotifications: boolean;
  onOpenNotifications: () => void;
  onOpenSettings: () => void;
  onEditProfile: () => void;
  onShare: () => void;
}
