import type { BusinessProfile } from "@agentarmy/shared";

export interface BuildEnrichedPromptParams {
  basePrompt: string;
  businessProfile?: BusinessProfile;
  targetAudienceIndex?: number;
}

export function buildEnrichedPrompt(params: BuildEnrichedPromptParams): string {
  const { basePrompt, businessProfile, targetAudienceIndex } = params;

  // If no business profile, return base prompt unchanged
  if (!businessProfile) {
    return basePrompt;
  }

  const sections: string[] = [];

  // Business context section
  sections.push("=== BUSINESS CONTEXT ===");
  sections.push(`Business Name: ${businessProfile.name}`);
  if (businessProfile.industry) {
    sections.push(`Industry: ${businessProfile.industry}`);
  }
  if (businessProfile.description) {
    sections.push(`Description: ${businessProfile.description}`);
  }

  // Brand voice guidelines
  if (businessProfile.brandVoice) {
    const { traits, avoid, tone } = businessProfile.brandVoice;
    if (traits?.length || avoid?.length || tone) {
      sections.push("");
      sections.push("=== BRAND VOICE GUIDELINES ===");
      if (tone) {
        sections.push(`Tone: ${tone}`);
      }
      if (traits?.length) {
        sections.push(`Traits to embody: ${traits.join(", ")}`);
      }
      if (avoid?.length) {
        sections.push(`Things to avoid: ${avoid.join(", ")}`);
      }
    }
  }

  // Target audience (if index specified and valid)
  if (
    targetAudienceIndex !== undefined &&
    businessProfile.targetAudiences &&
    targetAudienceIndex >= 0 &&
    targetAudienceIndex < businessProfile.targetAudiences.length
  ) {
    const audience = businessProfile.targetAudiences[targetAudienceIndex];
    if (audience) {
      sections.push("");
      sections.push("=== TARGET AUDIENCE ===");
      sections.push(`Audience: ${audience.name}`);
      if (audience.description) {
        sections.push(`Description: ${audience.description}`);
      }
    }
  }

  // Grounding instruction
  sections.push("");
  sections.push("=== IMPORTANT ===");
  sections.push("Use ONLY the business information provided above. Do not invent facts about the business.");

  // Base prompt as task
  sections.push("");
  sections.push("=== TASK ===");
  sections.push(basePrompt);

  return sections.join("\n");
}
