import { endpointCategory, withApiFailureTracking } from "../api";
import { track } from "../events";

jest.mock("../events", () => ({
  ...jest.requireActual("../events"),
  track: jest.fn(),
}));

const BASE = "https://abc.supabase.co";
const respond = (status: number) => jest.fn(async () => ({ status }) as Response);

describe("endpointCategory", () => {
  it("groups Supabase endpoints without their query strings", () => {
    expect(endpointCategory(`${BASE}/rest/v1/profiles?email=eq.someone@example.com`)).toBe("rest:profiles");
    expect(endpointCategory(`${BASE}/rest/v1/rpc/create_buyer_cod_order`)).toBe("rpc:create_buyer_cod_order");
    expect(endpointCategory(`${BASE}/functions/v1/get-upload-url`)).toBe("functions:get-upload-url");
    expect(endpointCategory(`${BASE}/auth/v1/token?grant_type=password`)).toBe("auth:token");
    expect(endpointCategory(`${BASE}/storage/v1/object/public/bills/x.png`)).toBe("storage");
    expect(endpointCategory("https://example.com/anything")).toBe("other");
  });
});

describe("withApiFailureTracking", () => {
  it("passes a good response through untouched, tracking nothing", async () => {
    const fetchImpl = respond(200);
    const response = await withApiFailureTracking(fetchImpl as unknown as typeof fetch)(`${BASE}/rest/v1/orders`);
    expect(response.status).toBe(200);
    expect(fetchImpl).toHaveBeenCalledWith(`${BASE}/rest/v1/orders`, undefined);
    expect(track).not.toHaveBeenCalled();
  });

  it("tracks a server error with endpoint, method and status", async () => {
    const tracked = withApiFailureTracking(respond(503) as unknown as typeof fetch);
    const response = await tracked(`${BASE}/rest/v1/rpc/create_order?x=1`, { method: "post" });
    expect(response.status).toBe(503);
    expect(track).toHaveBeenCalledWith(
      "api_failed",
      expect.objectContaining({
        endpoint: "rpc:create_order",
        method: "POST",
        status_code: 503,
        error_code: "503",
        error_category: "server",
      }),
    );
  });

  it("calls a 4xx a client error", async () => {
    await withApiFailureTracking(respond(401) as unknown as typeof fetch)(`${BASE}/rest/v1/orders`);
    expect((track as jest.Mock).mock.calls[0][1]).toMatchObject({ status_code: 401, error_category: "client" });
  });

  it("leaves out PostgREST's normal 'no row' answer", async () => {
    await withApiFailureTracking(respond(406) as unknown as typeof fetch)(`${BASE}/rest/v1/profiles`);
    expect(track).not.toHaveBeenCalled();
  });

  it("tracks a network failure and still throws it", async () => {
    const failing = jest.fn(async () => {
      throw new TypeError("Network request failed");
    });
    await expect(
      withApiFailureTracking(failing as unknown as typeof fetch)(`${BASE}/functions/v1/esewa-intent`),
    ).rejects.toThrow("Network request failed");
    expect((track as jest.Mock).mock.calls[0][1]).toMatchObject({
      endpoint: "functions:esewa-intent",
      error_code: "network",
      error_category: "network",
    });
  });

  it("does not count a request that was cancelled on purpose", async () => {
    const aborted = jest.fn(async () => {
      throw Object.assign(new Error("Aborted"), { name: "AbortError" });
    });
    await expect(withApiFailureTracking(aborted as unknown as typeof fetch)(`${BASE}/rest/v1/orders`)).rejects.toThrow();
    expect(track).not.toHaveBeenCalled();
  });
});
