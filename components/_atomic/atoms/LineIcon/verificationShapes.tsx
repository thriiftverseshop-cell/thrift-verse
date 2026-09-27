import React from "react";
import { Circle, G, Path, Rect } from "react-native-svg";
import type { LineIconName } from "./LineIcon.types";

/**
 * Verification glyphs, one per status: an ID card before anything is sent,
 * a document under a magnifier while it's in review, a document with an alert
 * when it needs changes, and a ticked shield once verified.
 */
export const VERIFICATION_SHAPES = {
  "id-card": (
    <G>
      <Rect x={3} y={5} width={18} height={14} rx={2.5} />
      <Circle cx={8.5} cy={10.5} r={2} />
      <Path d="M5.5 15.8c.6-1.3 1.7-2 3-2s2.4.7 3 2M14.5 10h3.5M14.5 13.5h2.5" />
    </G>
  ),
  "doc-review": (
    <G>
      <Path d="M11 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v2.5" />
      <Path d="M14 3v5h5M8.5 12h4M8.5 15.5h2" />
      <Circle cx={16.5} cy={16.5} r={3} />
      <Path d="m18.7 18.7 2.3 2.3" />
    </G>
  ),
  "doc-alert": (
    <G>
      <Path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <Path d="M14 3v5h5M12 11.5V15M12 18h.01" />
    </G>
  ),
  "shield-check": (
    <G>
      <Path d="M12 3.5 5 6v5.5c0 4.3 3 7.6 7 9 4-1.4 7-4.7 7-9V6z" />
      <Path d="m9 12 2.2 2.2L15.5 10" />
    </G>
  ),
} satisfies Partial<Record<LineIconName, React.ReactElement>>;
