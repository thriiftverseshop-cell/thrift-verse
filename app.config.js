/**
 * Expo reads app.json first, then hands the result to this function. Everything
 * structural stays in app.json — this file exists so the NATIVE chrome colors
 * (splash, notification tint, image-cropper UI) come from the same place as the
 * rest of the app: constants/tokens.js.
 *
 * Without this, app.json is a JSON file that cannot import anything, so its
 * colors silently drift away from the design system — which is exactly what had
 * happened: it was still carrying v1 espresso and tan.
 */
const { colors } = require("./constants/tokens");

/** Walk the plugin list and patch one plugin's options. */
function withPluginOptions(plugins, name, patch) {
  return plugins.map((entry) => {
    if (!Array.isArray(entry) || entry[0] !== name) return entry;
    return [entry[0], patch(entry[1] ?? {})];
  });
}

module.exports = ({ config }) => {
  const plugins = config.plugins ?? [];

  let next = plugins;

  // Splash ground. The native splash is just colors.launch (its image,
  // splash-ground.png, is fully transparent); AnimatedSplash
  // (components/app-launch) opens on the same color and fades the logo in.
  next = withPluginOptions(next, "expo-splash-screen", (o) => ({
    ...o,
    backgroundColor: colors.launch,
  }));

  // Notification small-icon tint.
  next = withPluginOptions(next, "expo-notifications", (o) => ({
    ...o,
    color: colors.amber,
  }));

  // Image cropper chrome.
  next = withPluginOptions(next, "expo-image-picker", (o) => ({
    ...o,
    colors: {
      cropToolbarColor: colors.ink,
      cropToolbarIconColor: colors.white,
      cropToolbarActionTextColor: colors.amber,
      cropBackButtonIconColor: colors.white,
      cropBackgroundColor: colors.canvas,
    },
    dark: {
      colors: {
        cropToolbarColor: colors.ink,
        cropToolbarIconColor: colors.white,
        cropToolbarActionTextColor: colors.amber,
        cropBackButtonIconColor: colors.white,
        cropBackgroundColor: colors.inkDeep,
      },
    },
  }));

  return {
    ...config,
    plugins: next,
    android: {
      ...config.android,
      adaptiveIcon: {
        ...config.android?.adaptiveIcon,
        backgroundColor: colors.white,
      },
    },
  };
};
