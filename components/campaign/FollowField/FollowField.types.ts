import type { CampaignPlatform } from "@/lib/campaigns";

export interface FollowFieldProps {
  platform: CampaignPlatform;
  /** Our profile on this platform — what "Follow" opens. */
  ourUrl: string;
  /** What the entrant typed: a handle or a link. */
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  error?: string;
}
