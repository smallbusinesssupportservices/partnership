/**
 * Multi-platform content generation.
 * Generates tailored text content for each requested social platform.
 */

import type { BusinessProfile } from "@agentarmy/shared";
import { defaultRegistry } from "@agentarmy/providers";
import { Platform, platformSpecs } from "./platformSpecs.js";
import { buildEnrichedPrompt } from "./promptBuilder.js";

export interface GeneratePlatformContentParams {
  businessProfile: BusinessProfile;
  basePrompt: string;
  platforms: Platform[];
  providerKey: string;
  targetAudienceIndex?: number;
}

export interface PlatformContentItem {
  text: string;
  platform: Platform;
  providerKey: string;
  stub: boolean;
  /** Token usage from text generation (undefined if stub) */
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
  };
}

export interface PlatformContentResult {
  [platform: string]: PlatformContentItem;
}

export async function generatePlatformContent(
  params: GeneratePlatformContentParams
): Promise<PlatformContentResult> {
  const { businessProfile, basePrompt, platforms, providerKey, targetAudienceIndex } = params;

  // Get provider from registry
  const registry = defaultRegistry();
  const provider = registry.require(providerKey);

  const results: PlatformContentResult = {};

  for (const platform of platforms) {
    const spec = platformSpecs[platform];

    // Build platform-specific prompt with business context
    const platformPrompt = buildPlatformPrompt(basePrompt, spec);
    const enrichedPrompt = buildEnrichedPrompt({
      basePrompt: platformPrompt,
      businessProfile,
      targetAudienceIndex,
    });

    // Generate text
    const response = await provider.generateText({ prompt: enrichedPrompt });

    results[platform] = {
      text: response.text,
      platform,
      providerKey: response.providerKey,
      stub: response.stub,
      usage: response.stub
        ? undefined
        : {
            inputTokens: response.usage?.inputTokens,
            outputTokens: response.usage?.outputTokens,
          },
    };
  }

  return results;
}

/**
 * Build a platform-specific prompt incorporating platform guidelines.
 */
function buildPlatformPrompt(basePrompt: string, spec: typeof platformSpecs[Platform]): string {
  const sections: string[] = [];

  sections.push("=== PLATFORM REQUIREMENTS ===");
  sections.push(`Platform: ${spec.name}`);
  sections.push(`Target length: approximately ${spec.maxLength} words`);
  sections.push(`Tone: ${spec.tone}`);
  sections.push(`Hashtags: use ${spec.hashtagCount.min}-${spec.hashtagCount.max} hashtags`);
  sections.push(`Emoji usage: ${spec.emojiUsage}`);
  sections.push("");
  sections.push("=== PLATFORM GUIDELINES ===");
  sections.push(spec.guidelines);
  sections.push("");
  sections.push("=== CONTENT REQUEST ===");
  sections.push(basePrompt);

  return sections.join("\n");
}
