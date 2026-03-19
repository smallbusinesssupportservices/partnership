/**
 * Stub image utilities for @agentarmy/providers.
 * Provides minimal test images for stub providers.
 */

/**
 * Creates a minimal 1x1 transparent PNG image as raw bytes.
 * Used by stub providers to return real image data for testing.
 *
 * This is a valid 67-byte PNG: 8-byte signature + IHDR + IDAT + IEND chunks.
 * The image is a single transparent pixel (RGBA 0,0,0,0).
 */
export function createStubPng(): Uint8Array {
  // Pre-computed 1x1 transparent PNG (67 bytes total)
  // Structure: PNG signature (8) + IHDR chunk (25) + IDAT chunk (22) + IEND chunk (12)
  return new Uint8Array([
    // PNG signature (8 bytes)
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    // IHDR chunk: length (4) + type (4) + data (13) + CRC (4) = 25 bytes
    0x00, 0x00, 0x00, 0x0d, // chunk length: 13
    0x49, 0x48, 0x44, 0x52, // chunk type: IHDR
    0x00, 0x00, 0x00, 0x01, // width: 1
    0x00, 0x00, 0x00, 0x01, // height: 1
    0x08,                   // bit depth: 8
    0x06,                   // color type: 6 (RGBA)
    0x00,                   // compression: 0
    0x00,                   // filter: 0
    0x00,                   // interlace: 0
    0x1f, 0x15, 0xc4, 0x89, // CRC
    // IDAT chunk: length (4) + type (4) + compressed data (10) + CRC (4) = 22 bytes
    0x00, 0x00, 0x00, 0x0a, // chunk length: 10
    0x49, 0x44, 0x41, 0x54, // chunk type: IDAT
    0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00, 0x05, 0x00, 0x01, // zlib compressed
    0x0d, 0x0a, 0x2d, 0xb4, // CRC
    // IEND chunk: length (4) + type (4) + CRC (4) = 12 bytes
    0x00, 0x00, 0x00, 0x00, // chunk length: 0
    0x49, 0x45, 0x4e, 0x44, // chunk type: IEND
    0xae, 0x42, 0x60, 0x82, // CRC
  ]);
}
