/**
 * Creative Winner Selection
 * Milestone 7D: Select A/B winner, lock bucket model, schedule next retest.
 */

import crypto from "node:crypto";
import {
  initFirebase,
  getFirestore,
  abTestCreativeDocPath,
  bucketDocPath,
  runEventDocPath,
  contentItemDocPath,
  businessProfileDocPath,
} from "@agentarmy/firebase";
import { validateCreativeVariant } from "@agentarmy/shared";
import type { BusinessProfile, CreativeVariant } from "@agentarmy/shared";
import { generatePlatformContent } from "./generatePlatformContent.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SelectCreativeWinnerParams {
  tenantId: string;
  bucketId: string;
  retestId: string;
  option: "A" | "B";
  runId?: string;
}

export interface CreativeModelLock {
  provider: string;
  model: string;
  choice: "A" | "B";
  chosenAt: string;
}

export interface SelectCreativeWinnerResult {
  selectedOption: "A" | "B";
  creativeModelLock: CreativeModelLock;
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/**
 * Thrown when Firestore is unavailable but required for selection.
 */
export class FirestoreUnavailableError extends Error {
  override readonly name = "FirestoreUnavailableError" as const;

  constructor() {
    super("Firestore unavailable");
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace?.(this, FirestoreUnavailableError);
  }
}

/**
 * Thrown when the selected variant is not found.
 */
export class VariantNotFoundError extends Error {
  override readonly name = "VariantNotFoundError" as const;

  constructor(
    public readonly variantId: string,
    public readonly retestId: string
  ) {
    super(`Variant ${variantId} not found for retest ${retestId}`);
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace?.(this, VariantNotFoundError);
  }
}

/**
 * Thrown when variant data is invalid or option mismatch.
 */
export class VariantValidationError extends Error {
  override readonly name = "VariantValidationError" as const;

  constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace?.(this, VariantValidationError);
  }
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;
const PLATFORMS = ["facebook", "instagram", "linkedin"] as const;

// ---------------------------------------------------------------------------
// Internal Helpers
// ---------------------------------------------------------------------------

/**
 * After winner selection, create approved contentItems for all platforms.
 * Generates platform-specific text using the winning provider.
 * Never throws - logs and returns silently on failure.
 */
async function createApprovedContentFromWinner(
  db: FirebaseFirestore.Firestore,
  params: {
    tenantId: string;
    bucketId: string;
    variant: CreativeVariant;
    businessProfile: BusinessProfile;
  }
): Promise<void> {
  const { tenantId, bucketId, variant, businessProfile } = params;
  const now = new Date().toISOString();
  const groupId = `grp_${crypto.randomUUID()}`;

  // Generate platform-specific text using winning provider
  const platformContent = await generatePlatformContent({
    businessProfile,
    basePrompt: variant.inputPrompt,
    platforms: [...PLATFORMS],
    providerKey: variant.providerKey,
  });

  const batch = db.batch();

  for (const platform of PLATFORMS) {
    const itemId = `item_${crypto.randomUUID()}`;
    const platformText = platformContent[platform]?.text || variant.postText || "";

    // Create contentItem document
    batch.set(db.doc(contentItemDocPath(tenantId, bucketId, itemId)), {
      id: itemId,
      tenantId,
      bucketId,
      businessProfileId: businessProfile.id,
      groupId,
      status: "approved", // Auto-approved since user chose this winner
      platformKey: platform,
      postText: platformText,
      inputPrompt: variant.inputPrompt,
      assets: variant.assets || [],
      providerKey: variant.providerKey,
      model: variant.model,
      scheduledFor: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  await batch.commit();
  console.log(`[selectCreativeWinner] Created ${PLATFORMS.length} approved contentItems for bucket ${bucketId}`);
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
    // Never crash on event write - just log
    console.warn(`[selectCreativeWinner] Failed to write event ${type}:`, err);
  }
}

// ---------------------------------------------------------------------------
// Main Function
// ---------------------------------------------------------------------------

/**
 * Select the winning creative variant and lock the bucket.
 *
 * Flow:
 * 1. Initialize Firebase - throw if unavailable (selection requires persistence)
 * 2. Resolve variantId from option
 * 3. Read and validate the selected CreativeVariant doc
 * 4. Validate option matches the variant's option field
 * 5. Build creativeModelLock object
 * 6. Update bucket doc with lock + nextRetestAt + status
 * 7. After bucket update: emit creative.selected event (if runId provided)
 * 8. Return result
 */
export async function selectCreativeWinner(
  params: SelectCreativeWinnerParams
): Promise<SelectCreativeWinnerResult> {
  const { tenantId, bucketId, retestId, option, runId } = params;

  // 1. Initialize Firebase - selection REQUIRES Firestore
  initFirebase();
  const db = getFirestore();
  if (!db) {
    throw new FirestoreUnavailableError();
  }

  // 2. Resolve variantId from option
  const variantId = option === "A" ? "var_A" : "var_B";

  // 3. Read selected CreativeVariant doc
  const variantPath = abTestCreativeDocPath(
    tenantId,
    bucketId,
    retestId,
    variantId
  );
  const variantDoc = await db.doc(variantPath).get();

  if (!variantDoc.exists) {
    throw new VariantNotFoundError(variantId, retestId);
  }

  // 4. Validate with validateCreativeVariant
  const variantData = variantDoc.data();
  const validation = validateCreativeVariant(variantData);
  if (!validation.ok) {
    throw new VariantValidationError(
      `Invalid variant data: ${JSON.stringify(validation.error)}`
    );
  }

  const variant = validation.data;

  // 5. Validate option matches - catches bad data
  if (variant.option !== option) {
    throw new VariantValidationError(
      `Option mismatch: requested ${option} but variant has option ${variant.option}`
    );
  }

  // 6. Build creativeModelLock object (matches CreativeModelLockSchema)
  const now = new Date().toISOString();
  const creativeModelLock: CreativeModelLock = {
    provider: variant.providerKey, // maps providerKey → provider
    model: variant.model,
    choice: option,
    chosenAt: now,
  };

  // 7. Calculate nextRetestAt = now + 90 days
  const nextRetestAt = new Date(Date.now() + NINETY_DAYS_MS).toISOString();

  // 8. Update bucket doc
  const bucketPath = bucketDocPath(tenantId, bucketId);
  await db.doc(bucketPath).update({
    creativeModelLock,
    creativeRetestState: { status: "idle" },
    nextRetestAt,
    updatedAt: now,
  });

  // 8b. Create approved contentItems from winning variant
  try {
    // Read bucket to get businessProfileId
    const bucketDoc = await db.doc(bucketPath).get();
    const bucketData = bucketDoc.data();

    if (bucketData?.businessProfileId) {
      // Read business profile
      const profileDoc = await db.doc(
        businessProfileDocPath(tenantId, bucketData.businessProfileId)
      ).get();

      if (profileDoc.exists) {
        await createApprovedContentFromWinner(db, {
          tenantId,
          bucketId,
          variant,
          businessProfile: profileDoc.data() as BusinessProfile,
        });
      }
    }
  } catch (err) {
    // Log but don't fail winner selection if content creation fails
    console.warn("[selectCreativeWinner] Failed to create approved content:", err);
  }

  // 9. After bucket update succeeds: emit creative.selected event (if runId)
  if (runId) {
    await writeRunEvent(db, { tenantId, bucketId, runId }, "creative.selected", {
      retestId,
      option,
      variantId,
      providerKey: variant.providerKey,
      model: variant.model,
      platformKey: variant.platformKey,
    });
  }

  // 10. Return result
  return {
    selectedOption: option,
    creativeModelLock,
  };
}
