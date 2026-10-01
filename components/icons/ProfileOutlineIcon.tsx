import * as React from "react";
import Svg, { Circle, Path, SvgProps } from "react-native-svg";
import { colors } from "@/constants/tokens";

interface ProfileOutlineIconProps extends SvgProps {
  size?: number;
}

/** Closet tab bar "Profile" — outline person, straight from the Flow 01 mock. */
const ProfileOutlineIcon: React.FC<ProfileOutlineIconProps> = ({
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
        cy={8}
        r={3.6}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M5 20.2c.8-3.6 3.7-5.4 7-5.4s6.2 1.8 7 5.4"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

export default ProfileOutlineIcon;
