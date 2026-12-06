import { BlurModal } from "@/components/ui/BlurModal";
import { Button } from "@/components/ui/Button";
import { radius } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { useTour } from "@/contexts/TourContext";
import { Events, track } from "@/lib/analytics/events";
import { setReturnTo } from "@/lib/auth-return";
import { holdHomeOverlayWhenFree, releaseHomeOverlay } from "@/lib/home-overlay";
import { supabase } from "@/lib/supabase";
import { Image } from "expo-image";
import { useIsFocused, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";

interface Popup {
  slug: string;
  imageUrl: string;
}

/** Once per app open — coming back to Home doesn't reopen it. */
let shownThisLaunch = false;

/**
 * iOS presents one native Modal at a time. Presenting while another screen is
 * still sliding in or out (the sign-in screen after login), or pushing a
 * full-screen screen while this Modal is still fading out, leaves an invisible
 * layer that swallows every touch on Home. So the popup only opens while Home
 * is the focused screen and has settled, and taps navigate only after the
 * fade-out is over.
 */
const SETTLE_MS = 600;
const FADE_OUT_MS = 450;

/** Tests only: forget that the popup already showed this launch. */
export function resetCampaignPopupForTests() {
  shownThisLaunch = false;
}

/**
 * The running campaign's popup image (admin → Campaigns → Popup image), shown
 * when Home opens. Tapping it opens the campaign; a guest signs in first and
 * lands on the campaign after.
 */
export function CampaignPopup() {
  const router = useRouter();
  const { user } = useAuth();
  const { isActive: tourActive } = useTour();
  const isFocused = useIsFocused();
  const { width } = useWindowDimensions();
  const [popup, setPopup] = useState<Popup | null>(null);
  const [visible, setVisible] = useState(false);
  const [ratio, setRatio] = useState(4 / 5);

  // Home lost focus with the popup up (a deep link, a notification tap): hide
  // it rather than leave a Modal over the next screen. Adjusted during render,
  // so the Modal never stays up for a frame on the other screen.
  const [wasFocused, setWasFocused] = useState(isFocused);
  if (wasFocused !== isFocused) {
    setWasFocused(isFocused);
    if (!isFocused && visible) setVisible(false);
  }

  // Whether this popup holds Home (lib/home-overlay). The hold goes back as
  // soon as the popup stops showing, however that happens — and on unmount
  // (signing out), or the picks sheet would wait for it forever.
  const holdingRef = useRef(false);
  useEffect(() => {
    if (!visible && holdingRef.current) {
      holdingRef.current = false;
      releaseHomeOverlay();
    }
  }, [visible]);
  useEffect(
    () => () => {
      if (holdingRef.current) {
        holdingRef.current = false;
        releaseHomeOverlay();
      }
    },
    [],
  );

  useEffect(() => {
    if (shownThisLaunch || tourActive || !isFocused) return;
    let active = true;
    let cancelWait = () => {};
    // Let a screen that is still animating (sign-in closing after login)
    // finish before asking: the Modal must not present over a transition.
    const settle = setTimeout(() => {
      supabase.rpc("get_campaign_popup").then(({ data }) => {
        const row = (data as { slug: string; popup_image_url: string }[] | null)?.[0];
        if (!active || !row || shownThisLaunch) return;
        // Waits out the first picks ask — two Modals at once freeze Home on iOS.
        cancelWait = holdHomeOverlayWhenFree(() => {
          if (!active) {
            releaseHomeOverlay();
            return;
          }
          shownThisLaunch = true;
          holdingRef.current = true;
          setPopup({ slug: row.slug, imageUrl: row.popup_image_url });
          setVisible(true);
          track(Events.CAMPAIGN_POPUP_SHOWN);
        });
      });
    }, SETTLE_MS);
    return () => {
      active = false;
      clearTimeout(settle);
      cancelWait();
    };
  }, [tourActive, isFocused]);

  /** Fades the popup out; `then` runs once it is fully gone. */
  const close = (then?: () => void) => {
    if (!visible) return;
    setVisible(false);
    setTimeout(() => {
      setPopup(null);
      then?.();
    }, FADE_OUT_MS);
  };

  const open = () => {
    if (!popup) return;
    const path = `/campaign/${popup.slug}?src=popup`;
    track(Events.CAMPAIGN_POPUP_CLICKED);
    close(() => {
      if (user) {
        router.push(path as never);
      } else {
        setReturnTo(path);
        router.push("/(auth)/signin?reason=guest" as never);
      }
    });
  };

  const imageWidth = Math.min(width - 48, 420);

  return (
    // BlurModal draws the close button at the screen's top right.
    <BlurModal visible={visible} onDismiss={() => close()}>
      {popup ? (
        <View style={[styles.stack, { width: imageWidth }]}>
          <Pressable onPress={open} accessibilityRole="button" accessibilityLabel="Open the campaign">
            <Image
              source={{ uri: popup.imageUrl }}
              style={[styles.image, { width: imageWidth, height: imageWidth / ratio }]}
              contentFit="cover"
              onLoad={(e) => setRatio(e.source.width / e.source.height)}
            />
          </Pressable>
          {/* Amber, not the default ink: ink would vanish on the dark backdrop. */}
          <Button label="Participate now" variant="accent" size="hero" fullWidth onPress={open} />
        </View>
      ) : null}
    </BlurModal>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  image: { borderRadius: radius.gallery, maxHeight: 500 },
});
