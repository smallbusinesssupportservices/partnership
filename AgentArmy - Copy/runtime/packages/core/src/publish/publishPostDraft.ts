/**
 * Publish a PostDraft's text to LinkedIn.
 * Milestone 7G: LinkedIn posting (REAL API).
 * Supports posting as organization (Company Page) or member (personal profile).
 */

import crypto from "node:crypto";
import {
  initFirebase,
  getFirestore,
  postDraftDocPath,
  runEventDocPath,
} from "@agentarmy/firebase";
import {
  postTextToOrganization,
  postTextAsMember,
  postTextToFacebookPage,
  ConnectorAuthError,
  ConnectorRateLimitError,
  ConnectorUnavailableError,
  ConnectorValidationError,
} from "@agentarmy/connectors";
import { validatePostDraft } from "@agentarmy/shared";
import { FirestoreUnavailableError } from "../creative/selectCreativeWinner.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface PublishPostDraftParams {
  tenantId: string;
  bucketId: string;
  runId: string;
  postDraftId: string;
  /** Override organization URN (else uses LINKEDIN_ORGANIZATION_URN env) */
  organizationUrn?: string;
  /** Platform to post to (default: "linkedin") */
  platformKey?: "linkedin" | "facebook";
  /** Facebook page ID (else uses FACEBOOK_PAGE_ID env) */
  pageId?: string;
}

export interface PublishPostDraftResult {
  postDraftId: string;
  platformKey: "linkedin" | "facebook";
  remotePostUrn: string;
  postedAt: string;
}

// ---------------------------------------------------------------------------
// Re-exports (for API to import from core)
// ---------------------------------------------------------------------------

export {
  ConnectorAuthError,
  ConnectorRateLimitError,
  ConnectorUnavailableError,
  ConnectorValidationError,
} from "@agentarmy/connectors";

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export class PostDraftNotFoundError extends Error {
  constructor(postDraftId: string, runId: string) {
    super(`PostDraft ${postDraftId} not found in run ${runId}`);
    this.name = "PostDraftNotFoundError";
    Object.setPrototypeOf(this, PostDraftNotFoundError.prototype);
  }
}

export class PostDraftValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PostDraftValidationError";
    Object.setPrototypeOf(this, PostDraftValidationError.prototype);
  }
}

export class PostDraftNoTextError extends Error {
  constructor(postDraftId: string) {
    super(`PostDraft ${postDraftId} has no text to publish`);
    this.name = "PostDraftNoTextError";
    Object.setPrototypeOf(this, PostDraftNoTextError.prototype);
  }
}

// ---------------------------------------------------------------------------
// Internal Helpers
// ---------------------------------------------------------------------------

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
    console.warn(`[publishPostDraft] Failed to write event ${type}:`, err);
  }
}

// ---------------------------------------------------------------------------
// Main Function
// ---------------------------------------------------------------------------

/**
 * Publish a PostDraft's text to a social platform.
 *
 * Flow:
 * 1. Initialize Firebase - throw if unavailable
 * 2. Load and validate PostDraft doc
 * 3. Verify PostDraft has text
 * 4. Route to platform connector (LinkedIn or Facebook)
 * 5. Persist publishResult to PostDraft doc
 * 6. Emit RunEvent (only after persistence succeeds)
 * 7. Return result
 */
export async function publishPostDraft(
  params: PublishPostDraftParams
): Promise<PublishPostDraftResult> {
  const { tenantId, bucketId, runId, postDraftId } = params;

  // 1. Initialize Firebase - REQUIRED
  initFirebase();
  const db = getFirestore();
  if (!db) {
    throw new FirestoreUnavailableError();
  }

  // 2. Load PostDraft doc
  const draftPath = postDraftDocPath(tenantId, bucketId, runId, postDraftId);
  const draftDoc = await db.doc(draftPath).get();

  if (!draftDoc.exists) {
    throw new PostDraftNotFoundError(postDraftId, runId);
  }

  // 3. Validate PostDraft data
  const draftData = draftDoc.data();
  const validation = validatePostDraft(draftData);
  if (!validation.ok) {
    throw new PostDraftValidationError("Invalid PostDraft data");
  }
  const postDraft = validation.data;

  // 4. Verify PostDraft has text
  if (!postDraft.text || postDraft.text.trim().length === 0) {
    throw new PostDraftNoTextError(postDraftId);
  }

  // 5. Route to platform connector
  const platformKey = params.platformKey ?? "linkedin";

  let publishResult: {
    platformKey: "linkedin" | "facebook";
    authorType: "organization" | "member";
    organizationUrn?: string;
    authorUrn?: string;
    remotePostUrn: string;
    postedAt: string;
    meta?: Record<string, unknown>;
  };

  if (platformKey === "facebook") {
    // Facebook Page posting
    const result = await postTextToFacebookPage({
      pageId: params.pageId,
      message: postDraft.text,
    });
    publishResult = {
      platformKey: "facebook",
      authorType: "organization",
      remotePostUrn: result.remotePostId,
      postedAt: result.postedAt,
      meta: { pageId: result.pageId },
    };
  } else {
    // LinkedIn posting (default)
    const organizationUrn =
      params.organizationUrn ?? process.env.LINKEDIN_ORGANIZATION_URN;

    if (organizationUrn) {
      // Organization posting
      const result = await postTextToOrganization({
        organizationUrn,
        text: postDraft.text,
      });
      publishResult = {
        platformKey: result.platformKey,
        authorType: "organization",
        organizationUrn: result.organizationUrn,
        remotePostUrn: result.remotePostUrn,
        postedAt: result.postedAt,
      };
    } else {
      // Member posting (fallback)
      const result = await postTextAsMember({
        text: postDraft.text,
      });
      publishResult = {
        platformKey: result.platformKey,
        authorType: "member",
        authorUrn: result.authorUrn,
        remotePostUrn: result.remotePostUrn,
        postedAt: result.postedAt,
      };
    }
  }

  // 6. Persist publishResult to PostDraft doc
  const now = new Date().toISOString();
  await db.doc(draftPath).update({
    publishedAt: now,
    publishResult,
    updatedAt: now,
  });

  // 7. Emit RunEvent AFTER persistence succeeds
  await writeRunEvent(db, { tenantId, bucketId, runId }, "post.published", {
    postDraftId,
    platformKey: publishResult.platformKey,
    authorType: publishResult.authorType,
    ...(publishResult.organizationUrn && {
      organizationUrn: publishResult.organizationUrn,
    }),
    ...(publishResult.authorUrn && { authorUrn: publishResult.authorUrn }),
    ...(publishResult.meta && { meta: publishResult.meta }),
    remotePostUrn: publishResult.remotePostUrn,
  });

  // 8. Return result
  return {
    postDraftId,
    platformKey: publishResult.platformKey,
    remotePostUrn: publishResult.remotePostUrn,
    postedAt: publishResult.postedAt,
  };
}
