import * as React from "react";
import Svg, { Path, SvgProps } from "react-native-svg";
import { colors } from "@/constants/tokens";

interface ArrowRightIconProps extends SvgProps {
  size?: number;
}

const ArrowRightIcon: React.FC<ArrowRightIconProps> = ({ size, ...props }) => (
  <Svg
    fill="none"
    viewBox="0 0 24 24"
    width={size || (props.width as number) || 24}
    height={size || (props.height as number) || 24}
    {...props}
  >
    <Path
      stroke={props.color || colors.ink}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2.5}
      d="M4 12h16m0 0l-6-6m6 6l-6 6"
    />
  </Svg>
);

export default ArrowRightIcon;
