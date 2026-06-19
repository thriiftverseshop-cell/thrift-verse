/**
 * One-time image migration: Supabase Storage -> AWS S3 (served via CloudFront).
 *
 * New uploads already go to S3. This backfills everything that already lives in
 * Supabase Storage and repoints the database at the CloudFront URLs.
 *
 * It does NOT delete the Supabase originals (kept as a safety net).
 *
 * ─── Run order ──────────────────────────────────────────────────────────────
 *   1. Install the AWS SDK once:   npm i -D @aws-sdk/client-s3
 *   2. Create .env.migrate (DO NOT COMMIT) with the values for ONE environment:
 *
 *        SUPABASE_URL=https://<project>.supabase.co     # the project to migrate FROM
 *        SUPABASE_SERVICE_ROLE_KEY=<service role key>   # god-mode key, never commit
 *        AWS_ACCESS_KEY_ID=<key>
 *        AWS_SECRET_ACCESS_KEY=<secret>
 *        AWS_REGION=ap-south-1
 *        S3_BUCKET=thriftverse-prod                     # staging bucket first, then prod
 *        CLOUDFRONT_DOMAIN=dxxxx.cloudfront.net         # the matching distribution
 *
 *   3. Dry run (writes NOTHING, just prints the plan):
 *        DRY_RUN=1 npx tsx scripts/migrate-images.ts
 *
 *   4. For real:
 *        npx tsx scripts/migrate-images.ts
 *
 *   5. Verify images load on the app/site, THEN re-run for prod (new .env.migrate).
 * ─────────────────────────────────────────────────────────────────────────────
 */

import {
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";

dotenv.config({ path: ".env.migrate" });

// ─── Config ──────────────────────────────────────────────────────────────────
const {
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  AWS_ACCESS_KEY_ID,
  AWS_SECRET_ACCESS_KEY,
  AWS_REGION,
  S3_BUCKET,
  CLOUDFRONT_DOMAIN,
} = process.env;

const DRY_RUN = process.env.DRY_RUN === "1";

// Supabase Storage buckets to copy. avatars is defined-but-unused, so skipped.
const BUCKETS = ["products", "profiles", "payments"];

function requireEnv() {
  const missing = [
    "SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
    "AWS_ACCESS_KEY_ID",
    "AWS_SECRET_ACCESS_KEY",
    "AWS_REGION",
    "S3_BUCKET",
    "CLOUDFRONT_DOMAIN",
  ].filter((k) => !process.env[k]);
  if (missing.length) {
    console.error(`Missing env vars: ${missing.join(", ")}`);
    console.error("Set them in .env.migrate (see header of this file).");
    process.exit(1);
  }
}
requireEnv();

const admin = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

const s3 = new S3Client({
  region: AWS_REGION!,
  credentials: {
    accessKeyId: AWS_ACCESS_KEY_ID!,
    secretAccessKey: AWS_SECRET_ACCESS_KEY!,
  },
});

// ─── Helpers ─────────────────────────────────────────────────────────────────
function contentType(key: string): string {
  const ext = key.split(".").pop()?.toLowerCase();
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  return "image/jpeg";
}

/**
 * Convert any stored image reference (full Supabase URL or relative path) into
 * the equivalent CloudFront URL. The S3 key always mirrors the object's path
 * *inside its Supabase bucket*, so both the file copy and this rewrite agree.
 */
function toCdnUrl(value: string | null | undefined): string | null {
  if (!value) return value ?? null;
  // Already migrated.
  if (value.startsWith(`https://${CLOUDFRONT_DOMAIN}`)) return value;
  // Local URIs that never got uploaded — leave untouched.
  if (value.startsWith("file://") || value.startsWith("content://")) return value;

  // Full Supabase public/signed URL: .../object/public/<bucket>/<path...>
  const marker = "/storage/v1/object/";
  const idx = value.indexOf(marker);
  if (idx !== -1) {
    let after = value.slice(idx + marker.length); // "public/<bucket>/<path>" or "sign/<bucket>/<path>?token"
    after = after.replace(/^(public|sign|authenticated)\//, "");
    after = after.split("?")[0]; // drop signed-URL query
    const firstSlash = after.indexOf("/");
    const key = firstSlash === -1 ? after : after.slice(firstSlash + 1); // strip bucket name
    return `https://${CLOUDFRONT_DOMAIN}/${decodeURIComponent(key)}`;
  }

  // Some other absolute URL we don't recognise — leave as-is.
  if (value.startsWith("http")) return value;

  // Relative path (e.g. "products/abc.jpg") — already the bucket-internal key.
  return `https://${CLOUDFRONT_DOMAIN}/${value.replace(/^\/+/, "")}`;
}

// ─── Step 1: copy files Supabase -> S3 ──────────────────────────────────────
async function listAll(bucket: string, prefix = ""): Promise<string[]> {
  const out: string[] = [];
  let offset = 0;
  const pageSize = 1000;
  for (;;) {
    const { data, error } = await admin.storage
      .from(bucket)
      .list(prefix, { limit: pageSize, offset });
    if (error) throw new Error(`list ${bucket}/${prefix}: ${error.message}`);
    if (!data || data.length === 0) break;

    for (const item of data) {
      const fullPath = prefix ? `${prefix}/${item.name}` : item.name;
      // Folders come back with id === null.
      if (item.id === null) {
        out.push(...(await listAll(bucket, fullPath)));
      } else {
        out.push(fullPath);
      }
    }
    if (data.length < pageSize) break;
    offset += pageSize;
  }
  return out;
}

async function existsInS3(key: string): Promise<boolean> {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: S3_BUCKET!, Key: key }));
    return true;
  } catch {
    return false;
  }
}

/**
 * Download an object from Supabase Storage. Tries the storage API, then falls
 * back to the public URL. Returns:
 *   { bytes }   on success
 *   { missing } when the object 404s (orphaned list entry — already gone)
 * and throws only on genuine, unexpected errors.
 */
async function downloadObject(
  bucket: string,
  path: string,
): Promise<{ bytes?: Buffer; missing?: boolean }> {
  const { data, error } = await admin.storage.from(bucket).download(path);
  if (!error && data) return { bytes: Buffer.from(await data.arrayBuffer()) };

  // Fallback: public URL fetch (buckets are public).
  const { data: pub } = admin.storage.from(bucket).getPublicUrl(path);
  const res = await fetch(pub.publicUrl);
  if (res.ok) return { bytes: Buffer.from(await res.arrayBuffer()) };

  // Supabase returns 400/404 with a "not found" body for orphaned entries.
  if (res.status === 400 || res.status === 404) return { missing: true };

  const origStatus = (error as any)?.originalError?.status;
  throw new Error(`storage status ${origStatus ?? "?"}, public fetch ${res.status}`);
}

async function copyFiles() {
  let copied = 0;
  let skipped = 0;
  let failed = 0;
  let missing = 0;
  for (const bucket of BUCKETS) {
    const paths = await listAll(bucket).catch((e) => {
      console.warn(`  (bucket "${bucket}" not accessible: ${e.message})`);
      return [] as string[];
    });
    console.log(`\nBucket "${bucket}": ${paths.length} file(s)`);

    for (const path of paths) {
      const key = path; // S3 key mirrors the Supabase bucket-internal path.
      if (await existsInS3(key)) {
        skipped++;
        continue;
      }
      if (DRY_RUN) {
        console.log(`  [dry-run] would copy ${bucket}/${path} -> s3:${key}`);
        copied++;
        continue;
      }
      let result: { bytes?: Buffer; missing?: boolean };
      try {
        result = await downloadObject(bucket, path);
      } catch (e) {
        console.warn(
          `  ! download failed ${bucket}/${path}: ${e instanceof Error ? e.message : String(e)}`,
        );
        failed++;
        continue;
      }
      if (result.missing || !result.bytes) {
        missing++; // orphaned list entry — file already gone from Supabase.
        continue;
      }
      await s3.send(
        new PutObjectCommand({
          Bucket: S3_BUCKET!,
          Key: key,
          Body: result.bytes,
          ContentType: contentType(key),
          CacheControl: "public, max-age=31536000, immutable",
        }),
      );
      copied++;
      if (copied % 25 === 0) console.log(`  ...${copied} copied`);
    }
  }
  console.log(
    `\nFiles: ${copied} ${DRY_RUN ? "to copy" : "copied"}, ${skipped} already in S3, ` +
      `${missing} missing-in-source (orphans, skipped), ${failed} failed.`,
  );
}

// ─── Step 2: repoint the database ────────────────────────────────────────────
async function eachRow(
  table: string,
  columns: string,
  fn: (row: any) => Promise<void>,
) {
  const pageSize = 1000;
  let from = 0;
  for (;;) {
    const { data, error } = await admin
      .from(table)
      .select(columns)
      .range(from, from + pageSize - 1);
    if (error) throw new Error(`select ${table}: ${error.message}`);
    if (!data || data.length === 0) break;
    for (const row of data) await fn(row);
    if (data.length < pageSize) break;
    from += pageSize;
  }
}

async function update(table: string, id: string, patch: Record<string, any>) {
  if (DRY_RUN) {
    console.log(`  [dry-run] ${table} ${id} <- ${JSON.stringify(patch)}`);
    return;
  }
  const { error } = await admin.from(table).update(patch).eq("id", id);
  if (error) console.warn(`  ! update ${table} ${id}: ${error.message}`);
}

async function rewriteDb() {
  let changed = 0;

  console.log("\nRewriting products...");
  await eachRow("products", "id, cover_image, other_images", async (r) => {
    const patch: Record<string, any> = {};
    const cover = toCdnUrl(r.cover_image);
    if (cover !== r.cover_image) patch.cover_image = cover;

    if (Array.isArray(r.other_images)) {
      const next = r.other_images.map((u: string) => toCdnUrl(u));
      if (JSON.stringify(next) !== JSON.stringify(r.other_images))
        patch.other_images = next;
    }
    if (Object.keys(patch).length) {
      await update("products", r.id, patch);
      changed++;
    }
  });

  console.log("\nRewriting profiles...");
  await eachRow(
    "profiles",
    "id, profile_image, payment_qr_image, seller_data",
    async (r) => {
      const patch: Record<string, any> = {};
      const pi = toCdnUrl(r.profile_image);
      if (pi !== r.profile_image) patch.profile_image = pi;
      const qr = toCdnUrl(r.payment_qr_image);
      if (qr !== r.payment_qr_image) patch.payment_qr_image = qr;

      const sd = r.seller_data;
      if (sd && typeof sd === "object" && sd.store_image) {
        const si = toCdnUrl(sd.store_image);
        if (si !== sd.store_image) patch.seller_data = { ...sd, store_image: si };
      }
      if (Object.keys(patch).length) {
        await update("profiles", r.id, patch);
        changed++;
      }
    },
  );

  console.log("\nRewriting order_items (historical snapshots)...");
  await eachRow("order_items", "id, cover_image", async (r) => {
    const c = toCdnUrl(r.cover_image);
    if (c !== r.cover_image) {
      await update("order_items", r.id, { cover_image: c });
      changed++;
    }
  });

  console.log(`\nDB rows ${DRY_RUN ? "to change" : "changed"}: ${changed}`);
}

// ─── Main ────────────────────────────────────────────────────────────────────
(async () => {
  console.log(
    `\n=== Image migration ${DRY_RUN ? "(DRY RUN)" : "(LIVE)"} ===\n` +
      `From : ${SUPABASE_URL}\n` +
      `To   : s3://${S3_BUCKET}  (https://${CLOUDFRONT_DOMAIN})\n`,
  );
  await copyFiles();
  await rewriteDb();
  console.log(
    `\nDone.${DRY_RUN ? " No changes were written (dry run)." : ""}\n` +
      "Supabase originals were left in place.\n",
  );
})().catch((e) => {
  console.error("\nMigration failed:", e);
  process.exit(1);
});
