import { z } from "zod";
import { IdSchema, IsoDateSchema, EntityMetaSchema } from "./common.js";

export const RunSchema = z
  .object({
    tenantId: IdSchema,
    bucketId: IdSchema,
    id: IdSchema,
    status: z.enum(["queued", "running", "succeeded", "failed", "canceled"]),
    startedAt: IsoDateSchema.optional(),
    endedAt: IsoDateSchema.optional(),
  })
  .merge(EntityMetaSchema);

export type Run = z.infer<typeof RunSchema>;

export function validateRun(
  input: unknown
): { ok: true; data: Run } | { ok: false; error: any } {
  const result = RunSchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  return { ok: false, error: result.error };
}
