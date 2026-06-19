import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Image } from "react-native";
import { uploadToS3 } from "./s3-upload";

export interface UploadResult {
  success: boolean;
  url?: string;
  publicUrl?: string;
  path?: string;
  key?: string;
  error?: string;
}

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

function getImageSize(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    Image.getSize(uri, (width, height) => resolve({ width, height }), reject);
  });
}

/**
 * Compresses an image to a max dimension and quality before upload.
 * Always outputs JPEG (handles HEIC/HEIF conversion too).
 */
export async function compressImage(
  uri: string,
  options: { maxDimension?: number; quality?: number } = {}
): Promise<string> {
  const { maxDimension = 1280, quality = 0.75 } = options;

  const { width, height } = await getImageSize(uri);

  let context = ImageManipulator.manipulate(uri);

  if (width > maxDimension || height > maxDimension) {
    context =
      width >= height
        ? context.resize({ width: maxDimension })
        : context.resize({ height: maxDimension });
  }

  const rendered = await context.renderAsync();
  const result = await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: quality,
  });

  return result.uri;
}

export async function uploadImageToStorage(
  imageUri: string,
  _bucket: string = "products",
  folder: string = "products"
): Promise<UploadResult> {
  try {
    const file = new File(imageUri);
    const exists = await file.exists;
    if (!exists) {
      return { success: false, error: "File does not exist at URI" };
    }

    const compressedUri = await compressImage(imageUri);

    const compressedFile = new File(compressedUri);
    if (compressedFile.size > MAX_FILE_SIZE_BYTES) {
      return { success: false, error: "File size must be less than 5MB" };
    }

    // Upload to S3 via presigned URL, serve via CloudFront.
    const { key, url } = await uploadToS3(compressedUri, folder);
    return { success: true, url, publicUrl: url, path: key, key };
  } catch (error) {
    console.error("Upload exception:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to upload image",
    };
  }
}

/**
 * Uploads multiple images to S3 storage.
 * Returns array of results for each image
 */
export async function uploadMultipleImages(
  imageUris: string[],
  bucket: string = "products",
  folder: string = "products"
): Promise<UploadResult[]> {
  if (!imageUris || imageUris.length === 0) {
    return [];
  }

  const results: UploadResult[] = [];

  for (const imageUri of imageUris) {
    const result = await uploadImageToStorage(imageUri, bucket, folder);
    results.push(result);

    if (!result.success) {
      console.error("Upload failed:", result.error);
    }
  }

  return results;
}

/**
 * Helper to extract successful URLs from upload results
 */
export function getSuccessfulUrls(results: UploadResult[]): string[] {
  return results
    .filter((result) => result.success && result.url)
    .map((result) => result.url!);
}
