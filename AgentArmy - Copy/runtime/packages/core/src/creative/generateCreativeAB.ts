/**
 * A/B Creative Generation Orchestration
 * Milestone 7C: Generate two creative variants (A + B) using stub providers,
 * persist to Firestore, and emit RunEvents.
 */

import crypto from "node:crypto";
import {
  initFirebase,
  getFirestore,
  abTestCreativeDocPath,
  runEventDocPath,
} from "@agentarmy/firebase";
import { defaultRegistry } from "@agentarmy/providers";
import type { CreativeVariant, BusinessProfile } from "@agentarmy/shared";
import { buildEnrichedPrompt } from "./promptBuilder.js";
import { platformSpecs, type Platform } from "./platformSpecs.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface GenerateCreativeABParams {
  tenantId: string;
  bucketId: string;
  retestId: string;
  runId?: string; // optional - only write RunEvents when provided
  platformKey: string; // e.g. "linkedin"
  providerKeyA: string; // e.g. "google"
  providerKeyB: string; // e.g. "openai"
  modelA?: string;
  modelB?: string;
  inputPrompt: string; // user intent / seed
  businessProfile?: BusinessProfile; // optional business context for prompt enrichment
  targetAudienceIndex?: number; // optional index into businessProfile.targetAudiences
}

/** Usage metadata for a single variant generation */
export interface VariantUsage {
  providerKey: string;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
}

export interface GenerateCreativeABResult {
  variantA: CreativeVariant;
  variantB: CreativeVariant;
  /** Token usage from Variant A text generation (undefined if stub) */
  usageA?: VariantUsage;
  /** Token usage from Variant B text generation (undefined if stub) */
  usageB?: VariantUsage;
}

// ---------------------------------------------------------------------------
// Internal Helpers
// ---------------------------------------------------------------------------

/**
 * Write a RunEvent to Firestore (if db + runId available).
 * Never throws - logs and returns silently on failure.
 */
async function writeRunEvent(
  db: FirebaseFirestore.Firestore | null,
  params: { tenantId: string; bucketId: string; runId?: string },
  type: string,
  data: Record<string, unknown>
): Promise<void> {
  if (!db || !params.runId) {
    return;
  }

  const eventId = `evt_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  const event = {
    id: eventId,
    tenantId: params.tenantId,
    bucketId: params.bucketId,
    runId: params.runId,
    type,
    at: now,
    data,
  };

  try {
    const path = runEventDocPath(
      params.tenantId,
      params.bucketId,
      params.runId,
      eventId
    );
    await db.doc(path).set(event);
  } catch (err) {
    // Never crash - just log
    console.warn(`[generateCreativeAB] Failed to write event ${type}:`, err);
  }
}

/**
 * Build a CreativeVariant object.
 */
function buildVariant(
  params: GenerateCreativeABParams,
  option: "A" | "B",
  variantId: string,
  providerKey: string,
  model: string,
  postText: string,
  now: string
): CreativeVariant {
  return {
    id: variantId,
    tenantId: params.tenantId,
    bucketId: params.bucketId,
    retestId: params.retestId,
    option,
    providerKey,
    model,
    platformKey: params.platformKey,
    inputPrompt: params.inputPrompt,
    postText,
    assets: [], // empty for 7C
    createdAt: now,
    updatedAt: now,
  };
}

// ---------------------------------------------------------------------------
// Main Function
// ---------------------------------------------------------------------------

/**
 * Generate A/B creative variants.
 *
 * Flow:
 * 1. Initialize Firebase (never crash)
 * 2. Get providers from registry
 * 3. Emit creative.briefed event (if runId + Firestore)
 * 4. Generate Variant A text + emit event
 * 5. Generate Variant B text + emit event
 * 6. Persist variants to Firestore (if available)
 * 7. Emit creative.assets.stored event
 * 8. Return both variants
 */
export async function generateCreativeAB(
  params: GenerateCreativeABParams
): Promise<GenerateCreativeABResult> {
  const {
    tenantId,
    bucketId,
    retestId,
    runId,
    inputPrompt,
    platformKey,
    businessProfile,
    targetAudienceIndex,
  } = params;

  // Build enriched prompt with business context (if provided)
  const enrichedPrompt = buildEnrichedPrompt({
    basePrompt: inputPrompt,
    businessProfile,
    targetAudienceIndex,
  });

  // Wrap with platform instructions to ensure single post output
  const spec = platformSpecs[platformKey as Platform];
  const platformPrompt = spec
    ? `=== PLATFORM REQUIREMENTS ===
Platform: ${spec.name}
Target length: approximately ${spec.maxLength} words
Tone: ${spec.tone}
Hashtags: use ${spec.hashtagCount.min}-${spec.hashtagCount.max} hashtags
Emoji usage: ${spec.emojiUsage}

=== PLATFORM GUIDELINES ===
${spec.guidelines}

=== IMPORTANT ===
Write exactly ONE post. Do not provide multiple options.

${enrichedPrompt}`
    : `=== IMPORTANT ===
Write exactly ONE post. Do not provide multiple options.

${enrichedPrompt}`;

  // 1. Initialize Firebase (never crash)
  initFirebase();
  const db = getFirestore();

  const eventContext = { tenantId, bucketId, runId };
  const now = new Date().toISOString();

  // 2. Get providers from registry
  const registry = defaultRegistry();
  const providerA = registry.require(params.providerKeyA);
  const providerB = registry.require(params.providerKeyB);

  // 3. Emit creative.briefed event
  await writeRunEvent(db, eventContext, "creative.briefed", {
    retestId,
    platformKey,
    inputPrompt,
  });

  // 4. Generate Variant A
  const responseA = await providerA.generateText({
    prompt: platformPrompt,
    model: params.modelA,
  });

  await writeRunEvent(db, eventContext, "creative.variant.generated", {
    retestId,
    variantId: "var_A",
    option: "A",
    providerKey: responseA.providerKey,
    model: responseA.model,
    stub: responseA.stub,
  });

  // 5. Generate Variant B
  const responseB = await providerB.generateText({
    prompt: platformPrompt,
    model: params.modelB,
  });

  await writeRunEvent(db, eventContext, "creative.variant.generated", {
    retestId,
    variantId: "var_B",
    option: "B",
    providerKey: responseB.providerKey,
    model: responseB.model,
    stub: responseB.stub,
  });

  // 6. Build CreativeVariant objects
  const variantA = buildVariant(
    params,
    "A",
    "var_A",
    responseA.providerKey,
    responseA.model,
    responseA.text,
    now
  );

  const variantB = buildVariant(
    params,
    "B",
    "var_B",
    responseB.providerKey,
    responseB.model,
    responseB.text,
    now
  );

  // 7. Persist variants to Firestore (if available)
  if (db) {
    try {
      const pathA = abTestCreativeDocPath(tenantId, bucketId, retestId, "var_A");
      const pathB = abTestCreativeDocPath(tenantId, bucketId, retestId, "var_B");

      const batch = db.batch();
      batch.set(db.doc(pathA), variantA);
      batch.set(db.doc(pathB), variantB);
      await batch.commit();
    } catch (err) {
      // Never crash - just log
      console.warn("[generateCreativeAB] Failed to persist variants:", err);
    }
  }

  // 8. Emit creative.assets.stored event
  await writeRunEvent(db, eventContext, "creative.assets.stored", {
    retestId,
    variantIds: ["var_A", "var_B"],
  });

  // 9. Return both variants with usage data
  return {
    variantA,
    variantB,
    usageA: responseA.stub
      ? undefined
      : {
          providerKey: responseA.providerKey,
          model: responseA.model,
          inputTokens: responseA.usage?.inputTokens,
          outputTokens: responseA.usage?.outputTokens,
        },
    usageB: responseB.stub
      ? undefined
      : {
          providerKey: responseB.providerKey,
          model: responseB.model,
          inputTokens: responseB.usage?.inputTokens,
          outputTokens: responseB.usage?.outputTokens,
        },
  };
}
