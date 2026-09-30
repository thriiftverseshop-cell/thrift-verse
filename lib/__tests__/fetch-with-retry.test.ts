import { fetchWithRetry, isNetworkError } from "../fetch-with-retry";

// Every Supabase request goes through fetchWithRetry. Reads must survive a
// dropped connection; writes must never be sent twice.

const dropped = () => new TypeError("fetch failed: UnexpectedException: The network connection was lost.");
const ok = () => ({ ok: true, status: 200 }) as unknown as Response;

describe("isNetworkError", () => {
  it("recognises dropped connections, including Supabase's wrapped error object", () => {
    expect(isNetworkError(dropped())).toBe(true);
    expect(isNetworkError({ code: "", message: "Error: fetch failed: UnexpectedException: The network connection was lost." })).toBe(true);
    expect(isNetworkError(new TypeError("Network request failed"))).toBe(true);
  });

  it("ignores database and HTTP errors", () => {
    expect(isNetworkError({ code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" })).toBe(false);
    expect(isNetworkError(null)).toBe(false);
  });
});

describe("fetchWithRetry", () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
    jest.useRealTimers();
  });

  it("retries a read that lost its connection", async () => {
    const mock = jest.fn().mockRejectedValueOnce(dropped()).mockResolvedValueOnce(ok());
    global.fetch = mock as unknown as typeof fetch;
    const response = await fetchWithRetry("https://example.test/rest/v1/profiles", { method: "GET" });
    expect(response.ok).toBe(true);
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it("gives up after two retries", async () => {
    const mock = jest.fn().mockRejectedValue(dropped());
    global.fetch = mock as unknown as typeof fetch;
    await expect(fetchWithRetry("https://example.test/rest/v1/profiles")).rejects.toThrow("fetch failed");
    expect(mock).toHaveBeenCalledTimes(3);
  });

  it("never retries a write", async () => {
    const mock = jest.fn().mockRejectedValue(dropped());
    global.fetch = mock as unknown as typeof fetch;
    await expect(fetchWithRetry("https://example.test/rest/v1/rpc/create_buyer_cod_order", { method: "POST" })).rejects.toThrow();
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it("doesn't retry non-network failures", async () => {
    const mock = jest.fn().mockRejectedValue(new Error("boom"));
    global.fetch = mock as unknown as typeof fetch;
    await expect(fetchWithRetry("https://example.test/rest/v1/profiles")).rejects.toThrow("boom");
    expect(mock).toHaveBeenCalledTimes(1);
  });
});
