/**
 * A hand-rolled Supabase double.
 *
 * The real client is a chainable builder that is also a thenable — you can
 * `await supabase.from("profiles").update(x).eq("id", y)` OR tack on `.single()`.
 * A plain `jest.fn()` can't express that, and mocking the whole `@supabase/*`
 * package pulls in a network stack we don't want in unit tests. So: a builder
 * that returns itself for every filter, and resolves to a result you set.
 *
 * Usage — the factory must be required *inside* `jest.mock`, since the call is
 * hoisted above the imports:
 *
 *   jest.mock("@/lib/supabase", () => {
 *     const { makeSupabase } = require("@/test-utils/supabase-mock");
 *     return { supabase: makeSupabase() };
 *   });
 *   import { supabase } from "@/lib/supabase";
 *   const sb = supabase as unknown as SupabaseMock;
 *
 *   sb.__setResult({ data: profileRow, error: null });
 *   sb.__lastBuilder("profiles").update  // → jest.fn, assert the payload
 */

export interface QueryResult<T = any> {
  data?: T | null;
  error?: { message: string; code?: string } | null;
}

/** Every filter/modifier that returns the builder for further chaining. */
const CHAINABLE = [
  "select",
  "insert",
  "update",
  "upsert",
  "delete",
  "eq",
  "neq",
  "gt",
  "gte",
  "lt",
  "lte",
  "like",
  "ilike",
  "is",
  "in",
  "contains",
  "not",
  "or",
  "match",
  "filter",
  "order",
  "limit",
  "range",
  "returns",
] as const;

export type QueryBuilderMock = {
  [K in (typeof CHAINABLE)[number]]: jest.Mock;
} & {
  single: jest.Mock;
  maybeSingle: jest.Mock;
  then: (onOk: any, onErr?: any) => Promise<any>;
};

function makeQueryBuilder(getResult: () => QueryResult): QueryBuilderMock {
  const builder = {} as any;

  for (const method of CHAINABLE) {
    builder[method] = jest.fn(() => builder);
  }

  builder.single = jest.fn(() => Promise.resolve(getResult()));
  builder.maybeSingle = jest.fn(() => Promise.resolve(getResult()));

  // The thenable half: `await`ing the builder itself resolves the query, which
  // is how every write in the app is written (`.update(...).eq(...)`).
  builder.then = (onOk: any, onErr?: any) =>
    Promise.resolve(getResult()).then(onOk, onErr);

  return builder as QueryBuilderMock;
}

export interface SupabaseMock {
  from: jest.Mock;
  rpc: jest.Mock;
  auth: {
    signUp: jest.Mock;
    signInWithPassword: jest.Mock;
    signInWithOAuth: jest.Mock;
    signInWithIdToken: jest.Mock;
    verifyOtp: jest.Mock;
    resend: jest.Mock;
    signOut: jest.Mock;
    getUser: jest.Mock;
    getSession: jest.Mock;
    setSession: jest.Mock;
    updateUser: jest.Mock;
    resetPasswordForEmail: jest.Mock;
    onAuthStateChange: jest.Mock;
  };
  storage: { from: jest.Mock };

  /** Result every subsequent query resolves to (until changed). */
  __setResult(result: QueryResult): void;
  /** Per-table override, applied when `from(table)` matches. */
  __setTableResult(table: string, result: QueryResult): void;
  /** The builder handed back by the most recent `from(table)` call. */
  __lastBuilder(table: string): QueryBuilderMock | undefined;
  /** Tables touched, in call order — cheap way to assert a query ran at all. */
  __tables: string[];
  __reset(): void;
}

/**
 * Default behaviour for every auth method, kept in one table so `__reset()` can
 * reinstate it. This matters more than it looks: a test that queues a
 * `mockResolvedValueOnce` and then returns early — `enforceRememberMeOnLaunch`
 * short-circuits before `getSession`, for instance — leaves that value in the
 * queue, and `clearMocks` does not drain it. The next test would then silently
 * consume the previous test's answer. `__reset()` drops the queue outright.
 */
const AUTH_DEFAULTS: Record<string, () => any> = {
  signUp: () => Promise.resolve({ data: { user: null, session: null }, error: null }),
  signInWithPassword: () =>
    Promise.resolve({ data: { user: null, session: null }, error: null }),
  signInWithOAuth: () => Promise.resolve({ data: { url: null }, error: null }),
  signInWithIdToken: () =>
    Promise.resolve({ data: { user: null, session: null }, error: null }),
  verifyOtp: () => Promise.resolve({ data: { user: null, session: null }, error: null }),
  resend: () => Promise.resolve({ data: {}, error: null }),
  signOut: () => Promise.resolve({ error: null }),
  getUser: () => Promise.resolve({ data: { user: null }, error: null }),
  getSession: () => Promise.resolve({ data: { session: null }, error: null }),
  setSession: () => Promise.resolve({ data: { session: null }, error: null }),
  updateUser: () => Promise.resolve({ data: { user: null }, error: null }),
  resetPasswordForEmail: () => Promise.resolve({ error: null }),
  onAuthStateChange: () => ({
    data: { subscription: { unsubscribe: jest.fn() } },
  }),
};

export function makeSupabase(): SupabaseMock {
  let defaultResult: QueryResult = { data: null, error: null };
  const tableResults = new Map<string, QueryResult>();
  const lastBuilders = new Map<string, QueryBuilderMock>();
  const tables: string[] = [];

  const fromImpl = (table: string) => {
    tables.push(table);
    const builder = makeQueryBuilder(() =>
      tableResults.has(table) ? tableResults.get(table)! : defaultResult,
    );
    lastBuilders.set(table, builder);
    return builder;
  };
  const from = jest.fn(fromImpl);

  // Defaults are the "nothing happened" shape; tests override per case with
  // `mockResolvedValueOnce`, so an unset call never silently looks like success.
  const auth = {} as SupabaseMock["auth"];
  for (const [name, impl] of Object.entries(AUTH_DEFAULTS)) {
    (auth as any)[name] = jest.fn(impl);
  }

  const rpcImpl = () => Promise.resolve({ data: null, error: null });

  const mock: SupabaseMock = {
    from,
    rpc: jest.fn(rpcImpl),

    auth,

    storage: {
      from: jest.fn(() => ({
        upload: jest.fn(() => Promise.resolve({ data: null, error: null })),
        getPublicUrl: jest.fn(() => ({ data: { publicUrl: "https://x/img.png" } })),
        remove: jest.fn(() => Promise.resolve({ data: null, error: null })),
      })),
    },

    __setResult(result) {
      defaultResult = result;
    },
    __setTableResult(table, result) {
      tableResults.set(table, result);
    },
    __lastBuilder(table) {
      return lastBuilders.get(table);
    },
    __tables: tables,
    __reset() {
      defaultResult = { data: null, error: null };
      tableResults.clear();
      lastBuilders.clear();
      tables.length = 0;
      from.mockReset();
      from.mockImplementation(fromImpl);
      (mock.rpc as jest.Mock).mockReset();
      (mock.rpc as jest.Mock).mockImplementation(rpcImpl);
      // `mockReset` (not `mockClear`) — it is the only thing that drains a
      // queued `...Once` value a previous test never consumed.
      for (const [name, impl] of Object.entries(AUTH_DEFAULTS)) {
        const fn = (auth as any)[name] as jest.Mock;
        fn.mockReset();
        fn.mockImplementation(impl);
      }
    },
  };

  return mock;
}

/** Minimal auth-user shapes the onboarding helpers branch on. */
export const fakeUser = (over: Record<string, any> = {}) => ({
  id: "user-1",
  email: "rima@example.com",
  email_confirmed_at: "2026-01-01T00:00:00Z",
  app_metadata: { provider: "email" },
  ...over,
});

export const fakeSession = (over: Record<string, any> = {}) => ({
  access_token: "token",
  refresh_token: "refresh",
  user: fakeUser(),
  ...over,
});
