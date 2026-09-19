import * as FileSystem from "expo-file-system/legacy";
import { buildCdnUrl } from "./s3-config";
import { supabase } from "./supabase";

export interface UploadOptions {
  /** File extension, without the dot. Must be allowed for `folder` by the edge function. */
  ext?: string;
  /** MIME type sent to S3, and therefore what CloudFront serves the file as. */
  contentType?: string;
  /**
   * Called with 0–1 as the bytes go out. Only worth passing for something big
   * enough to have a progress bar — a reel video, not a product photo.
   */
  onProgress?: (fraction: number) => void;
}

/**
 * Uploads a local file to S3 via a presigned URL minted by the
 * `get-upload-url` edge function, then returns the public CloudFront URL.
 *
 * The file is streamed directly to S3 (binary, no base64) for efficiency.
 *
 * Defaults to a JPEG so every existing image caller keeps working untouched;
 * reels pass `{ ext: "mp4", contentType: "video/mp4", onProgress }`.
 *
 * @param localUri  Local file URI (already compressed) to upload.
 * @param folder    Destination folder (must be allowlisted in the edge function).
 * @param options   Extension, content type and progress — see UploadOptions.
 * @returns         The S3 object key and its public CloudFront URL.
 */
export async function uploadToS3(
  localUri: string,
  folder: string,
  options: UploadOptions = {}
): Promise<{ key: string; url: string }> {
  const { ext = "jpg", contentType = "image/jpeg", onProgress } = options;

  // 1. Ask the edge function for a presigned PUT URL (it attaches our JWT).
  const { data, error } = await supabase.functions.invoke("get-upload-url", {
    body: { folder, ext },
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
  const uploadOptions = {
    httpMethod: "PUT" as const,
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers: {
      "Content-Type": contentType,
      // Object never changes (unique key), so cache it hard at CDN + device.
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  };

  const res = onProgress
    ? await FileSystem.createUploadTask(
        uploadUrl,
        localUri,
        uploadOptions,
        ({ totalBytesSent, totalBytesExpectedToSend }) => {
          if (totalBytesExpectedToSend > 0) {
            onProgress(
              Math.min(1, Math.max(0, totalBytesSent / totalBytesExpectedToSend))
            );
          }
        }
      ).uploadAsync()
    : await FileSystem.uploadAsync(uploadUrl, localUri, uploadOptions);

  // createUploadTask resolves undefined when the task was cancelled.
  if (!res) {
    throw new Error("Upload cancelled");
  }

  if (res.status < 200 || res.status >= 300) {
    throw new Error(`S3 upload failed (${res.status}): ${res.body}`);
  }

  return { key, url: buildCdnUrl(key) };
}
