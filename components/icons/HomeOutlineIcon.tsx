import * as React from "react";
import Svg, { Path, SvgProps } from "react-native-svg";
import { colors } from "@/constants/tokens";

interface HomeOutlineIconProps extends SvgProps {
  size?: number;
}

/** Closet tab bar "Home" — outline house, straight from the Flow 01 mock. */
const HomeOutlineIcon: React.FC<HomeOutlineIconProps> = ({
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
      <Path
        d="M3.5 10.6 12 3.5l8.5 7.1"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M5.5 9.5V19a1.5 1.5 0 0 0 1.5 1.5h3v-5.2a2 2 0 0 1 4 0v5.2h3A1.5 1.5 0 0 0 18.5 19V9.5"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

export default HomeOutlineIcon;
