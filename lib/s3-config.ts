/**
 * S3 / CloudFront image storage config.
 *
 * When EXPO_PUBLIC_USE_S3=true, new image uploads go to the S3 bucket and are
 * served via CloudFront. Reads of existing Supabase-hosted images keep working
 * because the URL helpers pass full https:// URLs through untouched.
 *
 * Set in .env:
 *   EXPO_PUBLIC_USE_S3=true
 *   EXPO_PUBLIC_CLOUDFRONT_DOMAIN=d17gag7ihjnyia.cloudfront.net
 */
export const S3_ENABLED =
  process.env.EXPO_PUBLIC_USE_S3?.toLowerCase() === "true";

export const CLOUDFRONT_DOMAIN =
  process.env.EXPO_PUBLIC_CLOUDFRONT_DOMAIN ?? "d17gag7ihjnyia.cloudfront.net";

/** Build a public CDN URL from an S3 object key, e.g. "products/abc.jpg". */
export function buildCdnUrl(key: string): string {
  const cleanKey = key.replace(/^\/+/, "");
  return `https://${CLOUDFRONT_DOMAIN}/${cleanKey}`;
}
