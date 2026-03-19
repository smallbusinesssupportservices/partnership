import { validateEcho, type Echo } from "@agentarmy/shared";

export function processEcho(
  input: unknown
): { ok: true; echo: string } | { ok: false; error: any } {
  const validation = validateEcho(input);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }
  return { ok: true, echo: validation.data.message };
}

// Bucket processing
export * from "./bucket.js";

// Run processing
export * from "./run.js";

// Retest planning
export * from "./retest.js";

// Creative generation
export * from "./creative/generateCreativeAB.js";

// Creative selection
export * from "./creative/selectCreativeWinner.js";

// Creative image asset generation
export * from "./creative/generateCreativeImageAsset.js";

// Creative video asset generation
export * from "./creative/generateCreativeVideoAsset.js";

// Platform specifications
export * from "./creative/platformSpecs.js";

// Multi-platform content generation
export * from "./creative/generatePlatformContent.js";

// A/B content generation for review
export * from "./creative/generateABReview.js";

// A/B review HTML builder
export * from "./creative/buildReviewHTML.js";

// Multi-platform review HTML builder
export * from "./creative/buildMultiPlatformReviewHTML.js";

// Image prompt enrichment
export * from "./creative/imagePromptBuilder.js";

// Text prompt enrichment
export * from "./creative/promptBuilder.js";

// Post publishing
export * from "./publish/publishPostDraft.js";

// Pricing and usage tracking
export * from "./pricing.js";

// CSV export for social media platforms
export * from "./export/csvExporter.js";
