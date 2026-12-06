import type { RequestSource } from "@/lib/buyer-requests";
import type { StyleProp, ViewStyle } from "react-native";

export interface MakeRequestCardProps {
  /** Where it sits — saved with the request. */
  source: RequestSource;
  /** What they searched for; starts the form's "What are you looking for?". */
  query?: string | null;
  /** Preselects the form's category. */
  category?: string | null;
  /** Heading override. Defaults: first look "Can't find it?" / "Didn't find it?" (with a search); strip "Can't find it?" / "Looking for something?". */
  title?: string;
  /** Always the one-row look, even for a first-timer (e.g. under a list of results). */
  compact?: boolean;
  /** Card overrides — e.g. marginHorizontal: 0 inside a list that already has the gutter. */
  style?: StyleProp<ViewStyle>;
}
