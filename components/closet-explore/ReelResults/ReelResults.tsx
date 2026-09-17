import { WorkInProgressCard } from "@/components/_atomic/molecules";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { ReelResultsProps } from "./ReelResults.types";

/**
 * Reels tab — work in progress. Reel search (a 9:13 video grid with views and
 * tagged prices) is built after the profile section and the Reels feature.
 */
export function ReelResults({ query }: ReelResultsProps) {
  return (
    <View style={styles.wrap}>
      <WorkInProgressCard
        icon="search"
        title="Reels search is on the way"
        description={`Soon you'll find reels tagged "${query}" — watch closets style their pieces and shop straight from the video.`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingTop: 20,
  },
});
