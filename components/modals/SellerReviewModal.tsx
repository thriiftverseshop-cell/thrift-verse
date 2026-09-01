import { StarIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/TextareaInput";
import Typography from "@/components/ui/Typography";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alpha, colors } from "@/constants/tokens";

/** Quick, tappable qualities the buyer can attach to their rating. */
const REVIEW_TAGS = [
  "Item as described",
  "Fast shipping",
  "Great communication",
  "Well packaged",
  "Would buy again",
];

const RATING_LABELS = ["", "Poor", "Fair", "Good", "Great", "Excellent"];

export interface SellerReviewSubmission {
  rating: number;
  comment: string | null;
  tags: string[];
}

/** A single product line in the order being reviewed. */
export interface ReviewOrderItem {
  title: string;
  image: string | null;
  quantity?: number;
}

interface SellerReviewModalProps {
  visible: boolean;
  submitting: boolean;
  /** Store / seller display name, e.g. "Vintage Thrift". */
  sellerName?: string | null;
  /** ThriftCoins earned on submit (admin-configured review reward). */
  rewardCoins: number;
  /** Human order code (e.g. "#A1B2C3") shown for context. */
  orderCode?: string | null;
  /**
   * The products in this order. One review covers the whole order (one seller),
   * so with 3–4 items we show a thumbnail strip + count rather than asking
   * repeatedly. Empty/omitted → no order card.
   */
  items?: ReviewOrderItem[];
  onSubmit: (review: SellerReviewSubmission) => void;
  onClose: () => void;
}

/**
 * Post-delivery "Rate your seller" sheet. Shown to the buyer once an order is
 * completed. Collects a 1–5 star rating (required), optional quick tags, and an
 * optional written comment. Submitting earns the buyer the admin-configured
 * ThriftCoin review reward — exactly once per order (enforced server-side). The
 * buyer can dismiss without reviewing (no points).
 */
export function SellerReviewModal({
  visible,
  submitting,
  sellerName,
  rewardCoins,
  orderCode,
  items = [],
  onSubmit,
  onClose,
}: SellerReviewModalProps) {
  const insets = useSafeAreaInsets();
  const [rating, setRating] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");

  const toggleTag = (tag: string) => {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const handleSubmit = () => {
    if (submitting || rating < 1) return;
    onSubmit({
      rating,
      comment: comment.trim() || null,
      tags,
    });
  };

  const handleClose = () => {
    if (submitting) return;
    onClose();
  };

  // One order can hold several products (all from one seller) — summarise them
  // so the buyer knows which order they're rating.
  const totalUnits = items.reduce((sum, it) => sum + (it.quantity ?? 1), 0);
  const itemCountLabel =
    items.length === 1
      ? items[0].title
      : `${totalUnits} item${totalUnits === 1 ? "" : "s"}`;
  const thumbs = items.filter((it) => !!it.image).slice(0, 4);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <View
          className="flex-1 justify-end"
          style={{ backgroundColor: alpha(colors.ink, 0.45) }}
        >
          <View
            className="bg-canvas rounded-t-[28px] px-5 pt-5"
            style={{ paddingBottom: insets.bottom + 20 }}
          >
            <View
              className="w-10 h-1 rounded-full self-center mb-5"
              style={{ backgroundColor: alpha(colors.ink, 0.2) }}
            />

            <Typography variation="h4" className="text-brand-espresso mb-1">
              How was your experience?
            </Typography>
            <Typography
              variation="body-sm"
              className="text-brand-espresso/50 mb-5"
            >
              {sellerName
                ? `Rate your order from ${sellerName}.`
                : "Rate your seller."}{" "}
              Earn {rewardCoins} points for your review.
            </Typography>

            {/* Order context — which order is being rated (may hold several
                products, all from this one seller). */}
            {items.length > 0 ? (
              <View
                className="flex-row items-center rounded-2xl p-3 mb-5"
                style={{
                  backgroundColor: colors.white,
                  borderWidth: 1,
                  borderColor: alpha(colors.ink, 0.1),
                }}
              >
                <View className="flex-row">
                  {thumbs.map((it, i) => (
                    <Image
                      key={`${it.title}-${i}`}
                      source={{ uri: it.image as string }}
                      className="w-11 h-11 rounded-lg"
                      style={{
                        marginLeft: i === 0 ? 0 : -10,
                        borderWidth: 2,
                        borderColor: colors.white,
                        backgroundColor: colors.line,
                      }}
                    />
                  ))}
                </View>
                <View className="flex-1 ml-3">
                  <Typography
                    variation="body-sm"
                    className="text-brand-espresso font-sans-bold"
                    numberOfLines={1}
                  >
                    {itemCountLabel}
                  </Typography>
                  {orderCode ? (
                    <Typography
                      variation="caption"
                      className="text-brand-espresso/45"
                    >
                      Order {orderCode}
                    </Typography>
                  ) : null}
                </View>
              </View>
            ) : null}

            {/* Star rating */}
            <View className="items-center mb-2">
              <View className="flex-row gap-2">
                {[1, 2, 3, 4, 5].map((value) => {
                  const active = value <= rating;
                  return (
                    <TouchableOpacity
                      key={value}
                      activeOpacity={0.7}
                      onPress={() => setRating(value)}
                      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                    >
                      <StarIcon
                        width={40}
                        height={40}
                        color={active ? colors.gold : alpha(colors.ink, 0.18)}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Typography
                variation="body-sm"
                className="text-brand-espresso/70 mt-2"
                style={{ minHeight: 20 }}
              >
                {rating > 0 ? RATING_LABELS[rating] : "Tap to rate"}
              </Typography>
            </View>

            {/* Quick tags */}
            <View className="flex-row flex-wrap gap-2 mb-4 mt-3">
              {REVIEW_TAGS.map((label) => {
                const selected = tags.includes(label);
                return (
                  <TouchableOpacity
                    key={label}
                    activeOpacity={0.75}
                    onPress={() => toggleTag(label)}
                    className="rounded-full px-4 py-2"
                    style={{
                      backgroundColor: selected ? colors.ink : colors.white,
                      borderWidth: 1,
                      borderColor: selected ? colors.ink : alpha(colors.ink, 0.15),
                    }}
                  >
                    <Typography
                      variation="body-sm"
                      style={{ color: selected ? colors.white : colors.ink }}
                    >
                      {label}
                    </Typography>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Optional comment */}
            <View className="mb-5">
              <Textarea
                label="Add a comment (optional)"
                placeholder="Tell others about your experience with this seller"
                value={comment}
                onChangeText={setComment}
                maxLength={1000}
                numberOfLines={4}
              />
            </View>

            <View className="flex-row gap-3">
              <View className="flex-1">
                <Button
                  label="Not now"
                  variant="secondary"
                  onPress={handleClose}
                  disabled={submitting}
                  noShadow
                />
              </View>
              <View style={{ flex: 1.5 }}>
                <TouchableOpacity
                  onPress={handleSubmit}
                  activeOpacity={0.8}
                  disabled={submitting || rating < 1}
                  className="rounded-full items-center justify-center h-16"
                  style={{
                    backgroundColor: colors.ink,
                    opacity: submitting || rating < 1 ? 0.5 : 1,
                  }}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <Typography
                      variation="label"
                      style={{ fontSize: 14, color: colors.white }}
                    >
                      Submit &amp; earn {rewardCoins} points
                    </Typography>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
