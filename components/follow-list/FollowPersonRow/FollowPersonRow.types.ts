import type { FollowPerson } from "@/lib/types/follows";

export interface FollowPersonRowProps {
  person: FollowPerson;
  /** The viewer follows them. */
  following: boolean;
  /** Your own row: no Follow button. */
  isSelf: boolean;
  onToggleFollow: () => void;
  onPress: () => void;
}
