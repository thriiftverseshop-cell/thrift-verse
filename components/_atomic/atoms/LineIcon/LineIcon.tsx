import { colors } from "@/constants/tokens";
import React from "react";
import Svg from "react-native-svg";
import type { LineIconProps } from "./LineIcon.types";
import { ACTION_SHAPES } from "./actionShapes";
import { CATEGORY_SHAPES } from "./categoryShapes";
import { CONTROL_SHAPES } from "./controlShapes";
import { MENU_SHAPES } from "./menuShapes";
import { REEL_SHAPES } from "./reelShapes";
import { VERIFICATION_SHAPES } from "./verificationShapes";

const SHAPES: Record<LineIconProps["name"], React.ReactElement> = { ...CONTROL_SHAPES, ...MENU_SHAPES, ...ACTION_SHAPES, ...CATEGORY_SHAPES, ...REEL_SHAPES, ...VERIFICATION_SHAPES };

/**
 * Rounded outline icon (design system: Lucide-style line, 1.8 rest / 2 active).
 * One component with a `name` prop instead of a file per glyph.
 *
 *   <LineIcon name="bag" size={18} color={colors.ink} />
 */
export function LineIcon({ name, size = 24, color = colors.ink, strokeWidth = 1.8, fill = "none" }: LineIconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {SHAPES[name]}
    </Svg>
  );
}
