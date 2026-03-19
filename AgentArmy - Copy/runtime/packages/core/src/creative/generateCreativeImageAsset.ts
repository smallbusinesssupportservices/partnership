/**
 * Creative Image Asset Generation
 * Milestone 7E.3: Generate + Upload + Persist image asset to variant.
 */

import crypto from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import {
  initFirebase,
  getFirestore,
  abTestCreativeDocPath,
  contentItemCreativeDocPath,
  runEventDocPath,
  uploadBufferToGcs,
} from "@agentarmy/firebase";
import { defaultRegistry } from "@agentarmy/providers";
import { validateCreativeVariant, type CreativeAssetRef, type BusinessProfile } from "@agentarmy/shared";
import { buildEnrichedImagePrompt } from "./imagePromptBuilder.js";
import {
  FirestoreUnavailableError,
  VariantNotFoundError,
  VariantValidationError,
} from "./selectCreativeWinner.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface GenerateCreativeImageAssetParams {
  tenantId: string;
  bucketId: string;
  retestId: string;
  variantId: string;
  runId?: string;
  imagePrompt?: string;
  providerKey?: string;
  model?: string;
  businessProfile?: BusinessProfile;
  /** Which collection to use: "abTests" (default) or "contentItems" */
  collectionType?: "abTests" | "contentItems";
}

export interface GenerateCreativeImageAssetResult {
  variantId: string;
  asset: CreativeAssetRef;
  stub: boolean;
  providerKey: string;
  model: string;
  /** Number of images generated (for usage tracking) */
  imageCount: number;
}

// ---------------------------------------------------------------------------
// Re-exports (for convenience - callers can catch from this module)
// ---------------------------------------------------------------------------

export { StorageUnavailableError } from "@agentarmy/firebase";

// ---------------------------------------------------------------------------
// Internal Helpers
// ---------------------------------------------------------------------------

/**
 * Compute SHA-256 hash of buffer as hex string.
 */
function sha256Hex(buffer: Uint8Array): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

/**
 * Get file extension from MIME type.
 */
function getExtension(mimeType: string | undefined): string {
  if (mimeType === "image/jpeg") return "jpg";
  return "png";
}

/**
 * Write a RunEvent to Firestore (if db + runId available).
 * Never throws - logs and returns silently on failure.
 */
async function writeRunEvent(
  db: FirebaseFirestore.Firestore,
  params: { tenantId: string; bucketId: string; runId: string },
  type: string,
  data: Record<string, unknown>
): Promise<void> {
  const eventId = `evt_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  const event = {
    id: eventId,
    tenantId: params.tenantId,
    bucketId: params.bucketId,
    runId: params.runId,
    type,
    at: now,
    data,
  };

  try {
    const path = runEventDocPath(
      params.tenantId,
      params.bucketId,
      params.runId,
      eventId
    );
    await db.doc(path).set(event);
  } catch (err) {
    console.warn(`[generateCreativeImageAsset] Failed to write event ${type}:`, err);
  }
}

// ---------------------------------------------------------------------------
// Main Function
// ---------------------------------------------------------------------------

/**
 * Generate an image asset for a creative variant.
 *
 * Flow:
 * 1. Initialize Firebase - throw if unavailable
 * 2. Load and validate variant doc
 * 3. Determine providerKey/model (params override variant)
 * 4. Build image prompt
 * 5. Generate image via provider
 * 6. Upload bytes to GCS
 * 7. Compute metadata (sizeBytes, sha256)
 * 8. Create CreativeAssetRef
 * 9. Persist to variant.assets[] in Firestore
 * 10. Emit RunEvent (only after persistence succeeds)
 * 11. Return result
 */
export async function generateCreativeImageAsset(
  params: GenerateCreativeImageAssetParams
): Promise<GenerateCreativeImageAssetResult> {
  const { tenantId, bucketId, retestId, variantId, runId } = params;

  // 1. Initialize Firebase - REQUIRED
  initFirebase();
  const db = getFirestore();
  if (!db) {
    throw new FirestoreUnavailableError();
  }

  // 2. Load variant doc (from abTests or contentItems based on collectionType)
  const variantPath = params.collectionType === "contentItems"
    ? contentItemCreativeDocPath(tenantId, bucketId, retestId, variantId)
    : abTestCreativeDocPath(tenantId, bucketId, retestId, variantId);
  const variantDoc = await db.doc(variantPath).get();

  if (!variantDoc.exists) {
    throw new VariantNotFoundError(variantId, retestId);
  }

  // 3. Validate variant data
  const variantData = variantDoc.data();
  const validation = validateCreativeVariant(variantData);
  if (!validation.ok) {
    throw new VariantValidationError("Invalid variant data");
  }
  const variant = validation.data;

  // 4. Determine providerKey/model (params override variant defaults)
  const providerKey = params.providerKey ?? variant.providerKey;
  const model = params.model; // Only use explicit param, let provider use default image model

  // 5. Build image prompt
  const rawPrompt =
    params.imagePrompt ??
    `${variant.inputPrompt}${variant.postText ? ` Context: ${variant.postText}` : ""}`;

  // Enrich with business profile visual guidelines
  const imagePrompt = params.businessProfile
    ? buildEnrichedImagePrompt({ basePrompt: rawPrompt, businessProfile: params.businessProfile })
    : rawPrompt;

  // 6. Generate image via provider registry
  const registry = defaultRegistry();
  const provider = registry.require(providerKey);
  const resp = await provider.generateImage({ prompt: imagePrompt, model });

  // Validate bytes exist (required in stub mode)
  if (!resp.bytes || resp.bytes.length === 0) {
    throw new Error("provider returned no bytes");
  }

  // 7. Upload bytes to GCS
  const assetId = `img_${crypto.randomUUID()}`;
  const ext = getExtension(resp.asset.mimeType);
  const objectPath = `tenants/${tenantId}/buckets/${bucketId}/retests/${retestId}/creatives/${variantId}/assets/${assetId}.${ext}`;
  const contentType = resp.asset.mimeType ?? "image/png";

  const upload = await uploadBufferToGcs({
    objectPath,
    buffer: resp.bytes,
    contentType,
  });

  // 8. Compute metadata
  const sizeBytes = resp.bytes.length;
  const sha256 = sha256Hex(resp.bytes);

  // 9. Create CreativeAssetRef
  const asset: CreativeAssetRef = {
    id: assetId,
    kind: "image",
    uri: upload.gsUri,
    mimeType: contentType,
    width: resp.asset.width,
    height: resp.asset.height,
    sizeBytes,
    sha256,
  };

  // 10. Persist to variant.assets[] using arrayUnion
  const now = new Date().toISOString();
  await db.doc(variantPath).update({
    assets: FieldValue.arrayUnion(asset),
    updatedAt: now,
  });

  // 11. Emit RunEvent AFTER persistence succeeds (if runId provided)
  if (runId) {
    await writeRunEvent(db, { tenantId, bucketId, runId }, "creative.asset.generated", {
      variantId,
      assetId,
      kind: "image",
      providerKey,
      model: resp.model,
      stub: resp.stub,
    });
  }

  // 12. Return result
  return {
    variantId,
    asset,
    stub: resp.stub,
    providerKey,
    model: resp.model,
    imageCount: resp.imageCount ?? 1,
  };
}
