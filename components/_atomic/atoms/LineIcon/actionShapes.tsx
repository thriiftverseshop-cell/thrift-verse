import React from "react";
import { Circle, G, Path, Rect } from "react-native-svg";
import type { LineIconName } from "./LineIcon.types";

/** Action glyphs (copy, sync, contact, send, listing tools), in the Flow 01 line style. */
export const ACTION_SHAPES = {
  copy: (
    <G>
      <Rect x={9} y={9} width={11} height={11} rx={2.5} />
      <Path d="M5 15V6.5A1.5 1.5 0 0 1 6.5 5H15" />
    </G>
  ),
  refresh: <Path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4" />,
  mail: (
    <G>
      <Rect x={3.5} y={5.5} width={17} height={13} rx={2.5} />
      <Path d="m4 7 8 6 8-6" />
    </G>
  ),
  send: <Path d="M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5z" />,
  call: (
    <Path d="M5.5 3.5h3l1.5 4.5-2 1.2a11 11 0 0 0 6.8 6.8l1.2-2 4.5 1.5v3a2 2 0 0 1-2 2A16.5 16.5 0 0 1 3.5 5.5a2 2 0 0 1 2-2z" />
  ),
  // Three dots for an overflow menu; the tiny rings read as solid dots at 1.8 stroke.
  more: (
    <G>
      <Circle cx={5.5} cy={12} r={1} />
      <Circle cx={12} cy={12} r={1} />
      <Circle cx={18.5} cy={12} r={1} />
    </G>
  ),
  pencil: <Path d="M15.5 5.5l3 3M4 20l1-4.5L16.3 4.2a2.1 2.1 0 0 1 3 3L8 18.5z" />,
  globe: (
    <G>
      <Circle cx={12} cy={12} r={8.5} />
      <Path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5s1.1-6.1 3.4-8.5" />
    </G>
  ),
  trash: <Path d="M4.5 7h15M9.5 7V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v2M6.5 7l.8 12a1.6 1.6 0 0 0 1.6 1.5h6.2a1.6 1.6 0 0 0 1.6-1.5l.8-12M10 11v5.5M14 11v5.5" />,
  // Three finder squares and a few modules — the store link's QR code.
  qr: (
    <G>
      <Rect x={4} y={4} width={6} height={6} rx={1.2} />
      <Rect x={14} y={4} width={6} height={6} rx={1.2} />
      <Rect x={4} y={14} width={6} height={6} rx={1.2} />
      <Path d="M14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5zM14 20h.01M20 14h.01" />
    </G>
  ),
} satisfies Partial<Record<LineIconName, React.ReactElement>>;
