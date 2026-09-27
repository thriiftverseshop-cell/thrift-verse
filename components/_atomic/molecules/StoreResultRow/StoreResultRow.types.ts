export interface StoreResultRowProps {
  name: string;
  avatarUri?: string | null;
  verified: boolean;
  /** One line under the name: "Closet · Kathmandu". */
  meta?: string;
  following: boolean;
  /** They follow the viewer — the button reads "Follow back". */
  followsYou?: boolean;
  /** Omitted on a row nobody can follow — your own, in a follower list. */
  onToggleFollow?: () => void;
  onPress: () => void;
}
