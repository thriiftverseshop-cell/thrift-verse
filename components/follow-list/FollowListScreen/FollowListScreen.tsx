import { BackTopBar, EmptyState, OutlinePillButton, UnderlineTabs } from "@/components/_atomic/molecules";
import { AuthPromptModal } from "@/components/guest/AuthPromptModal";
import { InfoBox } from "@/components/atoms/InfoBox";
import { colors, spacing } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { FOLLOW_AUTH_PROMPT, useFollows } from "@/hooks/useFollows";
import { useFollowList } from "@/hooks/useFollowList";
import { useFollowStats } from "@/hooks/useFollowStats";
import { useOpenExplore } from "@/hooks/useOpenExplore";
import { useShareProfile } from "@/hooks/useShareProfile";
import { followTabLabel } from "@/lib/follow-model";
import type { FollowListKind } from "@/lib/types/follows";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { FollowPersonRow } from "../FollowPersonRow";
import { NewFollowersNote } from "../NewFollowersNote";
import type { FollowListScreenProps } from "./FollowListScreen.types";

/**
 * Who follows someone, and who they follow (both tabs, one screen). Your own
 * Followers tab leads with the week's new ones — the number a seller actually
 * watches. Each row can be followed back without leaving.
 */
export function FollowListScreen({ userId, kind, handle }: FollowListScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const follows = useFollows();
  const stats = useFollowStats(userId);
  const [tab, setTab] = useState<FollowListKind>(kind);
  const list = useFollowList(userId, tab, Boolean(user));
  const openExplore = useOpenExplore();
  const share = useShareProfile();
  const isSelf = Boolean(userId && userId === user?.id);
  const mine = isSelf && tab === "followers";

  const empty = isSelf
    ? tab === "followers"
      ? { title: "No followers yet", description: "Share your store and the first ones will find you." }
      : { title: "Not following anyone yet", description: "Follow closets and stores to see their drops first." }
    : tab === "followers"
      ? { title: "No followers yet", description: "Nobody follows them yet." }
      : { title: "Not following anyone", description: "They haven't followed anyone yet." };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar title={handle ? `@${handle}` : "Follows"} onBack={() => router.back()} />
      <UnderlineTabs
        fill
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "followers", label: followTabLabel("followers", stats.followers), icon: "user" },
          { value: "following", label: followTabLabel("following", stats.following), icon: "heart" },
        ]}
      />

      {!user ? (
        <View style={styles.centre}>
          <EmptyState icon="user" title="Sign in to see who follows" description={FOLLOW_AUTH_PROMPT.description} />
        </View>
      ) : (
        <FlatList
          data={list.people}
          keyExtractor={(person) => person.id}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={colors.ink} />}
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.4}
          ListHeaderComponent={
            <>
              {list.failed ? (
                <InfoBox type="error" message="This list couldn't load. Pull down to try again." style={styles.note} />
              ) : null}
              {mine && stats.newFollowers7d ? <NewFollowersNote count={stats.newFollowers7d} /> : null}
            </>
          }
          renderItem={({ item }) => (
            <FollowPersonRow
              person={item}
              following={follows.isFollowing(item.id)}
              isSelf={item.id === user?.id}
              onToggleFollow={() => follows.toggleFollow(item.id)}
              onPress={() => router.push(`/store/${item.id}` as never)}
            />
          )}
          ListEmptyComponent={
            list.loading ? (
              <View style={styles.centre}>
                <ActivityIndicator color={colors.ink} />
              </View>
            ) : (
              <View style={styles.centre}>
                <EmptyState icon="user" {...empty} />
                {isSelf ? (
                  <OutlinePillButton
                    label={tab === "followers" ? "Share your store" : "Discover sellers"}
                    icon={tab === "followers" ? "share" : "search"}
                    onPress={tab === "followers" ? share : () => openExplore()}
                    style={styles.cta}
                  />
                ) : null}
              </View>
            )
          }
          ListFooterComponent={list.loadingMore ? <ActivityIndicator style={styles.footer} color={colors.ink} /> : null}
        />
      )}

      <AuthPromptModal
        visible={follows.followPromptOpen}
        {...FOLLOW_AUTH_PROMPT}
        returnTo={userId ? `/follows/${userId}` : "/(tabs)/home"}
        onClose={follows.closeFollowPrompt}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  content: { flexGrow: 1, gap: 8, paddingTop: spacing.md, paddingHorizontal: spacing.gutter },
  centre: { flexGrow: 1, gap: spacing.md, justifyContent: "center", paddingVertical: spacing.xxl },
  cta: { alignSelf: "center" },
  note: { marginBottom: spacing.sm },
  footer: { paddingVertical: spacing.lg },
});
