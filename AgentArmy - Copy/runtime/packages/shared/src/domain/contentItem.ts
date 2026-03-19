import { z } from "zod";
import { IdSchema, IsoDateSchema, EntityMetaSchema } from "./common.js";

// Extended status enum with "scheduled" as 5th status
// Workflow: generated → approved → scheduled → exported
export const ContentItemStatusSchema = z.enum([
  "generated", // AI created, awaiting review
  "approved", // Human approved, ready to schedule
  "rejected", // Human rejected
  "scheduled", // Approved and scheduled for publishing
  "exported", // Sent to Social Pilot
]);

export type ContentItemStatus = z.infer<typeof ContentItemStatusSchema>;

export const ContentItemSchema = z
  .object({
    id: IdSchema,
    tenantId: IdSchema,
    bucketId: IdSchema,
    businessProfileId: IdSchema.optional(), // Denormalized from bucket for efficient queries
    groupId: z.string().min(1), // Links related platform items
    platform: z.enum(["facebook", "instagram", "linkedin"]),
    status: ContentItemStatusSchema,
    inputPrompt: z.string(),
    postText: z.string(),
    imageUri: z.string().nullable(),
    providerKey: z.string(),
    model: z.string().optional(),
    scheduledFor: IsoDateSchema.nullable().optional(), // ISO date for calendar scheduling
  })
  .merge(EntityMetaSchema);

export type ContentItem = z.infer<typeof ContentItemSchema>;

export function validateContentItem(
  data: unknown
): { ok: true; data: ContentItem } | { ok: false; error: any } {
  const result = ContentItemSchema.safeParse(data);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  return { ok: false, error: result.error };
}
