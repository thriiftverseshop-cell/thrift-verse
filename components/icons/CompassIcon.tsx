import * as React from "react";
import Svg, { Circle, Path, SvgProps } from "react-native-svg";
import { colors } from "@/constants/tokens";

interface CompassIconProps extends SvgProps {
  size?: number;
}

/** Closet tab bar "Explore" — outline compass, straight from the Flow 01 mock. */
const CompassIcon: React.FC<CompassIconProps> = ({
  size,
  color,
  strokeWidth = 1.8,
  ...props
}) => {
  const stroke = color || colors.ink;
  return (
    <Svg
      width={size || (props.width as number) || 24}
      height={size || (props.height as number) || 24}
      viewBox="0 0 24 24"
      fill="none"
      {...props}
    >
      <Circle
        cx={12}
        cy={12}
        r={8.5}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="m15.2 8.8-1.9 4.5-4.5 1.9 1.9-4.5z"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

export default CompassIcon;
