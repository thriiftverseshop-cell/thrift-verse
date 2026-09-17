import React from "react";
import { Circle, G, Path, Rect } from "react-native-svg";
import type { LineIconName } from "./LineIcon.types";

/**
 * Category glyphs. hanger, tee, shoe and handbag are copied from the Flow 01
 * mock; the rest are drawn to match them on the same 24px grid.
 */
export const CATEGORY_SHAPES = {  hanger: (
    <Path d="M12 4.5a1.8 1.8 0 1 1 1.8 1.8c-.9.4-1.8 1-1.8 2.2l8.3 5.2a1 1 0 0 1-.5 1.8h-15.6a1 1 0 0 1-.5-1.8L11.5 8.5" />
  ),
  tee: <Path d="m4 6.5 4-2.5a4 4 0 0 0 8 0l4 2.5-1.8 3.2-2.2-1V20H8V8.7l-2.2 1z" />,
  shoe: (
    <G>
      <Path d="M3 16.5c.2-1.6.6-3.6 1-4.8l3.2-1 2.4 2c2 1.6 4.8 2.1 8 2.5 1.7.2 3.4.9 3.4 2.3v1.3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
      <Path d="m9.5 12.5 1-1.5M12 14l1-1.5" />
    </G>
  ),
  handbag: (
    <G>
      <Path d="M5.5 9h13l-1.1 11a1 1 0 0 1-1 .9H7.6a1 1 0 0 1-1-.9z" />
      <Path d="M9 9V7a3 3 0 0 1 6 0v2" />
    </G>
  ),
  sunglasses: (
    <G>
      <Circle cx={7} cy={13.5} r={3.5} />
      <Circle cx={17} cy={13.5} r={3.5} />
      <Path d="M10.5 13.5h3M3.5 13 5.2 7.5h2.3M20.5 13l-1.7-5.5h-2.3" />
    </G>
  ),
  gem: (
    <G>
      <Path d="M7 4.5h10l3.5 4.5L12 20 3.5 9z" />
      <Path d="M3.5 9h17M9.5 9 12 20l2.5-11M9 4.5 9.5 9M15 4.5 14.5 9" />
    </G>
  ),
  plant: (
    <G>
      <Path d="M7.5 14.5h9l-1.2 5.5H8.7z" />
      <Path d="M12 14.5V9.5" />
      <Path d="M12 9.5c0-3 1.8-5 5-5 0 3-1.8 5-5 5z" />
      <Path d="M12 11.5c0-2.4-1.5-4-4-4 0 2.4 1.5 4 4 4z" />
    </G>
  ),
  phone: (
    <G>
      <Rect x={7} y={3} width={10} height={18} rx={2.5} />
      <Path d="M11 17.5h2" />
    </G>
  ),
  book: (
    <G>
      <Path d="M12 6.8C10.2 5.5 7.7 4.8 4.5 4.8v13c3.2 0 5.7.7 7.5 2 1.8-1.3 4.3-2 7.5-2v-13c-3.2 0-5.7.7-7.5 2z" />
      <Path d="M12 6.8v13" />
    </G>
  ),
  grid: (
    <G>
      <Rect x={4.5} y={4.5} width={6} height={6} rx={1.5} />
      <Rect x={13.5} y={4.5} width={6} height={6} rx={1.5} />
      <Rect x={4.5} y={13.5} width={6} height={6} rx={1.5} />
      <Rect x={13.5} y={13.5} width={6} height={6} rx={1.5} />
    </G>
  ),
} satisfies Partial<Record<LineIconName, React.ReactElement>>;
