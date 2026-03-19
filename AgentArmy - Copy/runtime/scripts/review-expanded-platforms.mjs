/**
 * Review Expanded Platforms Script
 * Generates a 3-platform review page (Facebook + Instagram + LinkedIn) for Phase 2 A/B test.
 *
 * Prerequisites:
 * - API server must be running (for expand endpoint)
 * - Winning variant must exist in Firestore with image asset
 *
 * Usage: node runtime/scripts/review-expanded-platforms.mjs \
 *   --tenant T --bucket C --retest R --winning A
 *
 * Output: ./output/expanded-review.html, ./output/expanded-image.png
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import admin from "firebase-admin";
import { buildMultiPlatformReviewHTML } from "@agentarmy/core";

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const DEFAULTS = {
  tenant: "t_sherry",
  bucket: "c_bobs_summer",
  retest: "rt_002",
  winning: "A",
  apiUrl: "http://localhost:8080",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function initFirebase() {
  const credPath = process.env.FIREBASE_CREDENTIALS;
  if (credPath) {
    const serviceAccount = JSON.parse(fs.readFileSync(credPath, "utf8"));
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId: process.env.FIREBASE_PROJECT_ID || serviceAccount.project_id,
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
    });
  } else {
    admin.initializeApp();
  }
}

/**
 * Download file from GCS using gs:// URI
 */
async function downloadFromGcs(gsUri) {
  const match = gsUri.match(/^gs:\/\/([^/]+)\/(.+)$/);
  if (!match) {
    throw new Error(`Invalid GCS URI: ${gsUri}`);
  }
  const [, bucketName, objectPath] = match;

  const bucket = admin.storage().bucket(bucketName);
  const file = bucket.file(objectPath);

  const [buffer] = await file.download();
  return buffer;
}

function uint8ArrayToBase64(bytes) {
  return Buffer.from(bytes).toString("base64");
}

function getTimestamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

/**
 * Call the expand endpoint to generate Instagram + LinkedIn content
 */
async function callExpandEndpoint(apiUrl, tenantId, bucketId, retestId, winningOption) {
  const url = `${apiUrl}/v1/tenants/${tenantId}/buckets/${bucketId}/retests/${retestId}/creatives/expand`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-tenant-id": tenantId,
    },
    body: JSON.stringify({
      winningOption,
      platforms: ["instagram", "linkedin"],
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Expand endpoint failed: ${response.status} - ${errorBody}`);
  }

  return response.json();
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  // Parse CLI args
  const { values } = parseArgs({
    options: {
      tenant: { type: "string", short: "t", default: DEFAULTS.tenant },
      bucket: { type: "string", short: "c", default: DEFAULTS.bucket },
      retest: { type: "string", short: "r", default: DEFAULTS.retest },
      winning: { type: "string", short: "w", default: DEFAULTS.winning },
      "api-url": { type: "string", default: DEFAULTS.apiUrl },
    },
  });

  const tenantId = values.tenant;
  const bucketId = values.bucket;
  const retestId = values.retest;
  const winningOption = values.winning.toUpperCase();
  const apiUrl = values["api-url"];

  if (winningOption !== "A" && winningOption !== "B") {
    console.error("Error: --winning must be A or B");
    process.exit(1);
  }

  console.log(`\n=== Multi-Platform Review Generator ===`);
  console.log(`Tenant:   ${tenantId}`);
  console.log(`Bucket: ${bucketId}`);
  console.log(`Retest:   ${retestId}`);
  console.log(`Winning:  Option ${winningOption}`);
  console.log(`API URL:  ${apiUrl}\n`);

  // Initialize Firebase
  console.log("Initializing Firebase...");
  initFirebase();
  const db = admin.firestore();

  // Fetch winning variant from Firestore
  const variantId = winningOption === "A" ? "var_A" : "var_B";
  const variantPath = `tenants/${tenantId}/buckets/${bucketId}/retests/${retestId}/creatives/${variantId}`;

  console.log(`Fetching winning variant: ${variantPath}`);
  const variantDoc = await db.doc(variantPath).get();

  if (!variantDoc.exists) {
    console.error(`Error: Variant not found at ${variantPath}`);
    process.exit(1);
  }

  const variant = variantDoc.data();
  console.log(`Found variant: ${variant.id} (provider: ${variant.providerKey})`);

  // Download image from GCS
  const asset = variant.assets?.[0];
  if (!asset?.uri) {
    console.error("Error: Variant is missing image asset");
    process.exit(1);
  }

  console.log(`Downloading image from GCS: ${asset.uri}`);
  const imageBytes = await downloadFromGcs(asset.uri);
  const imageBase64 = uint8ArrayToBase64(imageBytes);
  console.log(`Downloaded: ${imageBytes.length} bytes`);

  // Call expand endpoint for Instagram + LinkedIn content
  console.log(`\nCalling expand endpoint...`);
  const expandResult = await callExpandEndpoint(
    apiUrl,
    tenantId,
    bucketId,
    retestId,
    winningOption
  );

  if (!expandResult.ok) {
    console.error("Error: Expand endpoint returned error:", expandResult.error);
    process.exit(1);
  }

  console.log(`Expanded content received for: ${Object.keys(expandResult.expandedContent).join(", ")}`);

  // Build platforms array (Facebook from variant, Instagram/LinkedIn from expand)
  const platforms = [
    {
      platform: "facebook",
      text: variant.postText || "(No text)",
    },
    {
      platform: "instagram",
      text: expandResult.expandedContent.instagram?.text || "(No text)",
    },
    {
      platform: "linkedin",
      text: expandResult.expandedContent.linkedin?.text || "(No text)",
    },
  ];

  // Build HTML
  console.log(`\nBuilding multi-platform review HTML...`);
  const html = buildMultiPlatformReviewHTML({
    businessName: bucketId,
    basePrompt: variant.inputPrompt || "N/A",
    providerKey: variant.providerKey || "unknown",
    imageBase64,
    platforms,
  });

  // Setup reviews directory
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const reviewsDir = path.join(__dirname, "..", "..", "reviews");

  if (!fs.existsSync(reviewsDir)) {
    fs.mkdirSync(reviewsDir, { recursive: true });
  }

  const timestamp = getTimestamp();

  // Timestamped files (preserved)
  const htmlPathVersioned = path.join(reviewsDir, `review-expanded_${tenantId}_${bucketId}_${retestId}_${winningOption}_${timestamp}.html`);
  const imagePathVersioned = path.join(reviewsDir, `review-expanded_${tenantId}_${bucketId}_${retestId}_${winningOption}_${timestamp}.png`);

  // Latest files (overwritten)
  const htmlPathLatest = path.join(reviewsDir, "latest-expanded.html");
  const imagePathLatest = path.join(reviewsDir, "latest-expanded.png");

  // Write timestamped versions
  fs.writeFileSync(htmlPathVersioned, html, "utf-8");
  fs.writeFileSync(imagePathVersioned, imageBytes);

  // Write latest versions
  fs.writeFileSync(htmlPathLatest, html, "utf-8");
  fs.writeFileSync(imagePathLatest, imageBytes);

  console.log(`\n=== Output Files Created ===`);
  console.log(`  Versioned: ${htmlPathVersioned}`);
  console.log(`  Latest:    ${htmlPathLatest}`);
  console.log(`\nOpen latest-expanded.html in your browser to review all 3 platforms.`);
  console.log(`After approval, the 90-day creative lock will start.\n`);
}

main().catch((err) => {
  console.error("Error:", err.message || err);
  process.exit(1);
});
