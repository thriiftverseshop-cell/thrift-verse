import { PolicyPage } from "@/components/policy";
import { REFUND_POLICY } from "@/lib/policies";

/** Return & Refund Policy — text in lib/policies, chrome in components/policy. */
export default function RefundRoute() {
  return <PolicyPage doc={REFUND_POLICY} />;
}
