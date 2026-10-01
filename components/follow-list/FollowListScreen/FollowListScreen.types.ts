import type { FollowListKind } from "@/lib/types/follows";

export interface FollowListScreenProps {
  /** Whose lists these are. */
  userId: string | undefined;
  /** Which tab opens first. */
  kind: FollowListKind;
  /** Their @handle, for the title. */
  handle?: string;
}
