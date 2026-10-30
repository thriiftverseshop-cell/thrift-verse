import { BackTopBar, EmptyState } from "@/components/_atomic/molecules";
import { FullScreenLoader } from "@/components/atoms/FullScreenLoader";
import { GuestGate } from "@/components/guest/GuestGate";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { useNotificationCenter } from "@/hooks/useNotificationCenter";
import type { AppNotification } from "@/lib/types/database";
import { useRouter } from "expo-router";
import React, { useRef } from "react";
import { Pressable, RefreshControl, SectionList, StatusBar, StyleSheet, View } from "react-native";
import type { SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { NotificationActionsSheet } from "../NotificationActionsSheet";
import { NotificationRow } from "../NotificationRow";

/**
 * Notifications (Flow 01) — grouped like Instagram's activity feed (Today,
 * Yesterday, This week…), newest first. Swipe a row to delete it, long-press
 * for the rest, and "Mark all read" on the first heading clears the bell.
 */
export function NotificationCenter() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const feed = useNotificationCenter();
  // Only one row stays open at a time — the last one swiped.
  const openRow = useRef<SwipeableMethods | null>(null);

  if (feed.isGuest) {
    return (
      <GuestGate
        title="Sign in for updates"
        description="Order updates, sale alerts and review decisions land here once you're signed in."
        returnTo="/notifications"
        icon="bell"
        onBack={() => router.back()}
      />
    );
  }

  const closeOpenRow = () => {
    openRow.current?.close();
    openRow.current = null;
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar title="Notifications" onBack={() => router.back()} />

      {feed.loading ? (
        <FullScreenLoader />
      ) : (
        <SectionList
          sections={feed.sections}
          keyExtractor={(item: AppNotification) => item.id}
          renderItem={({ item }) => (
            <NotificationRow
              item={item}
              onPress={feed.open}
              onLongPress={feed.openActions}
              onDelete={feed.remove}
              onSwipeOpen={(ref) => {
                if (openRow.current && openRow.current !== ref) openRow.current.close();
                openRow.current = ref;
              }}
            />
          )}
          renderSectionHeader={({ section }) => {
            const first = section === feed.sections[0];
            return (
              <View style={[styles.sectionHeader, !first && styles.sectionDivider]}>
                {/* h4 = 16/22 */}
                <Typography variation="h4" style={styles.sectionTitle} accessibilityRole="header">
                  {section.title}
                </Typography>
                {first && feed.unreadCount > 0 ? (
                  <Pressable onPress={feed.markAllRead} hitSlop={8} accessibilityRole="button">
                    {({ pressed }) => (
                      // label = 13/18
                      <Typography variation="label" style={[styles.markAll, pressed && styles.markAllPressed]}>
                        Mark all read
                      </Typography>
                    )}
                  </Pressable>
                ) : null}
              </View>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              icon="bell"
              title="Nothing yet"
              description="Order updates, sale alerts and review decisions show up here."
            />
          }
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + spacing.lg },
            feed.sections.length === 0 && styles.emptyContent,
          ]}
          // Instagram's headings scroll away with their rows.
          stickySectionHeadersEnabled={false}
          onScrollBeginDrag={closeOpenRow}
          refreshControl={
            <RefreshControl
              refreshing={feed.refreshing}
              onRefresh={feed.onRefresh}
              tintColor={colors.ink}
            />
          }
        />
      )}

      <NotificationActionsSheet
        item={feed.openFor}
        onToggleRead={feed.toggleRead}
        onDelete={feed.removeOpened}
        onReport={feed.reportOpened}
        onClose={feed.closeActions}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  content: { paddingTop: spacing.xs },
  emptyContent: { flexGrow: 1, justifyContent: "center" },
  markAll: { fontFamily: fonts.bold, color: colors.caramel },
  markAllPressed: { opacity: 0.6 },
  // Instagram-style heading: bold sentence case, rows run on without rules,
  // and a hairline marks where one day ends and the next begins.
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: colors.white,
  },
  sectionDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, marginTop: spacing.sm },
  sectionTitle: { fontFamily: fonts.bold, color: colors.ink },
});
