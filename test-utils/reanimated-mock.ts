/**
 * A stand-in for react-native-reanimated where its own mock can't load (it
 * needs the native worklets module). Every export is a do-nothing that can be
 * called or chained (`FadeIn.duration(200)`, `useSharedValue(0).value`), and
 * Animated.View / Text / ScrollView are the plain React Native ones. Only for
 * screens whose behaviour under test doesn't depend on an animation.
 *
 *   jest.mock("react-native-reanimated", () => require("@/test-utils/reanimated-mock").reanimatedMock());
 */
export function reanimatedMock() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded inside a jest.mock factory
  const RN = require("react-native");
  const components: Record<string, unknown> = { View: RN.View, Text: RN.Text, ScrollView: RN.ScrollView, Image: RN.Image };
  const anything: object = new Proxy(function () {}, {
    get: (_target, key) => {
      if (key === "__esModule") return true;
      if (typeof key === "string" && key in components) return components[key];
      if (key === "createAnimatedComponent") return (component: unknown) => component;
      return anything;
    },
    apply: () => anything,
  });
  return anything;
}
