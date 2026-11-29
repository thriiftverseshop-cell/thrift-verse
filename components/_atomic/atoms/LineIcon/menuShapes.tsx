import React from "react";
import { Circle, G, Path } from "react-native-svg";
import type { LineIconName } from "./LineIcon.types";

/** Menu and navigation glyphs (Settings, My Orders), copied from the Flow 01 mock. */
export const MENU_SHAPES = {
  "chevron-right": <Path d="m9.5 5.5 6.5 6.5-6.5 6.5" />,
  "chevron-left": <Path d="M14.5 5.5 8 12l6.5 6.5" />,
  coins: (
    <G>
      <Circle cx={12} cy={12} r={8.5} />
      <Path d="M12 7.5v9M9 10.2c.6-1 1.8-1.5 3-1.5 1.7 0 3 .9 3 2.1 0 2.7-6 1.6-6 4.2 0 1.2 1.3 2.1 3 2.1 1.2 0 2.4-.5 3-1.5" />
    </G>
  ),
  pin: (
    <G>
      <Path d="M12 21s-7-5.2-7-11a7 7 0 0 1 14 0c0 5.8-7 11-7 11z" />
      <Circle cx={12} cy={10} r={2.5} />
    </G>
  ),
  help: (
    <G>
      <Circle cx={12} cy={12} r={8.5} />
      <Path d="M9.5 9.5a2.5 2.5 0 0 1 4.9.7c0 1.6-2.4 2-2.4 3.3M12 17h.01" />
    </G>
  ),
  info: (
    <G>
      <Circle cx={12} cy={12} r={8.5} />
      <Path d="M12 11v5.5M12 7.8h.01" />
    </G>
  ),
  truck: (
    <G>
      <Path d="M3 7.5h11v9H3zM14 10.5h4l3 3v3h-7z" />
      <Circle cx={7} cy={18} r={1.8} />
      <Circle cx={17.5} cy={18} r={1.8} />
    </G>
  ),
  flag: <Path d="M5.5 21V4M5.5 4h11.5l-2.2 4.2L17 12.5H5.5" />,
  refer: <Path d="M15 7.5c1.8 1 3 2.9 3 5a6 6 0 1 1-12 0c0-2.1 1.2-4 3-5M12 3.5v7" />,
  logout: <Path d="M9 20.5H5.5a1.5 1.5 0 0 1-1.5-1.5V5a1.5 1.5 0 0 1 1.5-1.5H9M15.5 16l4-4-4-4M19 12H9.5" />,
  user: (
    <G>
      <Circle cx={12} cy={8} r={3.6} />
      <Path d="M5 20.2c.8-3.6 3.7-5.4 7-5.4s6.2 1.8 7 5.4" />
    </G>
  ),
  lock: (
    <G>
      <Path d="M6.5 10.5h11a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19v-7a1.5 1.5 0 0 1 1.5-1.5z" />
      <Path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" />
    </G>
  ),
  shield: <Path d="M12 3.5 5 6v5.5c0 4.3 3 7.6 7 9 4-1.4 7-4.7 7-9V6z" />,
  card: (
    <G>
      <Path d="M4.5 6h15A1.5 1.5 0 0 1 21 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16.5v-9A1.5 1.5 0 0 1 4.5 6z" />
      <Path d="M3 10h18M7 14.5h3" />
    </G>
  ),
  tag: (
    <G>
      <Path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.4 1.4 0 0 1 0 2l-6.2 6.2a1.4 1.4 0 0 1-2 0z" />
      <Circle cx={8} cy={8} r={1.4} />
    </G>
  ),
  store: (
    <G>
      <Path d="M4 9.5 5.5 4h13L20 9.5a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0A2.7 2.7 0 0 1 4 9.5z" />
      <Path d="M5.5 12v8h13v-8M10 20v-4.5h4V20" />
    </G>
  ),
  package: (
    <G>
      <Path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z" />
      <Path d="m4 7.5 8 4.5 8-4.5M12 12v9" />
    </G>
  ),
  wallet: (
    <G>
      <Path d="M3.5 8A2.5 2.5 0 0 1 6 5.5h10.5v3" />
      <Path d="M3.5 8v9.5a2 2 0 0 0 2 2h13a1.5 1.5 0 0 0 1.5-1.5V10a1.5 1.5 0 0 0-1.5-1.5H6A2.5 2.5 0 0 1 3.5 8z" />
      <Path d="M16.5 14h.01" />
    </G>
  ),
  chart: <Path d="M4 19.5V13M10 19.5V9M16 19.5V4.5M20.5 19.5h-17" />,
} satisfies Partial<Record<LineIconName, React.ReactElement>>;
