import type { ShopDepartment } from "@/lib/departments";

export interface DepartmentTabsProps {
  /** null = everyone (All). */
  selected: ShopDepartment | null;
  onSelect: (department: ShopDepartment | null) => void;
}
