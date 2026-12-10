import { UnderlineTabs } from "@/components/_atomic/molecules";
import { departmentsReady, SHOP_DEPARTMENTS, type ShopDepartment } from "@/lib/departments";
import { useAppSelector } from "@/store/hooks";
import React from "react";
import type { DepartmentTabsProps } from "./DepartmentTabs.types";

type Tab = ShopDepartment | "all";

const TABS: { value: Tab; label: string }[] = [{ value: "all", label: "All" }, ...SHOP_DEPARTMENTS];

/**
 * Explore discovery — All / Women / Men / Kids (081) over the category chips.
 * Nothing until 081 is applied (no category says whether it has departments).
 */
export function DepartmentTabs({ selected, onSelect }: DepartmentTabsProps) {
  const categories = useAppSelector((state) => state.categories.categories);
  if (!departmentsReady(categories)) return null;
  return (
    <UnderlineTabs<Tab>
      tabs={TABS}
      value={selected ?? "all"}
      onChange={(tab) => onSelect(tab === "all" ? null : tab)}
    />
  );
}
