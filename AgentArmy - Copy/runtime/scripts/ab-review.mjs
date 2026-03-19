/**
 * A/B Review Script
 * Generates A/B content variants and saves HTML + images for browser review.
 *
 * Usage: node runtime/scripts/ab-review.mjs
 * Output: ./output/ab-review.html, ./output/variant-a.png, ./output/variant-b.png
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateABReview, buildABReviewHTML } from "@agentarmy/core";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function uint8ArrayToBase64(bytes) {
  return Buffer.from(bytes).toString("base64");
}

// ---------------------------------------------------------------------------
// Test Data
// ---------------------------------------------------------------------------

const businessProfile = {
  id: "test-bob-hvac",
  tenantId: "test-tenant",
  name: "Bob's HVAC",
  industry: "Home Services",
  description:
    "Family-owned HVAC company serving the Denver metro area for 25 years. We specialize in AC repair, furnace installation, and maintenance plans.",
  brandVoice: {
    tone: "friendly and professional",
    traits: ["trustworthy", "expert", "local"],
    avoid: ["pushy sales language", "technical jargon"],
  },
  targetAudiences: [
    {
      name: "Homeowners",
      description: "Denver area homeowners needing AC repair or installation",
    },
  ],
  status: "active",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const basePrompt =
  "Write a Facebook post promoting our summer AC tune-up special: $99 for a full system inspection and cleaning. Mention our 25 years of experience and same-day service availability.";

const imagePrompt =
  "Professional HVAC technician servicing an air conditioning unit on a sunny summer day, friendly and approachable, residential home setting";

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const outputDir = path.join(__dirname, "..", "..", "output");

  console.log("Generating A/B content...");

  // Generate A/B variants
  const result = await generateABReview({
    businessProfile,
    basePrompt,
    imagePrompt,
  });

  console.log(`Variant A (${result.variantA.providerKey}): ${result.variantA.stub ? "STUB" : "REAL"}`);
  console.log(`Variant B (${result.variantB.providerKey}): ${result.variantB.stub ? "STUB" : "REAL"}`);

  // Convert images to base64
  const variantABase64 = uint8ArrayToBase64(result.variantA.imageBytes);
  const variantBBase64 = uint8ArrayToBase64(result.variantB.imageBytes);

  // Build HTML
  const html = buildABReviewHTML({
    businessName: businessProfile.name,
    basePrompt,
    variantA: {
      providerKey: result.variantA.providerKey,
      text: result.variantA.text,
      imageBase64: variantABase64,
    },
    variantB: {
      providerKey: result.variantB.providerKey,
      text: result.variantB.text,
      imageBase64: variantBBase64,
    },
  });

  // Create output directory if needed
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // Write HTML file
  const htmlPath = path.join(outputDir, "ab-review.html");
  fs.writeFileSync(htmlPath, html, "utf-8");

  // Write image files
  const imageAPath = path.join(outputDir, "variant-a.png");
  const imageBPath = path.join(outputDir, "variant-b.png");
  fs.writeFileSync(imageAPath, result.variantA.imageBytes);
  fs.writeFileSync(imageBPath, result.variantB.imageBytes);

  console.log("\nOutput files created:");
  console.log(`  HTML:    ${htmlPath}`);
  console.log(`  Image A: ${imageAPath}`);
  console.log(`  Image B: ${imageBPath}`);
  console.log("\nOpen ab-review.html in your browser to review the variants.");
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
