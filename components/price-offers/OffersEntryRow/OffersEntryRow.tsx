import { ListGroup, ListRow } from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { OffersEntryRowProps } from "./OffersEntryRow.types";

/**
 * The way into Offers from a store's Orders tab: one bordered row above the
 * status chips, with how many offers wait on a reply. Kept out of the chips —
 * offers aren't orders.
 */
export function OffersEntryRow({ waiting, onPress }: OffersEntryRowProps) {
  return (
    <View style={styles.wrap}>
      <ListGroup>
        <ListRow
          icon="tag"
          label="Offers"
          value={waiting > 0 ? `${waiting} waiting on you` : "See all"}
          valueTone={waiting > 0 ? "caramel" : "faint"}
          onPress={onPress}
        />
      </ListGroup>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: spacing.sm, paddingHorizontal: spacing.gutter },
});
