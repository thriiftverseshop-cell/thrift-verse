import * as FileSystem from "expo-file-system/legacy";
import { buildCdnUrl } from "./s3-config";
import { supabase } from "./supabase";

/**
 * Uploads a local image to S3 via a presigned URL minted by the
 * `get-upload-url` edge function, then returns the public CloudFront URL.
 *
 * The file is streamed directly to S3 (binary, no base64) for efficiency.
 *
 * @param localUri  Local file URI (already compressed) to upload.
 * @param folder    Destination folder (must be allowlisted in the edge function).
 * @returns         The S3 object key and its public CloudFront URL.
 */
export async function uploadToS3(
  localUri: string,
  folder: string
): Promise<{ key: string; url: string }> {
  // 1. Ask the edge function for a presigned PUT URL (it attaches our JWT).
  const { data, error } = await supabase.functions.invoke("get-upload-url", {
    body: { folder, ext: "jpg" },
  });

  if (error) {
    // supabase-js collapses every non-2xx into the same "returned a non-2xx
    // status code" string, which hides the only thing worth knowing: a 401
    // (expired/missing session) and a 400 (`Invalid folder: x` — the deployed
    // function's allowlist is behind this repo's) need completely different
    // fixes. The response body is on `context`; read it before giving up.
    let detail = error.message;
    const response = (error as { context?: Response }).context;
    if (response && typeof response.text === "function") {
      try {
        const body = await response.text();
        detail = `${response.status} ${body || error.message}`;
      } catch {
        detail = `${response.status ?? "?"} ${error.message}`;
      }
    }
    throw new Error(`Failed to get upload URL (folder "${folder}"): ${detail}`);
  }
  const { uploadUrl, key } = (data ?? {}) as { uploadUrl?: string; key?: string };
  if (!uploadUrl || !key) {
    throw new Error("Edge function returned no upload URL");
  }

  // 2. Stream the file straight to S3.
  const res = await FileSystem.uploadAsync(uploadUrl, localUri, {
    httpMethod: "PUT",
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers: {
      "Content-Type": "image/jpeg",
      // Object never changes (unique key), so cache it hard at CDN + device.
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });

  if (res.status < 200 || res.status >= 300) {
    throw new Error(`S3 upload failed (${res.status}): ${res.body}`);
  }

  return { key, url: buildCdnUrl(key) };
}
