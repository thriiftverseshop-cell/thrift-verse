module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ["babel-preset-expo", { jsxImportSource: "nativewind" }]
    ],
    // NOTE: react-native-worklets/plugin is added automatically by
    // babel-preset-expo whenever react-native-worklets is installed (SDK 57).
    // Listing it here as well double-applies the transform.
  };
};
