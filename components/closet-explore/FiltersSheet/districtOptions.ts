import type { SelectOption } from "@/components/ui/Select";
import { districtsOfNepal } from "@/lib/constants/districts";

/** District picker options; the empty value clears the filter. */
export const DISTRICT_OPTIONS: SelectOption[] = [
  { label: "Any district", value: "" },
  ...districtsOfNepal.map((district) => ({ label: district, value: district })),
];
