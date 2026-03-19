import type { Bucket } from "@agentarmy/shared";

export type RetestNoopResult = {
  action: "noop";
  reason: string;
};

export type RetestStartResult = {
  action: "start_retest";
  bucketPatch: {
    creativeRetestState: { status: "awaiting_selection" };
  };
  sideEffects: readonly string[];
};

export type RetestPlanResult = RetestNoopResult | RetestStartResult;

export function processCreativeRetestStart(
  input: Bucket,
  ctx?: { now?: Date | string }
): { ok: true; data: RetestPlanResult } {
  // Parse and validate "now"
  const nowDate = ctx?.now ? new Date(ctx.now) : new Date();
  if (isNaN(nowDate.getTime())) {
    return {
      ok: true,
      data: { action: "noop", reason: "invalid now date provided" },
    };
  }

  // Check: nextRetestAt must be set
  if (!input.nextRetestAt) {
    return {
      ok: true,
      data: { action: "noop", reason: "nextRetestAt not set" },
    };
  }

  // Parse and validate nextRetestAt
  const nextRetestDate = new Date(input.nextRetestAt);
  if (isNaN(nextRetestDate.getTime())) {
    return {
      ok: true,
      data: { action: "noop", reason: "nextRetestAt is not a valid date" },
    };
  }

  // Check: nextRetestAt <= now
  if (nextRetestDate > nowDate) {
    return {
      ok: true,
      data: { action: "noop", reason: "nextRetestAt is in the future" },
    };
  }

  // Check: creativeRetestState.status must be "idle"
  if (input.creativeRetestState?.status !== "idle") {
    return {
      ok: true,
      data: {
        action: "noop",
        reason: `creativeRetestState.status is not idle (got: ${input.creativeRetestState?.status ?? "undefined"})`,
      },
    };
  }

  // Eligible: return start_retest plan
  // MUST NOT update nextRetestAt (per spec)
  return {
    ok: true,
    data: {
      action: "start_retest",
      bucketPatch: {
        creativeRetestState: { status: "awaiting_selection" },
      },
      sideEffects: ["generate_ab", "validate", "create_approval"] as const,
    },
  };
}
