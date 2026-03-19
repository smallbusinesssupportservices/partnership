import { z } from "zod";
import { IdSchema, EntityMetaSchema } from "./common.js";

// A/B option enum
export const CreativeOptionSchema = z.enum(["A", "B"]);
export type CreativeOption = z.infer<typeof CreativeOptionSchema>;

// Provider key (e.g. "google", "openai") - extensible via string
export const ProviderKeySchema = z.string().min(1);
export type ProviderKey = z.infer<typeof ProviderKeySchema>;

// Platform key (e.g. "facebook", "linkedin") - extensible via string
export const PlatformKeySchema = z.string().min(1);
export type PlatformKey = z.infer<typeof PlatformKeySchema>;

// Media kind (text lives as postText string, not in assets)
export const MediaKindSchema = z.enum(["image", "video"]);
export type MediaKind = z.infer<typeof MediaKindSchema>;

// Content Item Status - MOVED to contentItem.ts
// Import from there: import { ContentItemStatusSchema } from "./contentItem.js";

// Asset reference (metadata + URI only, NO bytes)
export const CreativeAssetRefSchema = z.object({
  id: IdSchema,
  kind: MediaKindSchema,
  uri: z.string().min(1),
  mimeType: z.string().min(1).optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  durationSec: z.number().positive().optional(),
  sizeBytes: z.number().int().nonnegative().optional(),
  sha256: z.string().min(1).optional(),
});
export type CreativeAssetRef = z.infer<typeof CreativeAssetRefSchema>;

// Creative variant entity (stored under retest)
export const CreativeVariantSchema = z
  .object({
    id: IdSchema,
    tenantId: IdSchema,
    bucketId: IdSchema,
    retestId: IdSchema,
    option: CreativeOptionSchema,
    providerKey: ProviderKeySchema,
    model: z.string().min(1),
    platformKey: PlatformKeySchema,
    inputPrompt: z.string().min(1),
    postText: z.string().min(1).optional(),
    assets: z.array(CreativeAssetRefSchema).default([]),
  })
  .merge(EntityMetaSchema);

export type CreativeVariant = z.infer<typeof CreativeVariantSchema>;

export function validateCreativeVariant(
  input: unknown
): { ok: true; data: CreativeVariant } | { ok: false; error: any } {
  const result = CreativeVariantSchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  return { ok: false, error: result.error };
}
