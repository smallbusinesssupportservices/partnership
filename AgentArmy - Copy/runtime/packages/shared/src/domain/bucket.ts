import { z } from "zod";
import { IdSchema, IsoDateSchema, EntityMetaSchema } from "./common.js";

// Creative retest state schema
export const CreativeRetestStateSchema = z.object({
  status: z.enum(["idle", "awaiting_selection"]),
});

// Creative model lock schema (winner lock)
export const CreativeModelLockSchema = z.object({
  provider: z.string(),
  model: z.string(),
  choice: z.enum(["A", "B"]),
  chosenAt: IsoDateSchema,
});

export const BucketSchema = z
  .object({
    tenantId: IdSchema,
    businessProfileId: IdSchema.optional(),
    id: IdSchema,
    name: z.string().min(1),
    status: z.enum(["draft", "active", "archived"]),
    objective: z.string().optional(),
    // Retest/model-lock fields
    nextRetestAt: IsoDateSchema.nullable().optional(),
    creativeRetestState: CreativeRetestStateSchema.optional().default({ status: "idle" }),
    creativeModelLock: CreativeModelLockSchema.nullable().optional(),
  })
  .merge(EntityMetaSchema);

export type Bucket = z.infer<typeof BucketSchema>;

export function validateBucket(
  input: unknown
): { ok: true; data: Bucket } | { ok: false; error: any } {
  const result = BucketSchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  return { ok: false, error: result.error };
}
