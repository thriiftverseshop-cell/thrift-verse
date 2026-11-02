import { LineIcon } from "@/components/_atomic/atoms";
import { EmptyState } from "@/components/_atomic/molecules";
import { ActionModal } from "@/components/ui/ActionModal";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { askHint } from "@/lib/reel-copy";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius, spacing } from "@/constants/tokens";
import { useReelComments } from "@/hooks/useReelComments";
import type { ReelComment, ReelCommentReply } from "@/lib/reel-comments";
import { daysAgoLabel } from "@/lib/relative-time";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import { Image } from "expo-image";
import React, { useState } from "react";
import { ActivityIndicator, FlatList, Keyboard, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Easing, runOnJS, withTiming } from "react-native-reanimated";
import type { ReelCommentsSheetProps } from "./ReelCommentsSheet.types";

/** Nobody wants to be first, so the empty thread offers the real questions. */
const STARTERS = ["Is it true to size?", "Any flaws?", "Still available?"];

const CLOSE = { duration: 220, easing: Easing.in(Easing.quad) };

/**
 * Questions and the closet's answers (Flow 04 C1/C2, note 17).
 *
 * Built for a question-and-answer shape rather than chatter: top-level
 * questions, one reply deep, and only the reel's owner can reply — so a buyer
 * can tell the owner's word from a bystander's guess.
 *
 * It opens the way Instagram's and TikTok's do: the app's BottomSheet at a
 * fixed height with a clear backdrop, while the reel — still playing — shrinks
 * into the space above it off the same `progress`. The sheet brings the rest:
 * header drag, tap-outside and back to close, growing to full height with the
 * composer riding on the keyboard.
 *
 * Deleting asks first, in the app's ActionModal like "Delete this reel?" — a
 * thread can't be undeleted, and the Delete link sits a thumb's width from
 * Reply. The modal is rendered inside the sheet so it presents above it.
 */
export function ReelCommentsSheet({
  visible,
  reelId,
  reelOwnerId,
  ownerHandle,
  ownerNoun = "closet",
  viewerIsOwner,
  progress,
  sheetHeight,
  onClose,
  onRequireAccount,
}: ReelCommentsSheetProps) {
  const thread = useReelComments(reelId, visible);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const close = () => {
    setReplyTo(null);
    setDeleting(null);
    onClose();
  };

  // The keyboard would otherwise sit over the modal's buttons.
  const askDelete = (commentId: string) => {
    Keyboard.dismiss();
    setDeleting(commentId);
  };

  // The removal is optimistic, so the modal leaves before the write lands —
  // waiting would only hold a card over a thread the question has already left.
  const confirmDelete = () => {
    const commentId = deleting;
    setDeleting(null);
    if (commentId) void thread.remove(commentId);
  };

  // A guest tapped send: let the panel leave (and the reel grow back) before
  // the sign-in sheet arrives, rather than swapping one for the other mid-air.
  const closeForAccount = () => {
    close();
    onRequireAccount();
  };

  const send = async () => {
    if (!thread.canPost) {
      Keyboard.dismiss();
      progress.set(
        withTiming(0, CLOSE, (finished) => {
          if (finished) runOnJS(closeForAccount)();
        })
      );
      return;
    }
    const ok = await thread.post(draft, replyTo ?? undefined);
    if (ok) {
      setDraft("");
      setReplyTo(null);
    }
  };

  const count = thread.comments.length;
  const canSend = draft.trim().length > 0;
  const replyTarget = replyTo ? thread.comments.find((comment) => comment.id === replyTo) : undefined;
  const replyHandle = replyTarget
    ? replyTarget.author.username
      ? `@${replyTarget.author.username}`
      : replyTarget.author.name
    : null;
  // Read back out of the thread, so a question that goes on its own — a failed
  // post rolled back, a reload — takes its confirm card with it.
  const deleteTarget = deleting ? thread.comments.find((comment) => comment.id === deleting) : undefined;
  const answered = (deleteTarget?.replies.length ?? 0) > 0;

  return (
    <BottomSheet
      visible={visible}
      onClose={close}
      progress={progress}
      height={sheetHeight}
      backdrop="clear"
      scrollable={false}
      padded={false}
      header={
        <View style={styles.header}>
          {/* h4 = 16/22 · caption = 12/16 */}
          <Typography variation="h4" style={styles.title} accessibilityRole="header">
            Comments
          </Typography>
          {count > 0 ? (
            <Typography variation="caption" style={styles.count}>
              {`${count} ${count === 1 ? "question" : "questions"}`}
            </Typography>
          ) : null}
        </View>
      }
      footer={
        <>
          {replyHandle ? (
            <View style={styles.replying}>
              <Typography variation="caption" style={styles.replyingText} numberOfLines={1}>
                {`Answering ${replyHandle}`}
              </Typography>
              <Pressable
                onPress={() => setReplyTo(null)}
                accessibilityRole="button"
                accessibilityLabel="Cancel answer"
                hitSlop={10}
              >
                <LineIcon name="close" size={14} color={colors.inkFaint} strokeWidth={2.2} />
              </Pressable>
            </View>
          ) : null}

          <View style={styles.composer}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={replyTo ? "Answer this question…" : "Ask about this item…"}
              placeholderTextColor={colors.inkFaint}
              style={styles.input}
              maxLength={500}
              multiline
              accessibilityLabel={replyTo ? "Your answer" : "Your question"}
            />
            <Pressable
              onPress={send}
              disabled={thread.posting || !canSend}
              accessibilityRole="button"
              accessibilityLabel={replyTo ? "Post answer" : "Post question"}
              hitSlop={6}
            >
              <View style={[styles.send, !canSend && styles.sendIdle]}>
                {thread.posting ? (
                  <ActivityIndicator color={colors.white} size="small" />
                ) : (
                  <LineIcon name="send" size={19} color={canSend ? colors.white : colors.inkFaint} />
                )}
              </View>
            </Pressable>
          </View>
        </>
      }
    >
      <FlatList
        data={thread.comments}
        keyExtractor={(comment) => comment.id}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={
          thread.error ? (
            <Typography variation="caption" style={styles.error}>
              {thread.error}
            </Typography>
          ) : undefined
        }
        ListEmptyComponent={
          thread.loading ? (
            <ActivityIndicator style={styles.loading} color={colors.ink} />
          ) : (
            <View>
              <EmptyState
                icon="comment"
                title="No questions yet"
                description={
                  ownerHandle
                    ? `Ask about the fit, the fabric or the wear. @${ownerHandle} usually answers within a day.`
                    : askHint(ownerNoun)
                }
              />
              <View style={styles.starters}>
                {STARTERS.map((starter) => (
                  <Pressable
                    key={starter}
                    onPress={() => setDraft(starter)}
                    accessibilityRole="button"
                    accessibilityLabel={`Ask: ${starter}`}
                  >
                    <View style={styles.starter}>
                      <Typography variation="caption" style={styles.starterText}>
                        {starter}
                      </Typography>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          )
        }
        renderItem={({ item: comment }) => (
          <Comment
            comment={comment}
            // Only the closet answers, and only where it hasn't yet.
            canAnswer={viewerIsOwner && comment.replies.length === 0 && replyTo !== comment.id}
            onReply={() => setReplyTo(comment.id)}
            onDelete={comment.isMine || viewerIsOwner ? () => askDelete(comment.id) : undefined}
            reelOwnerId={reelOwnerId}
          />
        )}
      />

      <ActionModal
        visible={Boolean(deleteTarget)}
        tone="error"
        icon={<LineIcon name="trash" size={24} color={colors.error} />}
        title="Delete this question?"
        description={
          deleteTarget?.isMine
            ? `Your question leaves this reel${answered ? ", and the answer with it" : ""}. This can't be undone.`
            : `It leaves your reel for everyone${answered ? ", and your answer with it" : ""}. This can't be undone.`
        }
        primaryLabel="Delete"
        secondaryLabel="Keep it"
        onPrimary={confirmDelete}
        onSecondary={() => setDeleting(null)}
        showCloseButton={false}
      />
    </BottomSheet>
  );
}

function Comment({
  comment,
  canAnswer,
  onReply,
  onDelete,
  reelOwnerId,
}: {
  comment: ReelComment;
  canAnswer: boolean;
  onReply: () => void;
  onDelete?: () => void;
  reelOwnerId: string | null;
}) {
  return (
    <View style={styles.thread}>
      <Row comment={comment} isSeller={comment.author.id === reelOwnerId} />
      <View style={styles.actions}>
        {canAnswer ? (
          <Pressable onPress={onReply} accessibilityRole="button" hitSlop={6}>
            <Typography variation="caption" style={styles.action}>
              Reply
            </Typography>
          </Pressable>
        ) : null}
        {onDelete ? (
          <Pressable onPress={onDelete} accessibilityRole="button" hitSlop={6}>
            <Typography variation="caption" style={styles.action}>
              Delete
            </Typography>
          </Pressable>
        ) : null}
      </View>
      {comment.replies.map((reply) => (
        <View key={reply.id} style={styles.reply}>
          <Row comment={reply} isSeller={reply.author.id === reelOwnerId} small />
        </View>
      ))}
    </View>
  );
}

function Row({
  comment,
  isSeller,
  small,
}: {
  comment: ReelCommentReply;
  isSeller: boolean;
  small?: boolean;
}) {
  const handle = comment.author.username ? `@${comment.author.username}` : comment.author.name;
  return (
    <View style={styles.row}>
      <Image
        source={{ uri: comment.author.avatar ? getProfileImageUrl(comment.author.avatar) : undefined }}
        style={[styles.avatar, small && styles.avatarSmall]}
        contentFit="cover"
      />
      <View style={styles.rowText}>
        <View style={styles.rowTop}>
          <Typography variation="caption" style={styles.handle} numberOfLines={1}>
            {handle}
          </Typography>
          {isSeller ? (
            <View style={styles.sellerChip}>
              <Typography variation="overline" style={styles.sellerChipText}>
                SELLER
              </Typography>
            </View>
          ) : null}
          <Typography variation="caption" style={styles.when}>
            {daysAgoLabel(comment.createdAt)}
          </Typography>
        </View>
        <Typography variation="body-xs" style={styles.commentBody}>
          {comment.body}
        </Typography>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: "center" },
  title: { fontFamily: fonts.extrabold, color: colors.ink },
  count: { marginTop: 1, color: colors.inkFaint },
  // The hairline under the header belongs to the list, so it spans the sheet.
  list: { flex: 1, borderTopWidth: 1, borderTopColor: colors.line },
  listContent: { flexGrow: 1, gap: 14, paddingHorizontal: spacing.gutter, paddingVertical: 14 },
  loading: { paddingVertical: spacing.lg },
  error: { color: colors.error, fontFamily: fonts.semibold },
  starters: { flexDirection: "row", flexWrap: "wrap", gap: 7, justifyContent: "center", paddingTop: 4 },
  starter: {
    height: 30,
    paddingHorizontal: 13,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    justifyContent: "center",
  },
  starterText: { color: colors.inkSoft, fontFamily: fonts.semibold },
  thread: { gap: 5 },
  row: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.canvasSunk },
  avatarSmall: { width: 26, height: 26, borderRadius: 13 },
  rowText: { flex: 1, minWidth: 0 },
  rowTop: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  handle: { fontFamily: fonts.bold, color: colors.ink, flexShrink: 1 },
  sellerChip: {
    borderRadius: radius.pill,
    backgroundColor: colors.tanWash,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  sellerChipText: { color: colors.caramel, letterSpacing: 0.3 },
  when: { color: colors.inkFaint },
  commentBody: { color: colors.ink, lineHeight: 18, marginTop: 2 },
  actions: { flexDirection: "row", gap: 14, paddingLeft: 42 },
  action: { color: colors.inkFaint, fontFamily: fonts.bold },
  reply: { paddingLeft: 42 },
  replying: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: spacing.gutter,
    paddingVertical: 8,
    backgroundColor: colors.canvasSunk,
  },
  replyingText: { flex: 1, color: colors.inkSoft, fontFamily: fonts.semibold },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    paddingHorizontal: spacing.gutter,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  // 48pt like the app's other controls, and 15pt type so it reads as the place
  // to write. Half the height as the radius: a pill on one line, and still a
  // tidy rounded box once a long question wraps.
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 128,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    paddingHorizontal: 18,
    paddingTop: 13,
    paddingBottom: 13,
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 20,
    color: colors.ink,
  },
  // Matches the input's height so the two sit on one baseline.
  send: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  sendIdle: { backgroundColor: colors.canvasSunk },
});
