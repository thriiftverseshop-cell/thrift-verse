import React from "react";
import { Circle, G, Path, Rect } from "react-native-svg";
import type { LineIconName } from "./LineIcon.types";

/**
 * Reel glyphs (Flow 04), in the same line style as the rest of the set.
 *
 * `play` and `pause` are drawn as strokes like everything else; pass
 * `fill={colors.white}` for the solid triangle used inside a play badge.
 */
export const REEL_SHAPES = {
  play: <Path d="M7 4.8 19.5 12 7 19.2z" />,
  pause: <Path d="M9 5.5v13M15 5.5v13" />,
  eye: (
    <G>
      <Path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <Circle cx={12} cy={12} r={3} />
    </G>
  ),
  "eye-off": (
    <Path d="M3 3l18 18M10.6 5.6c.5-.1.9-.1 1.4-.1 6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.8M6.5 6.8C3.9 8.6 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  ),
  video: (
    <G>
      <Path d="M3.5 6.5h11a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 2 16V8a1.5 1.5 0 0 1 1.5-1.5z" />
      <Path d="m16 10.5 5-3v9l-5-3" />
    </G>
  ),
  sound: <Path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9.2a4 4 0 0 1 0 5.6M18 6.6a7.5 7.5 0 0 1 0 10.8" />,
  mute: <Path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16.5 9.8l4.5 4.4M21 9.8l-4.5 4.4" />,
  comment: (
    <Path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.6 0-3-.4-4.3-1L3 20.5l1.2-4.4A8.5 8.5 0 1 1 21 11.5z" />
  ),
  clock: (
    <G>
      <Circle cx={12} cy={12} r={8.5} />
      <Path d="M12 7.5V12l3 2" />
    </G>
  ),
  bookmark: <Path d="M6.5 3.5h11a1 1 0 0 1 1 1v16L12 16.8 5.5 20.5v-16a1 1 0 0 1 1-1z" />,
  // The tab bar's clapper (components/icons/ReelsIcon), for the profile Reels tab.
  reels: (
    <G>
      <Rect x={3.5} y={3.5} width={17} height={17} rx={4.5} />
      <Path d="M3.5 8.5h17M8.6 3.5l3 5M14.4 3.5l3 5M10.5 12.4l4 2.4-4 2.4z" />
    </G>
  ),
  "cloud-up": (
    <Path d="M7 18.5a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.6 1.5 3.8 3.8 0 0 1-.6 7.5M12 11.5v8M9 14.5l3-3 3 3" />
  ),
} satisfies Partial<Record<LineIconName, React.ReactElement>>;
