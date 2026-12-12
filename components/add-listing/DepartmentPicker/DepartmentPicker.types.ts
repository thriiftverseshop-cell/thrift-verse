import type { Department } from "@/lib/types/database";

export interface DepartmentPickerProps {
  /** The picked department, or null. */
  value: Department | null;
  onChange: (department: Department | null) => void;
  /** Shown under the chips in red — "Pick who it's for". */
  error?: string;
  /** Shown under the chips while there's no error (e.g. on an old listing). */
  hint?: string;
}
