/**
 * Typed errors for @agentarmy/providers
 */

/**
 * Thrown when a provider key is not found in the registry
 * and is not a known reserved key.
 */
export class ProviderNotFoundError extends Error {
  override readonly name = "ProviderNotFoundError" as const;

  constructor(public readonly providerKey: string) {
    super(`Provider not found: ${providerKey}`);
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace?.(this, ProviderNotFoundError);
  }
}
