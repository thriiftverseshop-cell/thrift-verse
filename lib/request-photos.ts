import * as Crypto from "expo-crypto";
import { File } from "expo-file-system";
import { REQUEST_PHOTO_BUCKET, requestPhotoPath } from "./buyer-requests";
import { supabase } from "./supabase";
import { compressImage } from "./upload-helpers";

/**
 * Uploads one reference photo for a buyer request to the same public Supabase
 * bucket the website's form uses (named the same way: a random id plus the
 * extension). create_buyer_request only keeps URLs from this bucket. Returns
 * the public URL, or null when it didn't upload — the request can go without it.
 */
export async function uploadRequestPhoto(localUri: string): Promise<string | null> {
  try {
    const compressed = await compressImage(localUri);
    const bytes = await new File(compressed).arrayBuffer();
    const path = requestPhotoPath(compressed, Crypto.randomUUID());
    const bucket = supabase.storage.from(REQUEST_PHOTO_BUCKET);
    const { error } = await bucket.upload(path, bytes, { contentType: "image/jpeg", upsert: false });
    if (error) {
      console.error("Request photo upload failed:", error);
      return null;
    }
    return bucket.getPublicUrl(path).data.publicUrl;
  } catch (error) {
    console.error("Request photo upload failed:", error);
    return null;
  }
}

/** Uploads them in order; only the ones that made it come back. */
export async function uploadRequestPhotos(localUris: string[]): Promise<string[]> {
  const urls: string[] = [];
  for (const uri of localUris) {
    const url = await uploadRequestPhoto(uri);
    if (url) urls.push(url);
  }
  return urls;
}
