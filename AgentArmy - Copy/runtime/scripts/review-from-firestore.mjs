/**
 * Review From Firestore Script
 * Fetches variants from Firestore via API, downloads images from GCS,
 * and generates an HTML review page.
 *
 * Usage: node runtime/scripts/review-from-firestore.mjs [--tenant T] [--bucket C] [--retest R]
 * Output: ./output/ab-review-firestore.html, ./output/firestore-variant-a.png, etc.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import admin from "firebase-admin";
import { buildABReviewHTML } from "@agentarmy/core";

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const DEFAULTS = {
  tenant: "t_sherry",
  bucket: "c_bobs_summer",
  retest: "rt_002",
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
  // Parse gs://bucket/path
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
    },
  });

  const tenantId = values.tenant;
  const bucketId = values.bucket;
  const retestId = values.retest;

  console.log(`Fetching variants for tenant=${tenantId} bucket=${bucketId} retest=${retestId}`);

  // Initialize Firebase
  initFirebase();
  const db = admin.firestore();

  // Fetch variants from Firestore
  const colPath = `tenants/${tenantId}/buckets/${bucketId}/retests/${retestId}/creatives`;
  const snapshot = await db.collection(colPath).get();

  if (snapshot.empty) {
    console.error("No variants found in Firestore");
    process.exit(1);
  }

  const variants = snapshot.docs.map((doc) => doc.data());
  console.log(`Found ${variants.length} variants`);

  // Find var_A and var_B
  const variantA = variants.find((v) => v.option === "A" || v.id === "var_A");
  const variantB = variants.find((v) => v.option === "B" || v.id === "var_B");

  if (!variantA || !variantB) {
    console.error("Missing variant A or B");
    process.exit(1);
  }

  // Download images from GCS
  console.log("Downloading images from GCS...");

  const assetA = variantA.assets?.[0];
  const assetB = variantB.assets?.[0];

  if (!assetA?.uri || !assetB?.uri) {
    console.error("Variants are missing image assets");
    process.exit(1);
  }

  const [imageBytesA, imageBytesB] = await Promise.all([
    downloadFromGcs(assetA.uri),
    downloadFromGcs(assetB.uri),
  ]);

  console.log(`Downloaded: ${assetA.uri}`);
  console.log(`Downloaded: ${assetB.uri}`);

  // Convert to base64
  const imageBase64A = uint8ArrayToBase64(imageBytesA);
  const imageBase64B = uint8ArrayToBase64(imageBytesB);

  // Build HTML
  const html = buildABReviewHTML({
    businessName: bucketId,
    basePrompt: variantA.inputPrompt || "N/A",
    variantA: {
      providerKey: variantA.providerKey || "unknown",
      text: variantA.postText || "",
      imageBase64: imageBase64A,
    },
    variantB: {
      providerKey: variantB.providerKey || "unknown",
      text: variantB.postText || "",
      imageBase64: imageBase64B,
    },
  });

  // Setup reviews directory
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const reviewsDir = path.join(__dirname, "..", "..", "reviews");

  if (!fs.existsSync(reviewsDir)) {
    fs.mkdirSync(reviewsDir, { recursive: true });
  }

  const timestamp = getTimestamp();

  // Timestamped files (preserved)
  const htmlPathVersioned = path.join(reviewsDir, `review-fb-ab_${tenantId}_${bucketId}_${retestId}_${timestamp}.html`);
  const imageAPathVersioned = path.join(reviewsDir, `review-fb-ab_${tenantId}_${bucketId}_${retestId}_${timestamp}_A.png`);
  const imageBPathVersioned = path.join(reviewsDir, `review-fb-ab_${tenantId}_${bucketId}_${retestId}_${timestamp}_B.png`);

  // Latest files (overwritten)
  const htmlPathLatest = path.join(reviewsDir, "latest-fb-ab.html");
  const imageAPathLatest = path.join(reviewsDir, "latest-fb-ab_A.png");
  const imageBPathLatest = path.join(reviewsDir, "latest-fb-ab_B.png");

  // Write timestamped versions
  fs.writeFileSync(htmlPathVersioned, html, "utf-8");
  fs.writeFileSync(imageAPathVersioned, imageBytesA);
  fs.writeFileSync(imageBPathVersioned, imageBytesB);

  // Write latest versions
  fs.writeFileSync(htmlPathLatest, html, "utf-8");
  fs.writeFileSync(imageAPathLatest, imageBytesA);
  fs.writeFileSync(imageBPathLatest, imageBytesB);

  console.log("\n=== Output Files Created ===");
  console.log(`  Versioned: ${htmlPathVersioned}`);
  console.log(`  Latest:    ${htmlPathLatest}`);
  console.log("\nOpen latest-fb-ab.html in your browser to review.");
}

main().catch((err) => {
  console.error("Error:", err.message || err);
  process.exit(1);
});
