/**
 * Lightweight A/B content generator for review.
 * Generates text + image with both OpenAI and Google providers.
 * No Firestore dependency - returns raw data for HTML review page.
 */

import type { BusinessProfile } from "@agentarmy/shared";
import { defaultRegistry, PROVIDER_OPENAI, PROVIDER_GOOGLE } from "@agentarmy/providers";
import { buildEnrichedPrompt } from "./promptBuilder.js";
import { platformSpecs } from "./platformSpecs.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ABReviewParams {
  businessProfile: BusinessProfile;
  basePrompt: string;
  imagePrompt?: string;
  targetAudienceIndex?: number;
}

export interface ABVariant {
  providerKey: string;
  text: string;
  imageBytes: Uint8Array;
  imageMimeType: string;
  stub: boolean;
}

export interface ABReviewResult {
  variantA: ABVariant; // OpenAI
  variantB: ABVariant; // Google
}

// ---------------------------------------------------------------------------
// Main Function
// ---------------------------------------------------------------------------

/**
 * Generate A/B content variants for review.
 *
 * Flow:
 * 1. Build enriched prompt with business context
 * 2. Get providers from registry
 * 3. Generate text with both providers (in parallel)
 * 4. Generate images with both providers (in parallel)
 * 5. Return both variants
 */
export async function generateABReview(params: ABReviewParams): Promise<ABReviewResult> {
  const { businessProfile, basePrompt, imagePrompt, targetAudienceIndex } = params;

  // Build enriched prompt with business context
  const enrichedPrompt = buildEnrichedPrompt({
    basePrompt,
    businessProfile,
    targetAudienceIndex,
  });

  // Wrap with Facebook platform instructions to ensure single post output
  const facebookSpec = platformSpecs.facebook;
  const platformPrompt = `=== PLATFORM REQUIREMENTS ===
Platform: ${facebookSpec.name}
Target length: approximately ${facebookSpec.maxLength} words
Tone: ${facebookSpec.tone}
Hashtags: use ${facebookSpec.hashtagCount.min}-${facebookSpec.hashtagCount.max} hashtags
Emoji usage: ${facebookSpec.emojiUsage}

=== PLATFORM GUIDELINES ===
${facebookSpec.guidelines}

=== IMPORTANT ===
Write exactly ONE post. Do not provide multiple options.

${enrichedPrompt}`;

  // Get providers from registry
  const registry = defaultRegistry();
  const openaiProvider = registry.require(PROVIDER_OPENAI);
  const googleProvider = registry.require(PROVIDER_GOOGLE);

  // Generate text with both providers (in parallel)
  const [textA, textB] = await Promise.all([
    openaiProvider.generateText({ prompt: platformPrompt }),
    googleProvider.generateText({ prompt: platformPrompt }),
  ]);

  // Build image prompt (use provided or derive from base prompt)
  const finalImagePrompt = imagePrompt ?? basePrompt;

  // Generate images with both providers (in parallel)
  const [imageA, imageB] = await Promise.all([
    openaiProvider.generateImage({ prompt: finalImagePrompt }),
    googleProvider.generateImage({ prompt: finalImagePrompt }),
  ]);

  return {
    variantA: {
      providerKey: PROVIDER_OPENAI,
      text: textA.text,
      imageBytes: imageA.bytes ?? new Uint8Array(),
      imageMimeType: imageA.asset.mimeType ?? "image/png",
      stub: textA.stub || imageA.stub,
    },
    variantB: {
      providerKey: PROVIDER_GOOGLE,
      text: textB.text,
      imageBytes: imageB.bytes ?? new Uint8Array(),
      imageMimeType: imageB.asset.mimeType ?? "image/png",
      stub: textB.stub || imageB.stub,
    },
  };
}
