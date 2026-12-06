import type { MyResponse } from "@/lib/buyer-requests";

export interface MyResponseRowProps {
  response: MyResponse;
  /** Opens the request this answers. */
  onPress: () => void;
  /** Takes the response back; shown only while the buyer hasn't been told. */
  onWithdraw: () => void;
  withdrawing?: boolean;
}
