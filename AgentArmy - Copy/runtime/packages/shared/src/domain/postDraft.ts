import { z } from "zod";
import { IdSchema, EntityMetaSchema } from "./common.js";

/**
 * PostDraft entity - a text draft ready for publishing to social platforms.
 * Stored under: tenants/{tenantId}/buckets/{bucketId}/runs/{runId}/postDrafts/{postDraftId}
 */
export const PostDraftSchema = z
  .object({
    id: IdSchema,
    tenantId: IdSchema,
    bucketId: IdSchema,
    runId: IdSchema,
    /** Text content to post */
    text: z.string().min(1),
    /** ISO datetime when published (set after successful publish) */
    publishedAt: z.string().datetime().optional(),
    /** Result of successful publish (inline, no separate schema) */
    publishResult: z
      .object({
        platformKey: z.string().min(1),
        authorType: z.enum(["organization", "member"]),
        organizationUrn: z.string().min(1).optional(),
        authorUrn: z.string().min(1).optional(),
        remotePostUrn: z.string().min(1),
        postedAt: z.string().datetime(),
        /** Platform-specific metadata (e.g., pageId for Facebook) */
        meta: z.record(z.string(), z.unknown()).optional(),
      })
      .optional(),
    /** Error message if publish failed */
    publishError: z.string().optional(),
  })
  .merge(EntityMetaSchema);

export type PostDraft = z.infer<typeof PostDraftSchema>;

export function validatePostDraft(
  input: unknown
): { ok: true; data: PostDraft } | { ok: false; error: any } {
  const result = PostDraftSchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  return { ok: false, error: result.error };
}
