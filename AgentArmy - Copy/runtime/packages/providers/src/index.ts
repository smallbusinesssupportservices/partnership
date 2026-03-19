/**
 * @agentarmy/providers
 * Content provider interfaces, registry, and stub implementations.
 */

// Types
export type {
  ProviderKey,
  ReservedProviderKey,
  ProviderCapabilities,
  GenerateTextRequest,
  GenerateTextResponse,
  GenerateImageRequest,
  GenerateImageResponse,
  ImageAsset,
  GenerateVideoRequest,
  GenerateVideoResponse,
  VideoAsset,
} from "./types.js";

export { PROVIDER_GOOGLE, PROVIDER_OPENAI } from "./types.js";

// Errors
export { ProviderNotFoundError } from "./errors.js";

// Interface
export type { ContentProvider } from "./contentProvider.js";

// Hash utility (for testing/debugging)
export { deterministicHash } from "./hash.js";

// Stub providers
export { GoogleStubProvider } from "./google-stub.js";
export { OpenAIStubProvider } from "./openai-stub.js";

// Real providers
export { GoogleRealProvider } from "./google-real.js";
export { OpenAIRealProvider } from "./openai-real.js";

// Stub utilities
export { createStubPng } from "./stub-image.js";
export { createStubMp4 } from "./stub-video.js";

// Registry
export { ProviderRegistry, defaultRegistry } from "./registry.js";
