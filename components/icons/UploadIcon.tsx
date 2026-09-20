import * as React from "react";
import Svg, { Path, SvgProps } from "react-native-svg";
import { colors } from "@/constants/tokens";

/**
 * Lucide-style upload — tray with an arrow rising out of it. 1.8 stroke,
 * rounded caps, per the v2.1 icon spec.
 */
const UploadIcon = (props: SvgProps) => (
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
      d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"
    />
  </Svg>
);
export default UploadIcon;
