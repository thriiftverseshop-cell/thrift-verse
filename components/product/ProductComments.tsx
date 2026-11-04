import { ChatIcon, UserIcon, XIcon } from "@/components/icons";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { INPUT_COLORS } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useAuthGate } from "@/hooks/useAuthGate";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import { ProductCommentWithAuthor } from "@/lib/types/database";
import { useAppSelector } from "@/store/hooks";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  Pressable,
  TextInput,
  type TextInputInstance,
  View,
} from "react-native";
import { useProductComments } from "@/app/product/hooks/useProductComments";
import { colors } from "@/constants/tokens";

interface Props {
  productId: string;
  /** The listing owner's user id (products.store_id) — controls reply/delete rights. */
  sellerId: string;
  /** Bump to force a reload (e.g. from the product screen's pull-to-refresh). */
  refreshTrigger?: number;
}

type Author = ProductCommentWithAuthor["author"];

/** Instagram-style compact relative time: now, 5m, 2h, 3d, 2w, 1y. */
function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  const w = Math.floor(d / 7);
  if (w < 52) return `${w}w`;
  return `${Math.floor(d / 365)}y`;
}

function Avatar({ author, size = 34 }: { author: Author; size?: number }) {
  if (author?.profile_image) {
    return (
      <Image
        source={{ uri: getProfileImageUrl(author.profile_image) }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  }
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className="bg-brand-beige items-center justify-center"
    >
      <UserIcon width={size * 0.5} height={size * 0.5} color={colors.ink} />
    </View>
  );
}

/**
 * Instagram-style comment row: bold author name flowing inline with the
 * comment body, then a quiet meta row (time · Seller · Reply · Delete).
 */
function CommentRow({
  comment,
  isSellerComment,
  size = 34,
  onReply,
  onDelete,
}: {
  comment: ProductCommentWithAuthor;
  isSellerComment: boolean;
  size?: number;
  onReply?: () => void;
  onDelete?: () => void;
}) {
  return (
    <View className="flex-row gap-3">
      <Avatar author={comment.author} size={size} />
      <View className="flex-1">
        {/* Inline "name body" — the IG signature (nested Text wraps naturally). */}
        <Typography variation="body-sm" className="text-brand-espresso">
          <Typography variation="body-sm" className="text-brand-espresso font-sans-semibold">
            {comment.author?.name ?? "User"}
          </Typography>
          {"  "}
          {comment.body}
        </Typography>

        {/* Quiet meta row — muted, no icons, IG-style. */}
        <View className="flex-row items-center gap-4 mt-1">
          <Typography variation="caption" className="text-ui-secondary">
            {timeAgo(comment.created_at)}
          </Typography>
          {isSellerComment && (
            <Typography variation="caption" className="text-brand-tan font-sans-semibold">
              Seller
            </Typography>
          )}
          {onReply && (
            <Pressable hitSlop={8} onPress={onReply}>
              <Typography
                variation="caption"
                className="text-ui-secondary font-sans-semibold"
              >
                Reply
              </Typography>
            </Pressable>
          )}
          {onDelete && (
            <Pressable hitSlop={8} onPress={onDelete}>
              <Typography variation="caption" className="text-ui-secondary">
                Delete
              </Typography>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

/**
 * Buyer-facing comment section, Instagram-style in the Thriftverse theme:
 * compact avatar rows with the name inline in the comment text, quiet meta
 * actions, indented seller replies, and a single pill composer docked at the
 * bottom of the card ("Replying to …" bar when the seller replies).
 * Any signed-in user can comment (guests are prompted to sign in), the seller
 * can reply one level deep, and authors / the seller can delete.
 */
export function ProductComments({ productId, sellerId, refreshTrigger }: Props) {
  const { user } = useAuth();
  const myProfile = useAppSelector((state) => state.profile.profile);
  const toast = useToast();
  const requireAuth = useAuthGate();
  const {
    comments,
    count,
    loading,
    loadingMore,
    posting,
    hasMore,
    loadMore,
    post,
    remove,
  } = useProductComments(productId, refreshTrigger);

  const [text, setText] = useState("");
  const [replyingTo, setReplyingTo] = useState<ProductCommentWithAuthor | null>(
    null,
  );
  const inputRef = useRef<TextInputInstance>(null);

  const isSeller = !!user && user.id === sellerId;
  const returnTo = `/product/${productId}`;

  const startReply = (comment: ProductCommentWithAuthor) => {
    setReplyingTo(comment);
    inputRef.current?.focus();
  };

  const submit = () => {
    const body = text.trim();
    if (!body) return;
    const parentId = replyingTo?.id ?? null;
    requireAuth(async () => {
      setText("");
      setReplyingTo(null);
      Keyboard.dismiss();
      const res = await post(body, parentId);
      if (!res.success) toast.error(res.error ?? "Couldn't post comment");
    }, returnTo);
  };

  const confirmDelete = (commentId: string, parentId: string | null) => {
    Alert.alert("Delete comment", "This comment will be removed.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          const ok = await remove(commentId, parentId);
          if (!ok) toast.error("Couldn't delete comment");
        },
      },
    ]);
  };

  const canDelete = (authorId: string) =>
    !!user && (user.id === authorId || isSeller);

  return (
    <Card variant="outlined">
      <Typography variation="h5" className="text-brand-espresso mb-4">
        Comments{count > 0 ? ` (${count})` : ""}
      </Typography>

      {/* List */}
      {loading ? (
        <View className="py-8 items-center">
          <ActivityIndicator color={colors.goldDeep} />
        </View>
      ) : comments.length === 0 ? (
        <View className="items-center py-8 gap-2">
          <ChatIcon width={28} height={28} color={colors.inkFaint} />
          <Typography
            variation="body-sm"
            className="text-brand-espresso font-sans-semibold"
          >
            No comments yet
          </Typography>
          <Typography variation="caption" className="text-ui-secondary">
            Start the conversation.
          </Typography>
        </View>
      ) : (
        <View className="gap-5">
          {comments.map((comment) => (
            <View key={comment.id} className="gap-3">
              <CommentRow
                comment={comment}
                isSellerComment={comment.user_id === sellerId}
                onReply={isSeller ? () => startReply(comment) : undefined}
                onDelete={
                  canDelete(comment.user_id)
                    ? () => confirmDelete(comment.id, null)
                    : undefined
                }
              />

              {/* Seller replies — indented under the parent, smaller avatars. */}
              {!!comment.replies?.length && (
                <View className="ml-12 gap-3">
                  {comment.replies.map((reply) => (
                    <CommentRow
                      key={reply.id}
                      comment={reply}
                      isSellerComment={reply.user_id === sellerId}
                      size={26}
                      onDelete={
                        canDelete(reply.user_id)
                          ? () => confirmDelete(reply.id, comment.id)
                          : undefined
                      }
                    />
                  ))}
                </View>
              )}
            </View>
          ))}

          {hasMore && (
            <Pressable onPress={loadMore} className="items-center py-1">
              {loadingMore ? (
                <ActivityIndicator size="small" color={colors.goldDeep} />
              ) : (
                <Typography variation="caption" className="text-ui-secondary">
                  View more comments
                </Typography>
              )}
            </Pressable>
          )}
        </View>
      )}

      {/* Replying-to bar */}
      {replyingTo && (
        <View className="flex-row items-center justify-between mt-4 px-1">
          <Typography variation="caption" className="text-ui-secondary flex-1">
            Replying to {replyingTo.author?.name ?? "comment"}
          </Typography>
          <Pressable
            hitSlop={10}
            onPress={() => setReplyingTo(null)}
            accessibilityRole="button"
            accessibilityLabel="Cancel reply"
          >
            <XIcon width={12} height={12} color={colors.inkFaint} />
          </Pressable>
        </View>
      )}

      {/* Composer — docked at the bottom of the card, IG pill style. */}
      <View
        className={`flex-row items-center gap-3 ${replyingTo ? "mt-2" : "mt-4"} pt-4 border-t border-ui-border-light`}
      >
        <Avatar
          author={
            myProfile
              ? {
                  id: myProfile.id,
                  name: myProfile.name,
                  store_username: myProfile.store_username,
                  profile_image: myProfile.profile_image,
                }
              : null
          }
          size={32}
        />
        <View className="flex-1 flex-row items-center border border-ui-border-light rounded-full pl-4 pr-2 py-1 bg-white">
          <TextInput
            ref={inputRef}
            value={text}
            onChangeText={setText}
            placeholder={replyingTo ? "Write a reply…" : "Add a comment…"}
            placeholderTextColor={INPUT_COLORS.placeholder}
            multiline
            maxLength={500}
            className="flex-1 font-sans-regular"
            style={{
              color: INPUT_COLORS.text,
              fontSize: 14,
              lineHeight: 19,
              maxHeight: 76,
              paddingVertical: 6,
            }}
          />
          {posting ? (
            <View className="px-2">
              <ActivityIndicator size="small" color={colors.goldDeep} />
            </View>
          ) : (
            <Pressable
              hitSlop={8}
              onPress={submit}
              disabled={!text.trim()}
              className="px-2"
            >
              <Typography
                variation="body-sm"
                className={
                  text.trim()
                    ? "text-brand-tan font-sans-bold"
                    : "text-ui-secondary font-sans-bold opacity-40"
                }
              >
                Post
              </Typography>
            </Pressable>
          )}
        </View>
      </View>
    </Card>
  );
}
