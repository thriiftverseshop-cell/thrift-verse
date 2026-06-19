/**
 * S3 / CloudFront image storage config.
 *
 * All image uploads go to the S3 bucket and are served via CloudFront. Reads of
 * any older images keep working because the URL helpers pass full https:// URLs
 * through untouched and resolve bare keys against CloudFront.
 *
 * Set in .env:
 *   EXPO_PUBLIC_CLOUDFRONT_DOMAIN=d17gag7ihjnyia.cloudfront.net
 */
export const CLOUDFRONT_DOMAIN =
  process.env.EXPO_PUBLIC_CLOUDFRONT_DOMAIN ?? "d17gag7ihjnyia.cloudfront.net";

/** Build a public CDN URL from an S3 object key, e.g. "products/abc.jpg". */
export function buildCdnUrl(key: string): string {
  const cleanKey = key.replace(/^\/+/, "");
  return `https://${CLOUDFRONT_DOMAIN}/${cleanKey}`;
}
