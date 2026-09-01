import * as React from "react";
import Svg, { Circle, Path, SvgProps } from "react-native-svg";
import { colors } from "@/constants/tokens";

interface CoinsIconProps extends SvgProps {
  size?: number;
}

/**
 * Stacked-coins icon used across the Thrift Coin surfaces (balance card, banner,
 * chip, top-up header). Stroke-based so it inherits its colour from `color`.
 */
const CoinsIcon: React.FC<CoinsIconProps> = ({ size, ...props }) => {
  const stroke = props.color || colors.ink;
  const dimension = size || (props.width as number) || 24;
  return (
    <Svg
      width={dimension}
      height={dimension}
      viewBox="0 0 24 24"
      fill="none"
      {...props}
    >
      <Circle cx={8} cy={8} r={6} stroke={stroke} strokeWidth={2} />
      <Path
        d="M18.09 10.37A6 6 0 1 1 10.34 18"
        stroke={stroke}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M7 6h1v4"
        stroke={stroke}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="m16.71 13.88.7.71-2.82 2.82"
        stroke={stroke}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

export default CoinsIcon;
