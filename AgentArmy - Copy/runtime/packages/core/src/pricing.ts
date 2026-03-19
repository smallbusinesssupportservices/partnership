/**
 * AI Provider Pricing Configuration and Cost Calculation
 * Prices as of February 2026
 *
 * These are ESTIMATES based on standard API pricing.
 * Actual costs may vary based on account tier, volume discounts, etc.
 */

// ---------------------------------------------------------------------------
// Pricing Configuration
// ---------------------------------------------------------------------------

export interface TextModelPricing {
  inputPer1M: number; // USD per 1 million input tokens
  outputPer1M: number; // USD per 1 million output tokens
}

export interface ImageModelPricing {
  perImage: number; // USD per image generated
}

export type ModelPricing = TextModelPricing | ImageModelPricing;

export const PRICING: Record<string, Record<string, ModelPricing>> = {
  openai: {
    "gpt-4o": { inputPer1M: 2.5, outputPer1M: 10.0 },
    "gpt-image-1": { perImage: 0.04 },
    "gpt-image-1.5": { perImage: 0.04 },
  },
  google: {
    "gemini-2.0-flash": { inputPer1M: 0.075, outputPer1M: 0.3 },
    "imagen-3.0-generate-001": { perImage: 0.03 },
  },
} as const;

// ---------------------------------------------------------------------------
// Cost Calculation Functions
// ---------------------------------------------------------------------------

/**
 * Calculate the cost of text generation.
 * @param provider - Provider key (e.g., "openai", "google")
 * @param model - Model name (e.g., "gpt-4o", "gemini-2.0-flash")
 * @param inputTokens - Number of input/prompt tokens
 * @param outputTokens - Number of output/completion tokens
 * @returns Cost in USD (rounded to 6 decimal places)
 */
export function calculateTextCost(
  provider: string,
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const pricing = PRICING[provider]?.[model];
  if (!pricing || !("inputPer1M" in pricing)) {
    return 0;
  }

  const inputCost = (inputTokens / 1_000_000) * pricing.inputPer1M;
  const outputCost = (outputTokens / 1_000_000) * pricing.outputPer1M;
  return Math.round((inputCost + outputCost) * 1_000_000) / 1_000_000;
}

/**
 * Calculate the cost of image generation.
 * @param provider - Provider key (e.g., "openai", "google")
 * @param model - Model name (e.g., "gpt-image-1", "imagen-3.0-generate-001")
 * @param count - Number of images generated
 * @returns Cost in USD (rounded to 6 decimal places)
 */
export function calculateImageCost(
  provider: string,
  model: string,
  count: number
): number {
  const pricing = PRICING[provider]?.[model];
  if (!pricing || !("perImage" in pricing)) {
    return 0;
  }

  return Math.round(count * pricing.perImage * 1_000_000) / 1_000_000;
}

// ---------------------------------------------------------------------------
// Usage Data Types
// ---------------------------------------------------------------------------

export interface ProviderUsageData {
  textInputTokens: number;
  textOutputTokens: number;
  images: number;
}

export interface ProfileUsageData {
  textInputTokens: number;
  textOutputTokens: number;
  imagesGenerated: number;
  providers: Record<string, ProviderUsageData>;
  estimatedCostUsd: number;
  lastUpdated: string;
}

// ---------------------------------------------------------------------------
// Aggregate Cost Calculation
// ---------------------------------------------------------------------------

/**
 * Calculate total estimated cost across all providers.
 * Uses default models for cost estimation (gpt-4o for OpenAI text, gemini-2.0-flash for Google text).
 * @param providers - Map of provider key to usage data
 * @returns Total cost in USD (rounded to 4 decimal places)
 */
export function calculateTotalCost(
  providers: Record<string, ProviderUsageData>
): number {
  let total = 0;

  for (const [providerKey, usage] of Object.entries(providers)) {
    // Determine default text model for provider
    const textModel =
      providerKey === "openai" ? "gpt-4o" : "gemini-2.0-flash";
    // Determine default image model for provider
    const imageModel =
      providerKey === "openai" ? "gpt-image-1.5" : "imagen-3.0-generate-001";

    // Add text cost
    total += calculateTextCost(
      providerKey,
      textModel,
      usage.textInputTokens,
      usage.textOutputTokens
    );

    // Add image cost
    total += calculateImageCost(providerKey, imageModel, usage.images);
  }

  return Math.round(total * 10000) / 10000;
}
