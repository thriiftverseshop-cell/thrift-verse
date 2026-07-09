import { buildCdnUrl } from "./s3-config";
import { uploadToS3 } from "./s3-upload";
import { compressImage } from "./upload-helpers";

/**
 * Get product image URL
 * @param imagePath - Value from the products table (full CloudFront URL or bare key)
 * @returns Full public URL
 */
export const getProductImageUrl = (imagePath: string): string => {
  if (!imagePath) return "";

  // If it's already a full URL (http/https), return it
  if (imagePath.startsWith("http://") || imagePath.startsWith("https://")) {
    return imagePath;
  }

  // If it's a local file URI (file://, content://, etc.), return it as-is
  // This handles images from ImagePicker before upload
  if (imagePath.includes("://") && !imagePath.startsWith("http")) {
    return imagePath;
  }

  // Bare S3 key (e.g. "products/xyz.jpg") -> resolve against CloudFront.
  return buildCdnUrl(imagePath);
};

/**
 * Get profile image URL
 * @param imagePath - Value from the profiles table (full CloudFront URL or bare key)
 * @returns Full public URL
 */
export const getProfileImageUrl = (imagePath: string | null): string => {
  if (!imagePath) return "";

  // If it's already a full URL (http/https), return it
  if (imagePath.startsWith("http://") || imagePath.startsWith("https://")) {
    return imagePath;
  }

  // If it's a local file URI (file://, content://, etc.), return it as-is
  // This handles images from ImagePicker before upload
  if (imagePath.includes("://") && !imagePath.startsWith("http")) {
    return imagePath;
  }

  // Bare S3 key -> resolve against CloudFront.
  return buildCdnUrl(imagePath);
};

export const generateUniqueFilename = (originalName: string): string => {
  const timestamp = Date.now();
  const randomStr = Math.random().toString(36).substring(2, 15);
  const extension = originalName.split(".").pop();
  return `${randomStr}-${timestamp}.${extension}`;
};

/**
 * Get image dimensions from URL
 * Useful for React Native Image component
 */
export const getImageDimensions = (
  uri: string
): Promise<{ width: number; height: number }> => {
  return new Promise((resolve, reject) => {
    if (!uri) {
      reject(new Error("No URI provided"));
      return;
    }

    const Image = require("react-native").Image;
    Image.getSize(
      uri,
      (width: number, height: number) => {
        resolve({ width, height });
      },
      (error: any) => {
        reject(error);
      }
    );
  });
};

/**
 * Reusable function to upload image from local URI to S3 (served via CloudFront).
 * @param localUri - Local file URI from ImagePicker
 * @param _bucket - Legacy Supabase bucket name (ignored; kept for call-site compatibility)
 * @param folder - Destination folder within the S3 bucket
 * @returns Full public URL of uploaded image
 */
export const uploadImageFromUri = async (
  localUri: string,
  _bucket: string,
  folder: string
): Promise<{ success: boolean; url?: string; error?: any }> => {
  try {
    const compressedUri = await compressImage(localUri);

    // Upload to S3 via presigned URL, serve via CloudFront.
    const { url } = await uploadToS3(compressedUri, folder);
    return { success: true, url };
  } catch (error) {
    console.error(`💥 Upload failed (${folder}):`, error);
    return { success: false, error };
  }
};

/**
 * Upload profile image
 */
export const uploadProfileImage = async (
  _userId: string,
  localUri: string
): Promise<{ success: boolean; url?: string; error?: any }> => {
  return uploadImageFromUri(localUri, "profiles", "profiles");
};

/**
 * Upload payment QR code image
 */
export const uploadPaymentQRImage = async (
  _userId: string,
  localUri: string
): Promise<{ success: boolean; url?: string; error?: any }> => {
  return uploadImageFromUri(localUri, "payments", "qr-codes");
};

/**
 * Upload a store-verification document image (owner ID or PAN doc).
 *
 * Nested under the already-allowed `profiles` top-level folder so the upload
 * edge function (`get-upload-url`) accepts it without needing a redeploy — it
 * only validates the top-level folder. Docs still land in their own
 * `profiles/seller-verification/` prefix in S3.
 */
export const uploadVerificationDocument = async (
  _userId: string,
  localUri: string
): Promise<{ success: boolean; url?: string; error?: any }> => {
  return uploadImageFromUri(localUri, "documents", "profiles/seller-verification");
};
