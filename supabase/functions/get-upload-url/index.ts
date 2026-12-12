// Supabase Edge Function: get-upload-url
//
// Returns a short-lived presigned S3 PUT URL so the mobile app can upload an
// image directly to S3 WITHOUT ever holding AWS credentials. The AWS keys live
// only in this function's secrets (set via `supabase secrets set ...`).
//
// Flow:
//   App (authenticated)  -> POST /get-upload-url { folder, ext }
//   Function verifies the Supabase JWT, picks a safe random key, presigns a PUT
//   App                  -> PUT bytes directly to the returned uploadUrl
//   App                  -> saves the CloudFront URL (built client-side) to the DB
//
// Deploy:  supabase functions deploy get-upload-url --no-verify-jwt
// Secrets: AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY (set via supabase secrets set)
//
// --no-verify-jwt (also set in supabase/config.toml) is required while the
// project still issues legacy (eyJ…) tokens: the Edge Functions gateway now
// rejects those with 401 UNAUTHORIZED_LEGACY_JWT before the function runs.
// The caller is still authenticated — step 1 below does it — so turning the
// gateway check off does not make this endpoint public.

import { AwsClient } from "https://esm.sh/aws4fetch@1.0.20";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

// Read from secrets so the SAME function code can be deployed to multiple
// Supabase projects (dev/prod); each project's secrets pick the bucket/region.
// Defaults match the original dev setup.
const AWS_REGION = Deno.env.get("AWS_REGION") ?? "ap-south-1";
const S3_BUCKET = Deno.env.get("S3_BUCKET") ?? "thriftverse";

// Only these top-level folders may be written to, mapped to the extensions
// each one accepts. `null` means "any extension" — the original behaviour, kept
// because the admin app uploads category images as png/webp/jpg interchangeably.
// "categories" is used by the admin app for category cover images.
// "seller-verification" holds store-verification document images (owner ID + PAN doc).
const ALLOWED_FOLDERS: Record<string, string[] | null> = {
  products: null,
  profiles: null,
  payments: null,
  "qr-codes": null,
  categories: null,
  "seller-verification": null,
  // "refund-requests" holds buyer refund evidence photos (migration 032).
  "refund-requests": null,
  // "reels" holds one H.264 video plus its cover frame per reel (migration 044).
  // Listed explicitly: this is the only folder that accepts a video, and it
  // accepts nothing else.
  reels: ["mp4", "jpg"],
  // "ads" holds ad creatives cropped by the admin panel (migration 050). The
  // cropper exports at the placement's exact size as JPEG or WebP only.
  ads: ["jpg", "webp"],
  // "blogs" holds journal cover images uploaded by the admin Blogs editor
  // (migration 078).
  blogs: ["jpg", "jpeg", "png", "webp"],
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // 1. Authenticate the caller using their Supabase JWT.
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing Authorization header" }, 401);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) return json({ error: "Unauthorized" }, 401);

    // 2. Validate the requested folder + extension.
    const body = await req.json().catch(() => ({}));
    const folder = String(body.folder ?? "products");
    const ext = String(body.ext ?? "jpg").replace(/[^a-z0-9]/gi, "").toLowerCase();

    const topFolder = folder.split("/")[0];
    if (!(topFolder in ALLOWED_FOLDERS)) {
      return json({ error: `Invalid folder: ${topFolder}` }, 400);
    }
    if (!ext) return json({ error: "Invalid extension" }, 400);

    const allowedExts = ALLOWED_FOLDERS[topFolder];
    if (allowedExts && !allowedExts.includes(ext)) {
      return json(
        { error: `Folder "${topFolder}" accepts ${allowedExts.join(", ")} — not ${ext}` },
        400
      );
    }

    // 3. Build a safe, unguessable object key (server-side, never client-chosen).
    const key = `${folder}/${crypto.randomUUID()}.${ext}`.replace(/^\/+/, "");

    // 4. Presign a PUT URL valid for 5 minutes.
    const aws = new AwsClient({
      accessKeyId: Deno.env.get("AWS_ACCESS_KEY_ID")!,
      secretAccessKey: Deno.env.get("AWS_SECRET_ACCESS_KEY")!,
      region: AWS_REGION,
      service: "s3",
    });

    const endpoint =
      `https://${S3_BUCKET}.s3.${AWS_REGION}.amazonaws.com/${key}?X-Amz-Expires=300`;

    const signed = await aws.sign(endpoint, {
      method: "PUT",
      aws: { signQuery: true },
    });

    return json({ uploadUrl: signed.url, key });
  } catch (e) {
    console.error("get-upload-url error:", e);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
