/**
 * ContentProvider interface for @agentarmy/providers
 * All provider implementations must satisfy this contract.
 */

import type {
  ProviderKey,
  ProviderCapabilities,
  GenerateTextRequest,
  GenerateTextResponse,
  GenerateImageRequest,
  GenerateImageResponse,
  GenerateVideoRequest,
  GenerateVideoResponse,
} from "./types.js";

/**
 * Content provider interface.
 * Implementations generate text, images, or video via LLM/generative APIs.
 */
export interface ContentProvider {
  /** Unique provider key (e.g., "google", "openai") */
  readonly providerKey: ProviderKey;

  /** Capabilities this provider supports */
  readonly capabilities: ProviderCapabilities;

  /**
   * Check if this provider is configured (has required env vars).
   * Returns true if API keys are present, false otherwise.
   * Note: A provider can still generate stub outputs when not configured.
   */
  isConfigured(): boolean;

  /**
   * Generate text content.
   * Returns stub output if not configured.
   */
  generateText(req: GenerateTextRequest): Promise<GenerateTextResponse>;

  /**
   * Generate image content.
   * Returns stub output if not configured.
   */
  generateImage(req: GenerateImageRequest): Promise<GenerateImageResponse>;

  /**
   * Generate video content.
   * Returns stub output if not configured.
   */
  generateVideo(req: GenerateVideoRequest): Promise<GenerateVideoResponse>;
}
