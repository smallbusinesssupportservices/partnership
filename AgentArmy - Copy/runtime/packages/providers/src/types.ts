/**
 * Provider types for @agentarmy/providers
 * Defines request/response shapes and capabilities for content generation.
 */

// ---------------------------------------------------------------------------
// Provider Keys
// ---------------------------------------------------------------------------

/** Provider key type (string for extensibility) */
export type ProviderKey = string;

/** Reserved provider key for Google/Gemini */
export const PROVIDER_GOOGLE = "google" as const;

/** Reserved provider key for OpenAI */
export const PROVIDER_OPENAI = "openai" as const;

/** Union of reserved provider keys */
export type ReservedProviderKey = typeof PROVIDER_GOOGLE | typeof PROVIDER_OPENAI;

// ---------------------------------------------------------------------------
// Capabilities
// ---------------------------------------------------------------------------

/** Provider capability flags */
export interface ProviderCapabilities {
  text: boolean;
  image: boolean;
  video: boolean;
}

// ---------------------------------------------------------------------------
// Text Generation
// ---------------------------------------------------------------------------

export interface GenerateTextRequest {
  prompt: string;
  model?: string;
  temperature?: number;
  maxOutputTokens?: number;
  metadata?: Record<string, unknown>;
}

/** Token usage metadata from provider API responses */
export interface UsageMetadata {
  inputTokens?: number;
  outputTokens?: number;
}

export interface GenerateTextResponse {
  providerKey: ProviderKey;
  model: string;
  text: string;
  rawPrompt?: string;
  stub: boolean;
  /** Token usage from the provider API (undefined for stub responses) */
  usage?: UsageMetadata;
}

// ---------------------------------------------------------------------------
// Image Generation
// ---------------------------------------------------------------------------

export interface GenerateImageRequest {
  prompt: string;
  model?: string;
  size?: string;
  metadata?: Record<string, unknown>;
}

export interface ImageAsset {
  kind: "image";
  uri: string;
  mimeType?: string;
  width?: number;
  height?: number;
}

export interface GenerateImageResponse {
  providerKey: ProviderKey;
  model: string;
  asset: ImageAsset;
  /** Transport-only raw image bytes. Not persisted to Firestore. */
  bytes?: Uint8Array;
  rawPrompt?: string;
  stub: boolean;
  /** Number of images generated (default 1, for usage tracking) */
  imageCount?: number;
}

// ---------------------------------------------------------------------------
// Video Generation
// ---------------------------------------------------------------------------

export interface GenerateVideoRequest {
  prompt: string;
  model?: string;
  durationSec?: number;
  metadata?: Record<string, unknown>;
}

export interface VideoAsset {
  kind: "video";
  uri: string;
  mimeType?: string;
  durationSec?: number;
  width?: number;
  height?: number;
}

export interface GenerateVideoResponse {
  providerKey: ProviderKey;
  model: string;
  asset: VideoAsset;
  /** Transport-only raw video bytes. Not persisted to Firestore. */
  bytes: Uint8Array;
  rawPrompt?: string;
  stub: boolean;
}
