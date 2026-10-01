import type { LineIconName } from "../LineIcon";

export interface RingMarkProps {
  icon: LineIconName;
  /** Circle diameter in px (the ring sits 12px outside). Default 96. */
  size?: number;
}
