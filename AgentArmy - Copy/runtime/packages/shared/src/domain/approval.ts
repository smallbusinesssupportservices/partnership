import { z } from "zod";
import { IdSchema, IsoDateSchema, EntityMetaSchema } from "./common.js";

export const ApprovalSchema = z
  .object({
    tenantId: IdSchema,
    id: IdSchema,
    bucketId: IdSchema,
    runId: IdSchema.optional(),
    status: z.enum(["pending", "approved", "rejected"]),
    requestedBy: IdSchema,
    decidedBy: IdSchema.optional(),
    decidedAt: IsoDateSchema.optional(),
    note: z.string().optional(),
  })
  .merge(EntityMetaSchema);

export type Approval = z.infer<typeof ApprovalSchema>;

export function validateApproval(
  input: unknown
): { ok: true; data: Approval } | { ok: false; error: any } {
  const result = ApprovalSchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  return { ok: false, error: result.error };
}
