import { GroupLink, ListGroup } from "@/components/_atomic/molecules";
import { DayRow } from "@/components/seller-performance";
import { dayLabel } from "@/lib/earnings-period";
import { formatCount } from "@/lib/format-count";
import { formatRupees } from "@/lib/format-currency";
import React, { useState } from "react";
import type { DaysGroupProps } from "./DaysGroup.types";

/** Days listed before "Show all". */
const DAYS_SHOWN = 7;

/**
 * Store Performance's "By day" list: every day that sold, newest first — the
 * table behind the revenue chart. Long periods show a week and a "Show all".
 */
export function DaysGroup({ series }: DaysGroupProps) {
  const [showAll, setShowAll] = useState(false);
  const soldDays = series.filter((point) => point.orders > 0).reverse();
  const days = showAll ? soldDays : soldDays.slice(0, DAYS_SHOWN);

  return (
    <ListGroup
      label="By day"
      action={
        soldDays.length > DAYS_SHOWN ? (
          <GroupLink label={showAll ? "Show less" : "Show all"} onPress={() => setShowAll((open) => !open)} />
        ) : undefined
      }
    >
      {days.map((point) => (
        <DayRow
          key={point.day}
          day={dayLabel(point.day)}
          meta={`${formatCount(point.orders)} ${point.orders === 1 ? "order" : "orders"}`}
          amount={formatRupees(Math.round(point.net))}
        />
      ))}
    </ListGroup>
  );
}
