import { z } from "zod";

export const EchoSchema = z.object({
  message: z.string().min(1).max(1000),
});

export type Echo = z.infer<typeof EchoSchema>;

export function validateEcho(
  input: unknown
): { ok: true; data: Echo } | { ok: false; error: any } {
  const result = EchoSchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  return { ok: false, error: result.error };
}

// Domain exports
export * from "./domain/common.js";
export * from "./domain/tenant.js";
export * from "./domain/bucket.js";
export * from "./domain/run.js";
export * from "./domain/approval.js";
export * from "./domain/retest.js";
export * from "./domain/runEvent.js";
export * from "./domain/creativeVariant.js";
export * from "./domain/postDraft.js";
export * from "./domain/businessProfile.js";
export * from "./domain/contentItem.js";
