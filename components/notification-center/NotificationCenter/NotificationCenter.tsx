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
import type { Swipeable } from "react-native-gesture-handler";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { NotificationActionsSheet } from "../NotificationActionsSheet";
import { NotificationRow } from "../NotificationRow";

/**
 * Notifications (Flow 01) — one day at a time, unread first by nature since
 * the list is newest first. Swipe a row to delete it, long-press for the rest,
 * and "Mark all read" clears the bell in one tap.
 */
export function NotificationCenter() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const feed = useNotificationCenter();
  // Only one row stays open at a time — the last one swiped.
  const openRow = useRef<Swipeable | null>(null);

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

  const markAllRead = (
    <Pressable onPress={feed.markAllRead} hitSlop={8} accessibilityRole="button">
      {({ pressed }) => (
        // label = 13/18
        <Typography variation="label" style={[styles.markAll, pressed && styles.markAllPressed]}>
          Mark all read
        </Typography>
      )}
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar
        title="Notifications"
        onBack={() => router.back()}
        right={feed.unreadCount > 0 ? markAllRead : undefined}
      />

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
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              {/* overline = 11/14 caps */}
              <Typography variation="overline" style={styles.sectionTitle} accessibilityRole="header">
                {section.title}
              </Typography>
            </View>
          )}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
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
  content: { paddingTop: spacing.sm },
  emptyContent: { flexGrow: 1, justifyContent: "center" },
  markAll: { fontFamily: fonts.bold, color: colors.caramel },
  markAllPressed: { opacity: 0.6 },
  sectionHeader: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
    paddingBottom: 6,
    backgroundColor: colors.white,
  },
  sectionTitle: { color: colors.inkFaint },
  // Starts under the text, clear of the disc (gutter + disc + gap).
  separator: { height: 1, marginLeft: spacing.gutter + 56, backgroundColor: colors.line },
});
