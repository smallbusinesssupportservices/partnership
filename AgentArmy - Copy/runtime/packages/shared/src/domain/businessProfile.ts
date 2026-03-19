import { z } from "zod";
import { IdSchema, EntityMetaSchema } from "./common.js";

export const BrandVoiceSchema = z.object({
  traits: z.array(z.string()).optional(),
  avoid: z.array(z.string()).optional(),
  tone: z.string().optional(),
});

export const TargetAudienceSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
});

export const VisualBrandGuidelinesSchema = z.object({
  // Color Palette
  primaryColor: z.string().optional(),
  secondaryColor: z.string().optional(),
  accentColors: z.array(z.string()).optional(),

  // Style Preferences
  visualStyle: z.enum([
    "professional",
    "playful",
    "modern",
    "classic",
    "edgy",
    "elegant"
  ]).optional(),

  photographyStyle: z.enum([
    "lifestyle",
    "product",
    "illustration",
    "abstract",
    "mixed"
  ]).optional(),

  // Content Guidelines
  mustInclude: z.array(z.string()).optional(),
  mustAvoid: z.array(z.string()).optional(),
});

export const BusinessProfileSchema = z
  .object({
    id: IdSchema,
    tenantId: IdSchema,
    name: z.string().min(1),
    industry: z.string().optional(),
    description: z.string().optional(),
    brandVoice: BrandVoiceSchema.optional(),
    targetAudiences: z.array(TargetAudienceSchema).optional(),
    socialHandles: z.record(z.string(), z.string()).optional(),
    visualBrandGuidelines: VisualBrandGuidelinesSchema.optional(),
    status: z.enum(["active", "archived"]).default("active"),
  })
  .merge(EntityMetaSchema);

export type BrandVoice = z.infer<typeof BrandVoiceSchema>;
export type TargetAudience = z.infer<typeof TargetAudienceSchema>;
export type VisualBrandGuidelines = z.infer<typeof VisualBrandGuidelinesSchema>;
export type BusinessProfile = z.infer<typeof BusinessProfileSchema>;

export function validateBusinessProfile(
  input: unknown
): { ok: true; data: BusinessProfile } | { ok: false; error: any } {
  const result = BusinessProfileSchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  return { ok: false, error: result.error };
}
