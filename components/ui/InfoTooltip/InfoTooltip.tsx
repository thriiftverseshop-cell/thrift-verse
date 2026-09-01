import IIcon from "@/components/icons/IIcon";
import { ChevronRightIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import * as WebBrowser from "expo-web-browser";
import React, { useRef, useState } from "react";
import {
  Modal,
  Pressable,
  useWindowDimensions,
  View,
} from "react-native";
import { alpha, colors } from "@/constants/tokens";

interface InfoTooltipProps {
  /** Body copy shown inside the tooltip bubble. */
  description: string;
  /** Optional bold title shown above the description. */
  title?: string;
  /** When set, renders a "Learn more" link that opens this URL in the browser. */
  learnMoreUrl?: string;
  /** Custom label for the learn-more link (defaults to "Learn more"). */
  learnMoreLabel?: string;
  /** Diameter of the round info chip. */
  size?: number;
  /** Glyph tint — defaults to a muted espresso. */
  iconColor?: string;
  /** Background of the round chip behind the glyph. */
  chipBg?: string;
  /** Accessibility label for the trigger. */
  accessibilityLabel?: string;
}

const BUBBLE_MAX_WIDTH = 260;
const GAP = 8; // space between icon and bubble
const EDGE = 16; // min margin from screen edges

/**
 * Tap-to-reveal info tooltip matching the Thriftverse palette. Renders a small
 * "i" icon that, when tapped, measures its own screen position and pops an
 * espresso bubble (with optional title + "Learn more" link) anchored to it.
 * The bubble flips above the icon when there isn't room below.
 */
export const InfoTooltip: React.FC<InfoTooltipProps> = ({
  description,
  title,
  learnMoreUrl,
  learnMoreLabel = "Learn more",
  size = 18,
  iconColor = alpha(colors.ink, 0.6),
  chipBg = alpha(colors.ink, 0.08),
  accessibilityLabel = "More information",
}) => {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const triggerRef = useRef<View>(null);
  const [visible, setVisible] = useState(false);
  const [anchor, setAnchor] = useState({ x: 0, y: 0, w: 0, h: 0 });

  const open = () => {
    triggerRef.current?.measureInWindow((x, y, w, h) => {
      setAnchor({ x, y, w, h });
      setVisible(true);
    });
  };

  const handleLearnMore = async () => {
    setVisible(false);
    if (learnMoreUrl) {
      await WebBrowser.openBrowserAsync(learnMoreUrl);
    }
  };

  // ── Bubble placement ──
  const bubbleWidth = Math.min(BUBBLE_MAX_WIDTH, screenWidth - EDGE * 2);
  const iconCenterX = anchor.x + anchor.w / 2;
  const left = Math.min(
    Math.max(iconCenterX - bubbleWidth / 2, EDGE),
    screenWidth - bubbleWidth - EDGE,
  );

  // Flip above the icon when it sits in the lower portion of the screen.
  const placeAbove = anchor.y > screenHeight * 0.58;
  const positionStyle = placeAbove
    ? { bottom: screenHeight - anchor.y + GAP }
    : { top: anchor.y + anchor.h + GAP };

  // Caret centered on the icon, clamped within the bubble.
  const caretLeft = Math.min(
    Math.max(iconCenterX - left - 6, 12),
    bubbleWidth - 24,
  );

  return (
    <>
      <Pressable
        ref={triggerRef}
        onPress={open}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: chipBg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <IIcon
          width={Math.round(size * 0.68)}
          height={Math.round(size * 0.68)}
          color={iconColor}
        />
      </Pressable>

      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => setVisible(false)}
        statusBarTranslucent
      >
        <Pressable
          style={{ flex: 1 }}
          onPress={() => setVisible(false)}
          accessibilityLabel="Dismiss tooltip"
        >
          <View
            style={{
              position: "absolute",
              left,
              width: bubbleWidth,
              ...positionStyle,
            }}
          >
            {/* Caret (top, when bubble is below the icon) */}
            {!placeAbove && (
              <View
                style={{
                  position: "absolute",
                  top: -6,
                  left: caretLeft,
                  width: 12,
                  height: 12,
                  backgroundColor: colors.ink,
                  transform: [{ rotate: "45deg" }],
                  borderRadius: 2,
                }}
              />
            )}

            <View
              style={{
                backgroundColor: colors.ink,
                borderRadius: 14,
                paddingHorizontal: 14,
                paddingVertical: 12,
                shadowColor: colors.ink,
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.2,
                shadowRadius: 16,
                elevation: 8,
              }}
            >
              {title && (
                <Typography
                  variation="label"
                  style={{
                    color: colors.amber,
                    fontSize: 13,
                    marginBottom: 4,
                  }}
                >
                  {title}
                </Typography>
              )}
              <Typography
                variation="body-sm"
                style={{ color: colors.canvas, fontSize: 13, lineHeight: 19 }}
              >
                {description}
              </Typography>

              {learnMoreUrl && (
                <Pressable
                  onPress={handleLearnMore}
                  hitSlop={6}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 2,
                    marginTop: 10,
                    alignSelf: "flex-start",
                  }}
                >
                  <Typography
                    variation="label"
                    style={{ color: colors.amber, fontSize: 13 }}
                  >
                    {learnMoreLabel}
                  </Typography>
                  <ChevronRightIcon width={14} height={14} color={colors.amber} />
                </Pressable>
              )}
            </View>

            {/* Caret (bottom, when bubble is above the icon) */}
            {placeAbove && (
              <View
                style={{
                  position: "absolute",
                  bottom: -6,
                  left: caretLeft,
                  width: 12,
                  height: 12,
                  backgroundColor: colors.ink,
                  transform: [{ rotate: "45deg" }],
                  borderRadius: 2,
                }}
              />
            )}
          </View>
        </Pressable>
      </Modal>
    </>
  );
};

export default InfoTooltip;
