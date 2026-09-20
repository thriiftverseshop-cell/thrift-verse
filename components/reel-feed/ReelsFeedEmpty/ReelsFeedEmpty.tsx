import { colors } from "@/constants/tokens";
import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { ReelFeedState } from "../ReelFeedStates";
import type { ReelsFeedEmptyProps } from "./ReelsFeedEmpty.types";

/**
 * What the Reels tab says when there's nothing to play: offline, a Following
 * feed with nobody (or nothing new) in it, or a For You feed waiting for the
 * first reel. The wording follows whoever is watching (lib/reel-copy).
 */
export function ReelsFeedEmpty({
  failed,
  tab,
  followsReady,
  hasFollows,
  isSignedIn,
  copy,
  onRetry,
  onSwitchTab,
  onExplore,
  onPostFirst,
}: ReelsFeedEmptyProps) {
  if (failed) {
    return (
      <ReelFeedState
        icon="refresh"
        title="You're offline"
        body="Reels need a connection. We'll bring you back to this one when you're online."
        primaryLabel="Try again"
        onPrimary={onRetry}
      />
    );
  }

  if (tab === "following") {
    // Someone who does follow people shouldn't see "follow someone" for a
    // moment while their follows load.
    if (!followsReady) {
      return (
        <View style={styles.centre}>
          <ActivityIndicator color={colors.white} />
        </View>
      );
    }

    return hasFollows ? (
      <ReelFeedState
        icon="clock"
        title={copy.followQuiet.title}
        body={copy.followQuiet.body}
        primaryLabel="Watch For You"
        onPrimary={onSwitchTab}
        secondaryLabel={copy.followQuiet.secondary}
        onSecondary={onExplore}
      />
    ) : (
      <ReelFeedState
        icon="user"
        title={copy.followEmpty.title}
        body={copy.followEmpty.body}
        primaryLabel={copy.followEmpty.primary}
        onPrimary={onExplore}
        secondaryLabel="Watch For You instead"
        onSecondary={onSwitchTab}
      />
    );
  }

  return (
    <ReelFeedState
      icon="play"
      title={copy.forYou.title}
      body={copy.forYou.body}
      primaryLabel={isSignedIn ? "Post the first reel" : "Browse finds instead"}
      onPrimary={isSignedIn ? onPostFirst : onExplore}
      secondaryLabel={isSignedIn ? "Browse finds instead" : undefined}
      onSecondary={isSignedIn ? onExplore : undefined}
    />
  );
}

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: "center", justifyContent: "center" },
});
