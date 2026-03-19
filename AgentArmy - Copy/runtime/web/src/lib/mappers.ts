import type { CreativeVariant, UiVariant } from '@/api/types';
import { assets } from '@/api/endpoints';

/**
 * Converts a CreativeVariant to a UI-safe version.
 * CRITICAL: This strips provider/model names to prevent UI exposure.
 */
export function toUiVariant(variant: CreativeVariant): UiVariant {
  return {
    option: variant.option,
    postText: variant.postText,
    imageUrl: variant.assets[0]?.uri,
    platform: variant.platformKey,
  };
}

/**
 * Gets a display-ready image URL from a GCS URI by fetching a signed URL.
 * Returns undefined if the URI is missing or signing fails.
 */
export async function getImageDisplayUrl(
  gcsUri?: string
): Promise<string | undefined> {
  if (!gcsUri) return undefined;

  try {
    const { data } = await assets.getSignedUrl(gcsUri);
    if (data.ok) {
      return data.url;
    }
    console.error('Failed to get signed URL:', data.error);
    return undefined;
  } catch (error) {
    console.error('Failed to get signed URL:', error);
    return undefined;
  }
}
