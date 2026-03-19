/**
 * Test script to verify BusinessProfile enrichment in content generation.
 * Run: node test-business-profile.mjs
 * Requires: OPENAI_API_KEY and GEMINI_API_KEY env vars
 */

import { generateCreativeAB } from "@agentarmy/core";

const testProfile = {
  id: "bp_test",
  tenantId: "t_test",
  name: "Bob's HVAC",
  industry: "Home Services",
  description:
    "Family-owned HVAC company serving residential customers in Tampa Bay area. 25 years in business. Licensed and insured.",
  brandVoice: {
    traits: ["friendly", "professional", "trustworthy"],
    avoid: ["pushy sales language", "technical jargon"],
    tone: "warm and approachable",
  },
  targetAudiences: [
    {
      name: "Homeowners",
      description: "Tampa Bay homeowners needing AC repair or replacement",
    },
  ],
  status: "active",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

async function main() {
  console.log("Testing BusinessProfile enrichment in generateCreativeAB...\n");

  const result = await generateCreativeAB({
    tenantId: "t_test",
    campaignId: "c_test",
    retestId: `rt_${Date.now()}`,
    platformKey: "facebook",
    providerKeyA: "openai",
    providerKeyB: "google",
    inputPrompt:
      "Write a Facebook post about the importance of AC maintenance before summer.",
    businessProfile: testProfile,
    targetAudienceIndex: 0,
  });

  console.log("=== Variant A (OpenAI) ===");
  console.log(result.variantA.postText);
  console.log("\n=== Variant B (Google) ===");
  console.log(result.variantB.postText);

  // Verification: check if content references the business
  const contentA = result.variantA.postText.toLowerCase();
  const contentB = result.variantB.postText.toLowerCase();

  const hasBusinessContext =
    contentA.includes("bob") ||
    contentA.includes("hvac") ||
    contentA.includes("tampa") ||
    contentB.includes("bob") ||
    contentB.includes("hvac") ||
    contentB.includes("tampa");

  console.log("\n=== Verification ===");
  if (hasBusinessContext) {
    console.log("✓ Content references business context (Bob's HVAC / Tampa Bay)");
  } else {
    console.log("✗ WARNING: Content may not have used business context");
  }
}

main().catch(console.error);
