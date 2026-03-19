import type { BusinessProfile } from "@agentarmy/shared";

export interface BuildEnrichedImagePromptParams {
  basePrompt: string;
  businessProfile?: BusinessProfile;
}

export function buildEnrichedImagePrompt(params: BuildEnrichedImagePromptParams): string {
  const { basePrompt, businessProfile } = params;

  // If no business profile, return base prompt unchanged
  if (!businessProfile) {
    return basePrompt;
  }

  const sections: string[] = [];

  // Business context section
  sections.push("=== IMAGE CONTEXT ===");
  sections.push(`Business: ${businessProfile.name}`);
  if (businessProfile.industry) {
    sections.push(`Industry: ${businessProfile.industry}`);
  }

  // Visual brand guidelines
  const visual = businessProfile.visualBrandGuidelines;
  if (visual) {
    const hasColors = visual.primaryColor || visual.secondaryColor || visual.accentColors?.length;
    const hasStyle = visual.visualStyle || visual.photographyStyle;
    const hasContent = visual.mustInclude?.length || visual.mustAvoid?.length;

    if (hasColors || hasStyle || hasContent) {
      sections.push("");
      sections.push("=== VISUAL BRAND GUIDELINES ===");

      // Color palette
      if (visual.primaryColor) {
        let colorLine = `Primary color: ${visual.primaryColor}`;
        if (visual.secondaryColor) {
          colorLine += `, Secondary: ${visual.secondaryColor}`;
        }
        sections.push(colorLine);
      }
      if (visual.accentColors?.length) {
        sections.push(`Accent colors: ${visual.accentColors.join(", ")}`);
      }

      // Style preferences
      if (visual.visualStyle) {
        sections.push(`Visual style: ${visual.visualStyle}`);
      }
      if (visual.photographyStyle) {
        sections.push(`Photography style: ${visual.photographyStyle}`);
      }

      // Content guidelines
      if (visual.mustInclude?.length) {
        sections.push(`Must include: ${visual.mustInclude.join(", ")}`);
      }
      if (visual.mustAvoid?.length) {
        sections.push(`Avoid: ${visual.mustAvoid.join(", ")}`);
      }
    }
  }

  // Grounding instruction
  sections.push("");
  sections.push("=== IMPORTANT ===");
  sections.push("Generate an image that aligns with the brand guidelines above.");

  // Base prompt as task
  sections.push("");
  sections.push("=== IMAGE REQUEST ===");
  sections.push(basePrompt);

  return sections.join("\n");
}
