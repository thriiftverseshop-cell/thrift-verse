/**
 * Posting a request from the app (077): the website's rules and copy, checked
 * before anything is sent, and the database's answers shown as they are.
 */
import {
  asRequestSource,
  cleanRequestText,
  createBuyerRequest,
  firstRequestError,
  getMyRequestCount,
  normalizeNepaliPhone,
  requestErrorMessage,
  requestFormHref,
  requestPhotoPath,
  toCreateRequestArgs,
  validateRequestForm,
  type RequestFormValues,
} from "../buyer-requests";

const mockRpc = jest.fn();
jest.mock("../supabase", () => ({ supabase: { rpc: (...args: unknown[]) => mockRpc(...args) } }));

const VALID: RequestFormValues = {
  title: "Black Dr. Martens boots",
  description: "Size 41, any condition is fine",
  category: "Shoes",
  urgency: "week",
  budgetMin: "1000",
  budgetMax: "5000",
  openToOffers: false,
  name: "Sita",
  phone: "9812345678",
  email: "",
  city: "",
  consent: true,
};

const form = (overrides: Partial<RequestFormValues>) => ({ ...VALID, ...overrides });

describe("normalizeNepaliPhone (same as the website)", () => {
  it("collapses every accepted spelling to +977", () => {
    expect(normalizeNepaliPhone("9812345678")).toBe("+9779812345678");
    expect(normalizeNepaliPhone("+977 98-1234-5678")).toBe("+9779812345678");
    expect(normalizeNepaliPhone("09712345678")).toBe("+9779712345678");
    expect(normalizeNepaliPhone("977 9612345678")).toBe("+9779612345678");
  });

  it("refuses landlines, short numbers and other prefixes", () => {
    expect(normalizeNepaliPhone("014123456")).toBeNull();
    expect(normalizeNepaliPhone("981234567")).toBeNull();
    expect(normalizeNepaliPhone("9512345678")).toBeNull();
    expect(normalizeNepaliPhone("")).toBeNull();
  });
});

describe("cleanRequestText", () => {
  it("drops control characters, collapses spaces and cuts to length", () => {
    expect(cleanRequestText("  red\n\tdress  ", 120)).toBe("red dress");
    expect(cleanRequestText("abcdef", 3)).toBe("abc");
  });
});

describe("validateRequestForm", () => {
  it("passes a complete form", () => {
    expect(validateRequestForm(VALID)).toEqual({});
  });

  it("uses the website's message for each field", () => {
    expect(validateRequestForm(form({ title: " ab " })).title).toBe("Tell us what you are looking for.");
    expect(validateRequestForm(form({ category: "" })).category).toBe("Choose a category.");
    expect(validateRequestForm(form({ description: "too short" })).description).toBe(
      "Add a little detail so sellers know what to look for (at least 10 characters).",
    );
    expect(validateRequestForm(form({ urgency: "" })).urgency).toBe("Tell us how soon you need it.");
    expect(validateRequestForm(form({ name: "S" })).name).toBe("Enter your name.");
    expect(validateRequestForm(form({ phone: "12345" })).phone).toBe(
      "Enter a valid Nepali WhatsApp number (e.g. 98XXXXXXXX).",
    );
    expect(validateRequestForm(form({ email: "sita@mail" })).email).toBe("That email address does not look right.");
    expect(validateRequestForm(form({ consent: false })).consent).toBe(
      "Please accept the terms and conditions to continue.",
    );
  });

  it("needs both budget boxes filled in unless open to offers", () => {
    expect(validateRequestForm(form({ budgetMin: "", budgetMax: "" })).budget).toBe(
      'Enter your lowest and highest budget, or tick "open to offers".',
    );
    expect(validateRequestForm(form({ budgetMin: "" })).budget).toBe("Enter your lowest budget (Min Rs).");
    expect(validateRequestForm(form({ budgetMin: "0", budgetMax: "1000" })).budget).toBeUndefined();
    expect(validateRequestForm(form({ budgetMin: "", budgetMax: "", openToOffers: true })).budget).toBeUndefined();
  });

  it("needs a highest budget unless open to offers", () => {
    expect(validateRequestForm(form({ budgetMax: "" })).budget).toBe(
      'Tell us your highest budget, or tick "open to offers".',
    );
    expect(validateRequestForm(form({ budgetMax: "0" })).budget).toBe(
      'Tell us your highest budget, or tick "open to offers".',
    );
    expect(validateRequestForm(form({ budgetMax: "", openToOffers: true })).budget).toBeUndefined();
  });

  it("checks the budget range, ceiling and whole numbers", () => {
    expect(validateRequestForm(form({ budgetMin: "6000", budgetMax: "5000" })).budget).toBe(
      "Your highest budget must be at least your lowest.",
    );
    expect(validateRequestForm(form({ budgetMax: "10000001" })).budget).toBe(
      "That budget does not look right. Please check it.",
    );
    expect(validateRequestForm(form({ budgetMax: "12.5" })).budget).toBe("Enter your budget as a number.");
    expect(validateRequestForm(form({ budgetMin: "1000", budgetMax: "1000" })).budget).toBeUndefined();
  });

  it("an email is optional", () => {
    expect(validateRequestForm(form({ email: "  " })).email).toBeUndefined();
    expect(validateRequestForm(form({ email: "sita@mail.com" })).email).toBeUndefined();
  });

  it("names the first problem in screen order", () => {
    expect(firstRequestError(validateRequestForm(form({ consent: false, title: "", phone: "1" })))).toBe("title");
    expect(firstRequestError(validateRequestForm(form({ consent: false, phone: "1" })))).toBe("phone");
    expect(firstRequestError({})).toBeNull();
  });
});

describe("toCreateRequestArgs", () => {
  it("sends whole-number budgets and the optional fields as null when empty", () => {
    const args = toCreateRequestArgs({ values: form({ budgetMin: "1000" }), imageUrls: [], searchQuery: " boots ", source: "app_home" });
    expect(args).toMatchObject({
      p_title: VALID.title,
      p_category: "Shoes",
      p_urgency: "week",
      p_budget_min: 1000,
      p_budget_max: 5000,
      p_open_to_offers: false,
      p_whatsapp_phone: "9812345678",
      p_consent: true,
      p_email: null,
      p_city: null,
      p_search_query: "boots",
      p_source: "app_home",
    });
  });

  it("drops the budget when open to offers, and keeps at most three photos", () => {
    const args = toCreateRequestArgs({
      values: form({ openToOffers: true, budgetMin: "100", budgetMax: "900" }),
      imageUrls: ["a", "b", "c", "d"],
    });
    expect(args.p_budget_min).toBeNull();
    expect(args.p_budget_max).toBeNull();
    expect(args.p_image_urls).toEqual(["a", "b", "c"]);
    expect(args.p_source).toBe("app");
    expect(args.p_search_query).toBeNull();
  });
});

describe("requestErrorMessage", () => {
  it("shows the database's own messages as they are", () => {
    const message = "You already have an open request for this. We are looking for it.";
    expect(requestErrorMessage({ code: "P0001", message })).toBe(message);
  });

  it("explains a missing function, permissions, checks and the network", () => {
    expect(requestErrorMessage({ code: "PGRST202", message: "Could not find the function" })).toMatch(/isn't switched on yet/);
    expect(requestErrorMessage({ code: "42501", message: "permission denied" })).toBe("Please sign in to post a request.");
    expect(requestErrorMessage({ code: "23514", message: "violates check" })).toBe(
      "Some of your details did not pass validation. Please review the form.",
    );
    expect(requestErrorMessage({ message: "TypeError: Network request failed" })).toMatch(/connection/);
    expect(requestErrorMessage({ code: "XX000", message: "boom" })).toBe("Failed to save your request. Please try again.");
    expect(requestErrorMessage(null)).toBe("Failed to save your request. Please try again.");
  });
});

describe("createBuyerRequest", () => {
  beforeEach(() => mockRpc.mockReset());

  it("calls create_buyer_request and returns the posted request", async () => {
    mockRpc.mockResolvedValue({
      data: [
        { id: "r1", public_code: "REQ-ABC234", expires_at: "2026-12-20T00:00:00Z", on_board: true, manage_token: "tok" },
      ],
      error: null,
    });
    const result = await createBuyerRequest({ values: VALID, imageUrls: [], source: "app_explore" });
    expect(mockRpc).toHaveBeenCalledWith("create_buyer_request", expect.objectContaining({ p_source: "app_explore" }));
    expect(result).toEqual({
      ok: true,
      request: { id: "r1", publicCode: "REQ-ABC234", expiresAt: "2026-12-20T00:00:00Z", onBoard: true, manageToken: "tok" },
    });
  });

  it("has no manage link when the database doesn't return one yet", async () => {
    mockRpc.mockResolvedValue({
      data: [{ id: "r1", public_code: "REQ-ABC234", expires_at: "2026-12-20T00:00:00Z", on_board: true }],
      error: null,
    });
    const result = await createBuyerRequest({ values: VALID, imageUrls: [], source: "app_explore" });
    expect(result.ok && result.request.manageToken).toBeNull();
  });

  it("passes the database's message through", async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { code: "P0001", message: "You have posted a lot of requests in the last hour. Please try again later." },
    });
    expect(await createBuyerRequest({ values: VALID, imageUrls: [] })).toEqual({
      ok: false,
      error: "You have posted a lot of requests in the last hour. Please try again later.",
    });
  });

  it("treats an empty answer as a failure", async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });
    expect(await createBuyerRequest({ values: VALID, imageUrls: [] })).toEqual({
      ok: false,
      error: "Failed to save your request. Please try again.",
    });
  });
});

describe("getMyRequestCount", () => {
  beforeEach(() => mockRpc.mockReset());

  it("returns the count", async () => {
    mockRpc.mockResolvedValue({ data: 2, error: null });
    expect(await getMyRequestCount()).toBe(2);
    expect(mockRpc).toHaveBeenCalledWith("my_buyer_request_count");
  });

  it("is null (unknown) when 077 isn't applied or the call fails", async () => {
    mockRpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "Could not find the function" } });
    expect(await getMyRequestCount()).toBeNull();
    mockRpc.mockResolvedValue({ data: null, error: { code: "42501", message: "permission denied" } });
    expect(await getMyRequestCount()).toBeNull();
  });
});

describe("links and names", () => {
  it("builds the form's route with only what's given", () => {
    expect(requestFormHref({ source: "app_home" })).toBe("/buyer-requests/new?source=app_home");
    expect(requestFormHref({ source: "app_explore_empty", query: " red saree ", category: "Clothing" })).toBe(
      "/buyer-requests/new?source=app_explore_empty&q=red%20saree&category=Clothing",
    );
  });

  it("reads a source param, ignoring anything unknown", () => {
    expect(asRequestSource("app_looking_for")).toBe("app_looking_for");
    expect(asRequestSource("web")).toBeNull();
    expect(asRequestSource(undefined)).toBeNull();
  });

  it("names a photo like the website: an id plus the extension", () => {
    expect(requestPhotoPath("file:///cache/ImageManipulator/abc.JPG", "id-1")).toBe("id-1.jpg");
    expect(requestPhotoPath("noextension", "id-2")).toBe("id-2.noextension");
    expect(requestPhotoPath(null, "id-3")).toBe("id-3.jpg");
  });
});
