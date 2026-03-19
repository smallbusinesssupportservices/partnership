import { validateRun, type Run } from "@agentarmy/shared";

export function processRunCreate(
  input: unknown,
  ctx?: { tenantId?: string }
): { ok: true; data: Run } | { ok: false; error: any } {
  const validation = validateRun(input);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  if (ctx?.tenantId && validation.data.tenantId !== ctx.tenantId) {
    return {
      ok: false,
      error: `tenantId mismatch: expected ${ctx.tenantId}, got ${validation.data.tenantId}`,
    };
  }

  return { ok: true, data: validation.data };
}
