/**
 * Dev-only logging for Google / Apple sign-in in the in-app browser — to
 * find out why Cloudflare shows "Sorry, you have been blocked" on the
 * Supabase sign-in page. Every function is a no-op outside __DEV__.
 *
 * Look for lines starting with "🔐 [oauth]" in the Metro terminal.
 */

const TAG = "🔐 [oauth]";

/** The pieces of the sign-in URL worth seeing, without the long PKCE hash. */
function describeUrl(url: string) {
  const [base, query = ""] = url.split("?");
  const params = new URLSearchParams(query.split("#")[0]);
  return {
    base,
    provider: params.get("provider"),
    redirect_to: params.get("redirect_to"),
    code_challenge_method: params.get("code_challenge_method"),
    other_params: [...params.keys()].filter(
      (k) => !["provider", "redirect_to", "code_challenge", "code_challenge_method"].includes(k),
    ),
    length: url.length,
  };
}

/** Logs what the app is about to open in the browser. */
export function logOAuthStart(provider: string, authUrl: string, redirectTo: string) {
  if (!__DEV__) return;
  console.log(`${TAG} starting ${provider} sign-in`);
  console.log(`${TAG} redirectTo:`, redirectTo);
  console.log(`${TAG} opening:`, JSON.stringify(describeUrl(authUrl), null, 2));
}

/**
 * Requests the same sign-in URL from the app itself (not the browser) and
 * logs Cloudflare's answer. The app's own request skips iCloud Private Relay,
 * so: blocked here too → your connection / the URL is blocked; fine here but
 * blocked in the browser → it's the browser's network (Private Relay / VPN)
 * or the step after Google (the callback).
 */
export async function probeOAuthUrl(authUrl: string) {
  if (!__DEV__) return;
  try {
    const res = await fetch(authUrl, { method: "GET" });
    const body = await res.text();
    const blocked = /you have been blocked/i.test(body);
    const rayInBody = body.match(/Cloudflare Ray ID:\s*<strong[^>]*>([^<]+)</i)?.[1] ?? null;
    console.log(`${TAG} probe from the app:`, JSON.stringify({
      status: res.status,
      ended_at: res.url.split("?")[0],
      blocked_by_cloudflare: blocked,
      cf_ray: res.headers.get("cf-ray") ?? rayInBody,
      server: res.headers.get("server"),
    }, null, 2));
    if (blocked) {
      console.warn(`${TAG} ❌ Cloudflare blocks this request from the app too. Ray ID: ${res.headers.get("cf-ray") ?? rayInBody}`);
    } else {
      console.log(`${TAG} ✅ not blocked from the app — the block is in the browser's network or after Google.`);
    }
  } catch (error) {
    console.warn(`${TAG} probe failed (network):`, error);
  }
}

/** Logs what the browser handed back: success / cancel / dismiss, and any error in the link. */
export function logOAuthResult(result: { type: string; url?: string }) {
  if (!__DEV__) return;
  console.log(`${TAG} browser result:`, result.type);
  if (!result.url) return;
  const query = result.url.split("?")[1]?.split("#")[0] ?? "";
  const hash = result.url.split("#")[1] ?? "";
  const params = new URLSearchParams(`${query}&${hash}`);
  const error = params.get("error") ?? params.get("error_code");
  console.log(`${TAG} returned to:`, result.url.split("?")[0].split("#")[0], {
    has_code: params.has("code"),
    has_tokens: params.has("access_token"),
  });
  if (error) {
    console.warn(`${TAG} ❌ Supabase/Google error:`, {
      error: params.get("error"),
      error_code: params.get("error_code"),
      error_description: params.get("error_description"),
    });
  }
}
