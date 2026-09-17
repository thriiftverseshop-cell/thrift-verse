export interface StoreResultRowProps {
  name: string;
  avatarUri?: string | null;
  verified: boolean;
  /** One line under the name: "Closet · Kathmandu". */
  meta?: string;
  following: boolean;
  onToggleFollow: () => void;
  onPress: () => void;
}
