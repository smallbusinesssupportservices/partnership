import { validateBucket, type Bucket } from "@agentarmy/shared";

export function processBucketCreate(
  input: unknown,
  ctx?: { tenantId?: string }
): { ok: true; data: Bucket } | { ok: false; error: any } {
  const validation = validateBucket(input);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  // Optional tenantId consistency check
  if (ctx?.tenantId && validation.data.tenantId !== ctx.tenantId) {
    return {
      ok: false,
      error: `tenantId mismatch: expected ${ctx.tenantId}, got ${validation.data.tenantId}`,
    };
  }

  return { ok: true, data: validation.data };
}
