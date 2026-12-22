import { colors } from "@/constants/tokens";
import { markLaunchReady, markSplashGone, useLaunchReady } from "@/lib/launch";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useVideoPlayer, VideoView } from "expo-video";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Image, StyleSheet } from "react-native";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

/**
 * The launch splash: "a little universe of finds".
 *
 * It PLAYS A VIDEO — assets/splash/splash.mp4 — rather than animating views:
 * the phone's video decoder plays it perfectly smoothly however busy start-up
 * is, and it is pixel-for-pixel the approved design. The video is rendered
 * from docs/splash/splash-prototype.html (docs/splash/README.md has the
 * commands): the logo fades in on the espresso ground, six thrifted finds in
 * glass badges orbit it on a thin ring, then the name and tagline. It has no
 * ending of its own — it keeps orbiting for 10.5s — because the FADE-OUT is
 * done here, live, the moment the app knows where to go (lib/launch).
 *
 * The native splash is the same bare espresso (colors.launch), so the
 * handoff is invisible: it is hidden as soon as this overlay is laid out,
 * and the video fades in over it a quarter second after its first frame,
 * hiding any colour shift between the decoder and the native ground.
 *
 * Never wait for the first frame before hiding the native splash. On Android
 * the native splash blocks every draw of the app's window, and a TextureView
 * only gets its surface when it is drawn — so the video can never render its
 * first frame while the splash is up, and the app stayed on the espresso
 * screen for good.
 *
 * If the video can't play (or Reduce Motion is on) a still logo fades in and
 * out instead, so launch never waits on the video.
 */

const VIDEO = require("@/assets/splash/splash.mp4");
const LOGO = 184;
const MIN_SHOW_MS = 1900; // let the name and tagline land before leaving
const FADE_IN_MS = 250;
const FADE_OUT_MS = 600;
const FIRST_FRAME_WAIT_MS = 2500; // not playing by then → still logo
const SAFETY_MS = 10000; // leave even if nothing ever reports ready

/**
 * Mounted once, above the whole navigator, in app/_layout.tsx. It hides the
 * native splash itself and unmounts when its fade-out has played.
 */
export function AnimatedSplash() {
  const reduced = useReducedMotion();
  const ready = useLaunchReady();
  const [done, setDone] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  // A launch that never reports ready (a route that skips app/index) must not
  // leave the splash up forever. Shorter than the video, so it never runs out.
  useEffect(() => {
    const id = setTimeout(markLaunchReady, SAFETY_MS);
    return () => clearTimeout(id);
  }, []);

  const finish = useCallback(() => {
    setDone(true);
    markSplashGone();
  }, []);
  const fail = useCallback(() => setVideoFailed(true), []);

  if (done) return null;
  return reduced || videoFailed ? (
    <StillSplash ready={ready} onDone={finish} />
  ) : (
    <VideoSplash ready={ready} onDone={finish} onFail={fail} />
  );
}

/** Hide the native splash, once. */
function useHideNativeSplash() {
  const hidden = useRef(false);
  return useCallback(() => {
    if (hidden.current) return;
    hidden.current = true;
    SplashScreen.hideAsync().catch(() => {});
  }, []);
}

/** Fade the whole splash out (easing very slightly towards you), then unmount. */
function useFadeOut(leave: boolean, onDone: () => void) {
  const shown = useSharedValue(1);
  useEffect(() => {
    if (!leave) return;
    shown.value = withTiming(0, { duration: FADE_OUT_MS }, (fin) => {
      if (fin) runOnJS(onDone)();
    });
  }, [leave, shown, onDone]);
  return useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ scale: 1 + 0.03 * (1 - shown.value) }],
  }));
}

function VideoSplash({
  ready,
  onDone,
  onFail,
}: {
  ready: boolean;
  onDone: () => void;
  onFail: () => void;
}) {
  const player = useVideoPlayer(VIDEO, (p) => {
    p.muted = true;
    p.loop = false;
    // Never pause the music someone is already listening to.
    p.audioMixingMode = "mixWithOthers";
  });
  const hideNative = useHideNativeSplash();
  const [shown, setShown] = useState(false); // first frame on screen
  const [playing, setPlaying] = useState(false); // and actually moving
  const [minShown, setMinShown] = useState(false);
  // Not 0: Android may skip drawing a fully transparent view, and then the
  // TextureView never gets a surface to render its first frame into.
  const videoIn = useSharedValue(0.01);

  // Start once the view is attached — a play() issued while the player is
  // still being set up can be dropped, leaving a frozen first frame.
  useEffect(() => {
    player.play();
  }, [player]);

  const onFirstFrame = useCallback(() => {
    setShown(true);
    player.play();
  }, [player]);

  useEffect(() => {
    if (shown) videoIn.value = withTiming(1, { duration: FADE_IN_MS });
  }, [shown, videoIn]);

  // The minimum time on screen counts from when the video is really playing
  // and visible.
  const live = playing && shown;
  useEffect(() => {
    if (!live) return;
    const id = setTimeout(() => setMinShown(true), MIN_SHOW_MS);
    return () => clearTimeout(id);
  }, [live]);

  // The video can't play, or is too slow to start, or plays with nothing on
  // screen: hand over to the still logo rather than hold launch on it — or
  // leave a blank or frozen frame up.
  useEffect(() => {
    if (live) return;
    const id = setTimeout(onFail, FIRST_FRAME_WAIT_MS);
    const status = player.addListener("statusChange", ({ status: s }) => {
      if (s === "error") onFail();
    });
    const play = player.addListener("playingChange", ({ isPlaying }) => {
      if (isPlaying) setPlaying(true);
    });
    return () => {
      clearTimeout(id);
      status.remove();
      play.remove();
    };
  }, [live, player, onFail]);

  const root = useFadeOut(ready && minShown, onDone);
  const video = useAnimatedStyle(() => ({ opacity: videoIn.value }));

  return (
    <Animated.View
      style={[styles.root, root]}
      // Same espresso as the native splash, so hiding it now is invisible —
      // and it must go now, or Android never lets the video draw (see top).
      onLayout={hideNative}
      accessible
      accessibilityLabel="Thriftverse is loading"
    >
      <StatusBar style="light" />
      <Animated.View style={[StyleSheet.absoluteFill, video]}>
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          nativeControls={false}
          allowsPictureInPicture={false}
          // textureView, so Android can fade the video like any other view.
          surfaceType="textureView"
          onFirstFrameRender={onFirstFrame}
        />
      </Animated.View>
    </Animated.View>
  );
}

/** Reduce Motion, or no video: the logo fades in, holds, and fades out. */
function StillSplash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const hideNative = useHideNativeSplash();
  const [up, setUp] = useState(false);
  const logoIn = useSharedValue(0);

  useEffect(() => {
    if (up) logoIn.value = withTiming(1, { duration: 300 });
  }, [up, logoIn]);

  const root = useFadeOut(ready && up, onDone);
  const logo = useAnimatedStyle(() => ({ opacity: logoIn.value }));

  return (
    <Animated.View
      style={[styles.root, styles.center, root]}
      onLayout={() => {
        hideNative();
        setUp(true);
      }}
      accessible
      accessibilityLabel="Thriftverse is loading"
    >
      <StatusBar style="light" />
      <Animated.View style={logo}>
        <Image
          source={require("@/assets/logo/splash-screen.png")}
          style={styles.logo}
          fadeDuration={0}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    zIndex: 1000,
    elevation: 1000,
    backgroundColor: colors.launch,
    overflow: "hidden",
  },
  center: { alignItems: "center", justifyContent: "center" },
  logo: { width: LOGO, height: LOGO },
});
