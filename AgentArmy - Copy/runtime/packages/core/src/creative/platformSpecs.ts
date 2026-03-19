/**
 * Platform-specific content generation specifications.
 * Used by prompt builder to tailor content per social platform.
 */

export interface PlatformSpec {
  name: string;
  maxLength: number;
  tone: string;
  hashtagCount: { min: number; max: number };
  emojiUsage: "none" | "light" | "heavy";
  guidelines: string;
}

export const platformSpecs = {
  facebook: {
    name: "Facebook",
    maxLength: 250,
    tone: "conversational",
    hashtagCount: { min: 0, max: 3 },
    emojiUsage: "light",
    guidelines: "Write in a friendly, conversational tone. Focus on storytelling and engagement. Keep posts scannable with short paragraphs.",
  },
  instagram: {
    name: "Instagram",
    maxLength: 150,
    tone: "casual",
    hashtagCount: { min: 5, max: 15 },
    emojiUsage: "heavy",
    guidelines: "Lead with a hook. Use emojis to break up text. Include a call-to-action. Hashtags go at the end.",
  },
  linkedin: {
    name: "LinkedIn",
    maxLength: 300,
    tone: "professional",
    hashtagCount: { min: 3, max: 5 },
    emojiUsage: "none",
    guidelines: "Write in a professional but approachable tone. Focus on insights and value. Use line breaks for readability.",
  },
} as const satisfies Record<string, PlatformSpec>;

export type Platform = keyof typeof platformSpecs;
