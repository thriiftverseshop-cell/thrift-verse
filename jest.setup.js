/**
 * Global test setup.
 *
 * Only *ambient* native modules are mocked here — the ones every test would
 * otherwise have to stub just to get a module to import. Anything a test makes
 * assertions about (Supabase, the router's navigation calls) is mocked per-file
 * or via `test-utils/`, so the mock stays next to the expectation.
 */

/* eslint-disable no-undef */

// ── AsyncStorage ──────────────────────────────────────────────────────────
// Backed by an in-memory object; `rememberMe`/`signupDraft`/`auth-return`
// tests read and write it for real. Cleared between tests (see afterEach).
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

// ── expo-router ───────────────────────────────────────────────────────────
// Navigation is an assertion target, so the spies are exported for tests to
// import: `import { router } from "expo-router"` then `expect(router.replace)`.
jest.mock("expo-router", () => {
  const React = require("react");
  const router = {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    navigate: jest.fn(),
    dismissAll: jest.fn(),
    setParams: jest.fn(),
  };
  return {
    router,
    useRouter: () => router,
    useLocalSearchParams: jest.fn(() => ({})),
    useSegments: jest.fn(() => []),
    usePathname: jest.fn(() => "/"),
    useFocusEffect: jest.fn(),
    Redirect: ({ href }) => React.createElement("Redirect", { href }),
    Link: ({ children }) => React.createElement("Link", null, children),
    Stack: Object.assign(
      ({ children }) => React.createElement("Stack", null, children),
      { Screen: () => null },
    ),
    SplashScreen: { preventAutoHideAsync: jest.fn(), hideAsync: jest.fn() },
  };
});

// ── Reanimated ────────────────────────────────────────────────────────────
jest.mock("react-native-reanimated", () =>
  require("react-native-reanimated/mock"),
);

// ── Expo native modules with no JS fallback in the test env ──────────────
jest.mock("expo-web-browser", () => ({
  maybeCompleteAuthSession: jest.fn(),
  warmUpAsync: jest.fn(() => Promise.resolve()),
  coolDownAsync: jest.fn(() => Promise.resolve()),
  openAuthSessionAsync: jest.fn(() => Promise.resolve({ type: "cancel" })),
}));

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium", Heavy: "heavy" },
  NotificationFeedbackType: {
    Success: "success",
    Warning: "warning",
    Error: "error",
  },
}));

// Supabase reads these at import time; without them `createClient` throws.
process.env.EXPO_PUBLIC_SUPABASE_URL = "http://localhost:54321";
process.env.EXPO_PUBLIC_SUPABASE_KEY = "test-anon-key";

// A test that asserts on an error path shouldn't spew the app's own
// `console.error` into the run. Opt back in with `jest.spyOn` where needed.
const realError = console.error;
beforeAll(() => {
  console.error = (...args) => {
    // Keep React's "act(...)" and key warnings visible — they're real bugs.
    if (typeof args[0] === "string" && args[0].includes("not wrapped in act")) {
      realError(...args);
    }
  };
});
afterAll(() => {
  console.error = realError;
});

afterEach(() => {
  require("@react-native-async-storage/async-storage").clear();
});
