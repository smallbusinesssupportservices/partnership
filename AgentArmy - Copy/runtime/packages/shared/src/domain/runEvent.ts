import { z } from "zod";
import { IdSchema, IsoDateSchema } from "./common.js";

export const RunEventSchema = z.object({
  id: IdSchema,
  tenantId: IdSchema,
  bucketId: IdSchema,
  runId: IdSchema,
  type: z.string().min(1),
  at: IsoDateSchema,
  data: z.unknown().optional(),
});

export type RunEvent = z.infer<typeof RunEventSchema>;

export function validateRunEvent(
  input: unknown
): { ok: true; data: RunEvent } | { ok: false; error: any } {
  const result = RunEventSchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  return { ok: false, error: result.error };
}
