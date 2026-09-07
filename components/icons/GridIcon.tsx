import * as React from "react";
import Svg, { Rect, SvgProps } from "react-native-svg";
import { colors } from "@/constants/tokens";

interface GridIconProps extends SvgProps {
  size?: number;
}

/** Four rounded tiles — "your listings / your storefront grid". */
const GridIcon: React.FC<GridIconProps> = ({ size, ...props }) => (
  <Svg
    fill="none"
    viewBox="0 0 24 24"
    width={size || (props.width as number) || 24}
    height={size || (props.height as number) || 24}
    {...props}
  >
    {[
      { x: 3, y: 3 },
      { x: 13.5, y: 3 },
      { x: 3, y: 13.5 },
      { x: 13.5, y: 13.5 },
    ].map((tile) => (
      <Rect
        key={`${tile.x}-${tile.y}`}
        x={tile.x}
        y={tile.y}
        width={7.5}
        height={7.5}
        rx={2.2}
        stroke={props.color || colors.ink}
        strokeWidth={1.9}
      />
    ))}
  </Svg>
);

export default GridIcon;
