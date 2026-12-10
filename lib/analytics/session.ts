import { setClarityScreen } from "./clarity";
import { Events, getAnalyticsContext, setAnalyticsContext, storeEvent, track, type ActiveRole } from "./events";

/**
 * Who the user is and where they are, for every event. Pure helpers plus the
 * screen and app-open events; AnalyticsSync feeds them from Redux and routing.
 */

export type RoleInput = {
  signedIn: boolean;
  sellerType: string | null | undefined;
  isInfluencer: boolean;
  /** Influencers' saved Buyer / Seller view (ui.homeMode); null until read. */
  homeMode: "buyer" | "seller" | null | undefined;
};

/**
 * What the user is acting as now — the same split as useIsClosetLayout:
 * store accounts sell, everyone else in the closet layout buys, and
 * influencers are whichever view they picked.
 */
export function activeRoleFor({ signedIn, sellerType, isInfluencer, homeMode }: RoleInput): ActiveRole {
  if (!signedIn) return "guest";
  if (isInfluencer && homeMode) return homeMode;
  return sellerType === "store" ? "seller" : "buyer";
}

/** The account itself: guest, buyer (no seller setup), closet or store. */
export function accountTypeFor({ signedIn, sellerType }: Pick<RoleInput, "signedIn" | "sellerType">): string {
  if (!signedIn) return "guest";
  return sellerType === "store" || sellerType === "closet" ? sellerType : "buyer";
}

/**
 * Every role the account can take, for users with more than one: a closet
 * buys and sells, a store sells, and an approved influencer adds influencer.
 */
export function rolesFor({ signedIn, sellerType, isInfluencer }: Omit<RoleInput, "homeMode">): string {
  if (!signedIn) return "guest";
  const roles =
    sellerType === "store" ? ["seller"] : sellerType === "closet" ? ["buyer", "seller"] : ["buyer"];
  if (isInfluencer) roles.push("influencer");
  return roles.join(",");
}

let previousScreen: string | null = null;

/**
 * One screen view per route change: a screen_view event (with
 * previous_screen, for navigation paths) and Clarity's page name. `screen`
 * is the route pattern ("product/[id]"), so every product counts as one screen.
 */
export function trackScreen(screen: string) {
  const current = getAnalyticsContext().screen;
  if (screen === current) return;
  previousScreen = current;
  setAnalyticsContext({ screen });
  setClarityScreen(screen);
  storeEvent("screen_view", { screen, previous_screen: previousScreen ?? undefined });
}

/** The screen before the current one: where a product view came from, for example. */
export function getPreviousScreen(): string | null {
  return previousScreen;
}

/** Launch ("cold_start") or back from the background ("resume"). */
export function trackAppOpen(source: "cold_start" | "resume") {
  track(Events.APP_OPEN, { source });
}

/** Test hook: forget the screen history. */
export function resetScreenHistoryForTests() {
  previousScreen = null;
  setAnalyticsContext({ screen: null });
}
