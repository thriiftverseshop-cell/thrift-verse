import { PolicyPage } from "@/components/policy";
import { TERMS_OF_SERVICE } from "@/lib/policies";

/** Terms & Conditions — text in lib/policies, chrome in components/policy. */
export default function TermsRoute() {
  return <PolicyPage doc={TERMS_OF_SERVICE} />;
}
