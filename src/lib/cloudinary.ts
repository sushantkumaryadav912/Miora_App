/**
 * Cloudinary unsigned upload & delivery helper for React Native / Expo / Web.
 *
 * Uses only client-safe configuration (no API secret ever ships in the app):
 *   - EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME
 *   - EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET (unsigned preset configured in Cloudinary Console)
 *
 * Recommended preset settings in Cloudinary Console → Settings → Upload → Upload presets:
 *   - Signing mode: Unsigned
 *   - Asset folder: miora/avatars (Dynamic folder mode)
 *   - Allowed formats: jpg, jpeg, png, webp
 */
import { Platform } from 'react-native';

const getEnv = (key: string): string => {
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return process.env[key]!;
  }
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key]) {
    return import.meta.env[key] as string;
  }
  return '';
};

export function getCloudinaryConfig(): { cloudName: string; uploadPreset: string } {
  const cloudName =
    process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME || getEnv('EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME');
  const uploadPreset =
    process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET || getEnv('EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET');
  return { cloudName, uploadPreset };
}

export type CloudinaryUploadResult = {
  secureUrl: string;
  publicId: string;
};

/**
 * Builds a face-centered, auto-format, auto-quality Cloudinary avatar delivery URL.
 * Example: .../upload/c_thumb,g_face,h_200,w_200/f_auto/q_auto/v123/miora/avatars/user.jpg
 */
export function buildCloudinaryAvatarUrl(secureUrl: string, size = 200): string {
  if (!secureUrl.includes('res.cloudinary.com') || !secureUrl.includes('/image/upload/')) {
    return secureUrl;
  }
  const transform = `c_thumb,g_face,h_${size},w_${size}/f_auto/q_auto`;
  // Avoid duplicating transforms if already present
  if (secureUrl.includes('/f_auto/q_auto/')) {
    return secureUrl;
  }
  // Remove file extension when using f_auto so Cloudinary negotiates optimal format cleanly
  const [base, rest] = secureUrl.split('/image/upload/');
  const withoutExt = rest.replace(/\.(jpg|jpeg|png|webp|gif|heic)$/i, '');
  return `${base}/image/upload/${transform}/${withoutExt}`;
}

async function uriToDataUrl(uri: string): Promise<string> {
  if (uri.startsWith('data:image/')) {
    return uri;
  }
  const response = await fetch(uri);
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image data'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read selected image'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Uploads an image (local URI, content URI, blob URL, or data URI) to Cloudinary
 * using an unsigned upload preset with explicit `resource_type: 'image'`.
 */
export async function uploadImageToCloudinary(
  fileUri: string,
  options?: {
    publicIdPrefix?: string;
    assetFolder?: string;
  }
): Promise<CloudinaryUploadResult> {
  const { cloudName, uploadPreset } = getCloudinaryConfig();

  if (!cloudName || !uploadPreset) {
    throw new Error(
      'Missing Cloudinary configuration. Set EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME and EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET in your .env file.'
    );
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;
  const formData = new FormData();

  if (Platform.OS === 'web') {
    const response = await fetch(fileUri);
    const blob = await response.blob();
    formData.append('file', blob, 'avatar.jpg');
  } else {
    // Expo SDK 58 / RN 0.88 fetch rejects { uri, type, name } FormData parts;
    // passing a data URI string works reliably across native and Cloudinary REST API.
    const dataUrl = await uriToDataUrl(fileUri);
    formData.append('file', dataUrl);
  }

  // Only allow-listed unsigned upload parameters are sent in the request
  formData.append('upload_preset', uploadPreset);
  if (options?.assetFolder) {
    formData.append('asset_folder', options.assetFolder);
  }
  if (options?.publicIdPrefix) {
    // Unsigned uploads force overwrite:false, so include a timestamp suffix to avoid stale repeats
    const safePrefix = options.publicIdPrefix.replace(/[^a-zA-Z0-9_-]/g, '');
    formData.append('public_id', `${safePrefix}-${Date.now()}`);
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Cloudinary upload failed (HTTP ${res.status})`);
  }

  return {
    secureUrl: data.secure_url as string,
    publicId: data.public_id as string,
  };
}
