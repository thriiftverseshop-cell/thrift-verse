import { ActionDock } from "@/components/_atomic/molecules";
import React from "react";
import type { CheckoutDockProps } from "./CheckoutDock.types";

/** Bottom of a checkout step: the running total, then the one primary action. */
export function CheckoutDock(props: CheckoutDockProps) {
  return <ActionDock {...props} />;
}
