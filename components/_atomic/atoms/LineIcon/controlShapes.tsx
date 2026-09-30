import React from "react";
import { Circle, G, Path } from "react-native-svg";
import type { LineIconName } from "./LineIcon.types";

/** Control glyphs, copied from the Flow 01 mock (24px grid; stroke set by LineIcon). */
export const CONTROL_SHAPES = {
  bag: (
    <G>
      <Path d="M6 7.5h12l1.2 12a1.4 1.4 0 0 1-1.4 1.5H6.2a1.4 1.4 0 0 1-1.4-1.5z" />
      <Path d="M8.8 10V6.7a3.2 3.2 0 0 1 6.4 0V10" />
    </G>
  ),
  bell: <Path d="M18 9.5a6 6 0 0 0-12 0c0 5-2 6-2 6h16s-2-1-2-6M13.8 19a2 2 0 0 1-3.6 0" />,
  search: (
    <G>
      <Circle cx={11} cy={11} r={6.5} />
      <Path d="m20 20-3.8-3.8" />
    </G>
  ),
  "chevron-down": <Path d="m6 9 6 6 6-6" />,
  check: <Path d="M5 12.5l4.5 4.5L19 7.5" />,
  close: <Path d="M6 6l12 12M18 6 6 18" />,
  sliders: <Path d="M4 6h16M7 12h10M10 18h4" />,
  heart: (
    <Path d="M12 20s-7-4.6-9.2-9A5.2 5.2 0 0 1 12 6.6 5.2 5.2 0 0 1 21.2 11c-2.2 4.4-9.2 9-9.2 9z" />
  ),
  gear: (
    <G>
      <Circle cx={12} cy={12} r={3} />
      <Path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5a7.6 7.6 0 0 0-2.6 1.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.4 1 2-3.4z" />
    </G>
  ),
  share: <Path d="M13 5.5 21 12l-8 6.5v-4C7 14.5 4.5 16.5 3 19c0-6 3.5-9.5 10-9.5z" />,
  plus: <Path d="M12 5.5v13M5.5 12h13" />,
  minus: <Path d="M5.5 12h13" />,
} satisfies Partial<Record<LineIconName, React.ReactElement>>;
