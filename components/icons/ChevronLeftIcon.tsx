import * as React from "react";
import Svg, { Path, SvgProps } from "react-native-svg";
import { colors } from "@/constants/tokens";

/**
 * Lucide-style chevron-left — 1.8 stroke, rounded caps, per the v2.1 icon spec
 * (1.8 rest / 2–2.2 active). This is the back affordance in the redesign;
 * BackIcon is the older filled arrow-with-tail and stays with legacy screens.
 */
const ChevronLeftIcon = (props: SvgProps) => (
  <Svg
    viewBox="0 0 24 24"
    width={props.width || 24}
    height={props.height || 24}
    fill="none"
    {...props}
  >
    <Path
      stroke={props.color || colors.ink}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M15 18 9 12l6-6"
    />
  </Svg>
);
export default ChevronLeftIcon;
