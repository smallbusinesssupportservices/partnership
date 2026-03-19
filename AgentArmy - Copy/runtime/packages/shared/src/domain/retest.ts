import { z } from "zod";
import { IdSchema, EntityMetaSchema } from "./common.js";

export const RetestSchema = z
  .object({
    tenantId: IdSchema,
    bucketId: IdSchema,
    id: IdSchema,
    status: z.enum(["idle", "awaiting_selection", "completed", "canceled"]).default("idle"),
  })
  .merge(EntityMetaSchema);

export type Retest = z.infer<typeof RetestSchema>;

export function validateRetest(
  input: unknown
): { ok: true; data: Retest } | { ok: false; error: any } {
  const result = RetestSchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  return { ok: false, error: result.error };
}
