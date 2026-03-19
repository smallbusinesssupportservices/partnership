/**
 * Simple deterministic hash utility for stub outputs.
 * Uses djb2 algorithm - no external dependencies.
 */

/**
 * Compute a deterministic hash string from input.
 * Uses djb2 algorithm for simplicity and speed.
 * @param input - String to hash
 * @returns Hex string hash (8 characters)
 */
export function deterministicHash(input: string): string {
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 33) ^ input.charCodeAt(i);
  }
  // Convert to unsigned 32-bit and then to hex
  return (hash >>> 0).toString(16).padStart(8, "0");
}
