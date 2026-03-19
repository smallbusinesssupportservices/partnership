/**
 * ProviderRegistry for @agentarmy/providers.
 * Manages registration and lookup of content providers.
 */

import type { ContentProvider } from "./contentProvider.js";
import { PROVIDER_GOOGLE, PROVIDER_OPENAI } from "./types.js";
import { ProviderNotFoundError } from "./errors.js";
import { GoogleStubProvider } from "./google-stub.js";
import { GoogleRealProvider } from "./google-real.js";
import { OpenAIStubProvider } from "./openai-stub.js";
import { OpenAIRealProvider } from "./openai-real.js";

/**
 * Registry for content providers.
 * Supports registration, lookup, and fallback to stubs for known keys.
 */
export class ProviderRegistry {
  private readonly providers = new Map<string, ContentProvider>();

  /**
   * Register a provider. Overwrites any existing provider with the same key.
   */
  register(provider: ContentProvider): void {
    this.providers.set(provider.providerKey, provider);
  }

  /**
   * Get a provider by key, or undefined if not registered.
   */
  get(providerKey: string): ContentProvider | undefined {
    return this.providers.get(providerKey);
  }

  /**
   * Get a provider by key.
   * - If registered, returns it.
   * - If not registered but is a known reserved key (google/openai),
   *   creates and registers the stub, then returns it.
   * - If unknown key, throws ProviderNotFoundError.
   */
  require(providerKey: string): ContentProvider {
    const existing = this.providers.get(providerKey);
    if (existing) {
      return existing;
    }

    // Fallback to stub for known keys
    if (providerKey === PROVIDER_GOOGLE) {
      const stub = new GoogleStubProvider();
      this.register(stub);
      return stub;
    }
    if (providerKey === PROVIDER_OPENAI) {
      const stub = new OpenAIStubProvider();
      this.register(stub);
      return stub;
    }

    throw new ProviderNotFoundError(providerKey);
  }
}

/**
 * Create a registry pre-populated with google and openai providers.
 * Uses real providers if API keys are set, otherwise stubs.
 */
export function defaultRegistry(): ProviderRegistry {
  const registry = new ProviderRegistry();

  // Google: real if key available
  if (process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY) {
    registry.register(new GoogleRealProvider());
  } else {
    registry.register(new GoogleStubProvider());
  }

  // OpenAI: real if key available
  if (process.env.OPENAI_API_KEY) {
    registry.register(new OpenAIRealProvider());
  } else {
    registry.register(new OpenAIStubProvider());
  }

  return registry;
}
