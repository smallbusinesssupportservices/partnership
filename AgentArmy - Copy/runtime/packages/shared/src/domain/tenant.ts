import { z } from "zod";
import { IdSchema, EntityMetaSchema } from "./common.js";

export const TenantSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(1),
    slug: z.string().min(1).optional(),
    status: z.enum(["active", "disabled"]),
  })
  .merge(EntityMetaSchema);

export type Tenant = z.infer<typeof TenantSchema>;

export function validateTenant(
  input: unknown
): { ok: true; data: Tenant } | { ok: false; error: any } {
  const result = TenantSchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  return { ok: false, error: result.error };
}
