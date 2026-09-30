import { PolicyPage } from "@/components/policy";
import { PRIVACY_POLICY } from "@/lib/policies";

/** Privacy Policy — text in lib/policies, chrome in components/policy. */
export default function PrivacyRoute() {
  return <PolicyPage doc={PRIVACY_POLICY} />;
}
