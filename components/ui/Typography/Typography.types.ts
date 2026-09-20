import { TextProps } from "react-native";
import { type TextIntent } from "@/constants/theme";
import { typeScale, type TypeVariation } from "@/constants/tokens";

export type TypographyVariation = TypeVariation;

export interface TypographyProps extends TextProps {
  variation?: TypographyVariation;
  intent?: TextIntent;
  children: React.ReactNode;
}

/**
 * The type ramp lives in constants/tokens.js — edit it there, not here.
 * Weight is carried by `fontFamily`, never `fontWeight`: the app loads one file
 * per weight, so a numeric weight would be synthesized or dropped on native.
 */
export const TYPOGRAPHY_CONFIG = typeScale;
