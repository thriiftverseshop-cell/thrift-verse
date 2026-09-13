import * as React from "react";
import Svg, { Path, Rect, SvgProps } from "react-native-svg";
import { colors } from "@/constants/tokens";

interface ReelsIconProps extends SvgProps {
  size?: number;
}

/** Closet tab bar "Reels" — outline clapper frame with play, straight from the Flow 01 mock. */
const ReelsIcon: React.FC<ReelsIconProps> = ({
  size,
  color,
  strokeWidth = 1.8,
  ...props
}) => {
  const stroke = color || colors.ink;
  const line = {
    stroke,
    strokeWidth,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <Svg
      width={size || (props.width as number) || 24}
      height={size || (props.height as number) || 24}
      viewBox="0 0 24 24"
      fill="none"
      {...props}
    >
      <Rect x={3.5} y={3.5} width={17} height={17} rx={4.5} {...line} />
      <Path d="M3.5 8.5h17M8.6 3.5l3 5M14.4 3.5l3 5" {...line} />
      <Path d="m10.5 12.4 4 2.4-4 2.4z" {...line} />
    </Svg>
  );
};

export default ReelsIcon;
