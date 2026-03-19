import express from "express";
import cors from "cors";
import { z } from "zod";
import type { firestore } from "firebase-admin";
import {
  processEcho,
  processBucketCreate,
  processRunCreate,
  selectCreativeWinner,
  generateCreativeAB,
  generateCreativeImageAsset,
  generateCreativeVideoAsset,
  generatePlatformContent,
  publishPostDraft,
  buildEnrichedPrompt,
  buildEnrichedImagePrompt,
  FirestoreUnavailableError,
  VariantNotFoundError,
  VariantValidationError,
  PostDraftNotFoundError,
  PostDraftValidationError,
  PostDraftNoTextError,
  ConnectorAuthError,
  ConnectorRateLimitError,
  ConnectorUnavailableError,
  ConnectorValidationError,
  calculateTotalCost,
  generateCSV,
  getExportFilename,
  type ProviderUsageData,
  type ExportFormat,
} from "@agentarmy/core";
import { defaultRegistry } from "@agentarmy/providers";
import {
  initFirebase,
  testFirestoreAccess,
  getFirestore,
  uploadBufferToGcs,
  bucketDocPath,
  runDocPath,
  approvalDocPath,
  retestDocPath,
  runEventsColPath,
  runEventDocPath,
  businessProfileDocPath,
  retestCreativesColPath,
  creativeVariantDocPath,
  tenantBusinessProfilesColPath,
  tenantBucketsColPath,
  StorageUnavailableError,
  getSignedUrlFromGcs,
  // A/B Test paths (new)
  abTestCreativesColPath,
  abTestCreativeDocPath,
  // Content Item paths (new)
  contentItemsColPath,
  contentItemDocPath,
  contentItemCreativeDocPath,
  // Usage tracking paths
  profileUsageDocPath,
  getYearMonth,
} from "@agentarmy/firebase";
import { validateApproval, validateRetest, validateBusinessProfile, validateCreativeVariant, validateBucket, type ContentItemStatus, type ContentItem } from "@agentarmy/shared";
import { requireAuth } from "./middleware/tenantAuth.js";

const app = express();

const ALLOWED_ORIGINS = [
  "https://outreachagentics-staging.web.app",
  "https://outreachagentics-staging.firebaseapp.com",
  "https://outreachagentics.com",
  "https://www.outreachagentics.com",
  // Localhost for development — safe because CORS is origin-checked, not IP-checked
  "http://localhost:5173",
  "http://localhost:3000",
];

app.use(
  cors({
    origin: ALLOWED_ORIGINS,
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));

function isFirebaseUnavailableError(err: unknown): boolean {
  const msg =
    typeof err === "string"
      ? err
      : typeof (err as any)?.message === "string"
        ? (err as any).message
        : "";

  const lower = msg.toLowerCase();
  return (
    lower.includes("unable to detect a project id") ||
    lower.includes("could not load the default credentials") ||
    lower.includes("default credentials") ||
    lower.includes("google_application_credentials") ||
    lower.includes("projectid")
  );
}

// ---------------------------------------------------------------------------
// Logging Redaction — truncate IDs to last 8 chars for privacy
// ---------------------------------------------------------------------------

function redactId(id: string | undefined): string {
  if (!id) return "???";
  return id.length > 8 ? `…${id.slice(-8)}` : id;
}

function redactEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  return `${local.slice(0, 3)}***@${domain}`;
}

// ---------------------------------------------------------------------------
// SSRF Protection — block requests to internal/private addresses
// ---------------------------------------------------------------------------

function isPublicUrl(urlString: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch {
    return false;
  }

  if (!["http:", "https:"].includes(parsed.protocol)) return false;

  const hostname = parsed.hostname.toLowerCase();

  // Block localhost variants
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") return false;
  if (hostname.endsWith(".local") || hostname.endsWith(".internal")) return false;

  // Block cloud metadata endpoints
  if (hostname === "169.254.169.254") return false;
  if (hostname === "metadata.google.internal") return false;

  // Block private IP ranges
  if (/^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|127\.|0\.|169\.254\.)/.test(hostname)) {
    return false;
  }

  return true;
}

// ---------------------------------------------------------------------------
// Per-Tenant Rate Limiting (in-memory sliding window)
// ---------------------------------------------------------------------------

const rateBuckets = new Map<string, number[]>();

function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) ?? []).filter(t => now - t < windowMs);
  if (timestamps.length >= max) return false;
  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  return true;
}

// Periodic cleanup to prevent memory leak (every 5 minutes)
setInterval(() => {
  const now = Date.now();
  for (const [key, timestamps] of rateBuckets.entries()) {
    const recent = timestamps.filter(t => now - t < 3600000);
    if (recent.length === 0) rateBuckets.delete(key);
    else rateBuckets.set(key, recent);
  }
}, 300000);

// ---------------------------------------------------------------------------
// Usage Tracking Helper
// ---------------------------------------------------------------------------

interface RecordUsageParams {
  tenantId: string;
  profileId: string;
  providerKey: string;
  textInputTokens?: number;
  textOutputTokens?: number;
  imagesGenerated?: number;
}

/**
 * Record AI usage for a business profile.
 * Uses Firestore transactions to ensure atomic updates.
 * Never throws - logs errors and continues.
 */
async function recordUsage(params: RecordUsageParams): Promise<void> {
  const {
    tenantId,
    profileId,
    providerKey,
    textInputTokens = 0,
    textOutputTokens = 0,
    imagesGenerated = 0,
  } = params;

  // Skip if no usage to record
  if (textInputTokens === 0 && textOutputTokens === 0 && imagesGenerated === 0) {
    return;
  }

  const db = getFirestore();
  if (!db) {
    console.warn("[recordUsage] Firestore unavailable, skipping usage tracking");
    return;
  }

  const yearMonth = getYearMonth();
  const docPath = profileUsageDocPath(tenantId, yearMonth, profileId);

  try {
    await db.runTransaction(async (transaction) => {
      const docRef = db.doc(docPath);
      const doc = await transaction.get(docRef);

      const currentData = doc.exists
        ? (doc.data() as {
            textInputTokens: number;
            textOutputTokens: number;
            imagesGenerated: number;
            providers: Record<string, ProviderUsageData>;
            estimatedCostUsd: number;
          })
        : {
            textInputTokens: 0,
            textOutputTokens: 0,
            imagesGenerated: 0,
            providers: {},
            estimatedCostUsd: 0,
          };

      // Initialize provider if not exists
      if (!currentData.providers[providerKey]) {
        currentData.providers[providerKey] = {
          textInputTokens: 0,
          textOutputTokens: 0,
          images: 0,
        };
      }

      // Update totals
      currentData.textInputTokens += textInputTokens;
      currentData.textOutputTokens += textOutputTokens;
      currentData.imagesGenerated += imagesGenerated;

      // Update provider-specific
      currentData.providers[providerKey].textInputTokens += textInputTokens;
      currentData.providers[providerKey].textOutputTokens += textOutputTokens;
      currentData.providers[providerKey].images += imagesGenerated;

      // Recalculate cost
      currentData.estimatedCostUsd = calculateTotalCost(currentData.providers);

      const updatedData = {
        ...currentData,
        lastUpdated: new Date().toISOString(),
      };

      transaction.set(docRef, updatedData, { merge: true });
    });

    console.log(
      `[recordUsage] Recorded: tenant=${redactId(tenantId)} profile=${redactId(profileId)} provider=${providerKey} ` +
        `input=${textInputTokens} output=${textOutputTokens} images=${imagesGenerated}`
    );
  } catch (error) {
    // Never crash - just log
    console.error("[recordUsage] Failed to record usage:", error);
  }
}

app.get("/health", (_req, res) => {
  res.status(200).json({ ok: true });
});

const EchoSchema = z.object({
  message: z.string().min(1).max(1000),
});

app.post("/v1/echo", requireAuth, (req, res) => {
  const parsed = EchoSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: "Invalid request body",
      details: parsed.error.flatten(),
    });
  }
  res.status(200).json({ ok: true, echo: parsed.data.message });
});

app.post("/v1/validate", requireAuth, (req, res) => {
  const result = processEcho(req.body);
  if (!result.ok) {
    return res.status(400).json({
      ok: false,
      error: "Validation failed",
      details: result.error,
    });
  }
  res.status(200).json({ ok: true, echo: result.echo });
});

app.get("/v1/firebase-status", requireAuth, (_req, res) => {
  const result = testFirestoreAccess();
  const response: Record<string, unknown> = {
    ok: true,
    initialized: result.initialized,
    firestoreAccessible: result.firestoreAccessible,
  };
  if (!result.firestoreAccessible) {
    response.reason = result.reason;
  }
  res.status(200).json(response);
});

app.post("/v1/tenants/:tenantId/buckets", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId } = req.params;
  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  const result = processBucketCreate(req.body, { tenantId: authedTenantId });
  if (!result.ok) {
    return res.status(400).json({
      ok: false,
      error: "Validation failed",
      details: result.error,
    });
  }

  const db = getFirestore();
  if (!db) {
    return res.status(503).json({
      ok: false,
      error: "firebase unavailable",
    });
  }

  try {
    const bucket = result.data;
    const docPath = bucketDocPath(authedTenantId, bucket.id);
    await db.doc(docPath).set(bucket);

    return res.status(201).json({
      ok: true,
      data: bucket,
    });
  } catch (error: any) {
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({
      ok: false,
      error: "failed to save bucket",
      details: error.message,
    });
  }
});

app.get("/v1/tenants/:tenantId/buckets", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId } = req.params;

  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  const db = getFirestore();
  if (!db) {
    return res.status(503).json({ ok: false, error: "firebase unavailable" });
  }

  try {
    const colPath = tenantBucketsColPath(authedTenantId);
    const snapshot = await db.collection(colPath).get();
    const buckets = snapshot.docs.map((doc: firestore.QueryDocumentSnapshot) => doc.data());

    return res.status(200).json({ ok: true, data: buckets });
  } catch (error: any) {
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({
      ok: false,
      error: "failed to list buckets",
      details: error.message,
    });
  }
});

app.get("/v1/tenants/:tenantId/buckets/:bucketId", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId, bucketId } = req.params;
  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  const db = getFirestore();
  if (!db) {
    return res.status(503).json({
      ok: false,
      error: "firebase unavailable",
    });
  }

  try {
    const docPath = bucketDocPath(authedTenantId, bucketId!);
    const doc = await db.doc(docPath).get();

    if (!doc.exists) {
      return res.status(404).json({
        ok: false,
        error: "not found",
      });
    }

    return res.status(200).json({
      ok: true,
      data: doc.data(),
    });
  } catch (error: any) {
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({
      ok: false,
      error: "failed to read bucket",
      details: error.message,
    });
  }
});

// PUT /v1/tenants/:tenantId/buckets/:bucketId
app.put("/v1/tenants/:tenantId/buckets/:bucketId", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId, bucketId } = req.params;

  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  // Check body tenantId mismatch
  if (req.body?.tenantId && req.body.tenantId !== authedTenantId) {
    return res.status(400).json({
      ok: false,
      error: "Validation failed",
      details: `tenantId mismatch: expected ${authedTenantId}, got ${req.body.tenantId}`,
    });
  }

  // Check body id mismatch
  if (req.body?.id && req.body.id !== bucketId) {
    return res.status(400).json({
      ok: false,
      error: "Validation failed",
      details: `id mismatch: expected ${bucketId}, got ${req.body.id}`,
    });
  }

  const db = getFirestore();
  if (!db) {
    return res.status(503).json({ ok: false, error: "firebase unavailable" });
  }

  try {
    const docPath = bucketDocPath(authedTenantId, bucketId as string);
    const existingDoc = await db.doc(docPath).get();

    if (!existingDoc.exists) {
      return res.status(404).json({ ok: false, error: "not found" });
    }

    const existingData = existingDoc.data()!;
    const now = new Date().toISOString();

    const payload = {
      ...existingData,
      ...req.body,
      id: bucketId,
      tenantId: authedTenantId,
      createdAt: existingData.createdAt,
      updatedAt: now,
    };

    const result = validateBucket(payload);
    if (!result.ok) {
      return res.status(400).json({ ok: false, error: "Validation failed", details: result.error });
    }

    await db.doc(docPath).set(result.data);
    return res.status(200).json({ ok: true, data: result.data });
  } catch (error: any) {
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({ ok: false, error: "failed to update bucket", details: error.message });
  }
});

// DELETE /v1/tenants/:tenantId/buckets/:bucketId
app.delete("/v1/tenants/:tenantId/buckets/:bucketId", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId, bucketId } = req.params;

  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  const db = getFirestore();
  if (!db) {
    return res.status(503).json({ ok: false, error: "firebase unavailable" });
  }

  try {
    const docPath = bucketDocPath(authedTenantId, bucketId as string);
    const doc = await db.doc(docPath).get();

    if (!doc.exists) {
      return res.status(404).json({ ok: false, error: "not found" });
    }

    const data = doc.data();
    const hasLock = data?.creativeModelLock != null;

    await db.doc(docPath).delete();
    return res.status(200).json({
      ok: true,
      deleted: true,
      ...(hasLock && { warning: "Bucket had a creative lock that was deleted" })
    });
  } catch (error: any) {
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({ ok: false, error: "failed to delete bucket", details: error.message });
  }
});

app.post("/v1/tenants/:tenantId/buckets/:bucketId/runs", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId, bucketId } = req.params;

  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  const result = processRunCreate(req.body, { tenantId: authedTenantId });
  if (!result.ok) {
    return res.status(400).json({ ok: false, error: "Validation failed", details: result.error });
  }

  const run = result.data;

  // Enforce URL/body bucketId consistency (only if body includes bucketId)
  if (run.bucketId && run.bucketId !== bucketId) {
    return res.status(400).json({
      ok: false,
      error: "Validation failed",
      details: `bucketId mismatch: expected ${bucketId}, got ${run.bucketId}`,
    });
  }

  const db = getFirestore();
  if (!db) {
    return res.status(503).json({ ok: false, error: "firebase unavailable" });
  }

  try {
    const docPath = runDocPath(authedTenantId, bucketId as string, run.id);
    await db.doc(docPath).set(run);
    return res.status(201).json({ ok: true, data: run });
  } catch (error: any) {
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({ ok: false, error: "failed to save run", details: error.message });
  }
});

app.get("/v1/tenants/:tenantId/buckets/:bucketId/runs/:runId", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId, bucketId, runId } = req.params;

  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  const db = getFirestore();
  if (!db) {
    return res.status(503).json({ ok: false, error: "firebase unavailable" });
  }

  try {
    const docPath = runDocPath(authedTenantId, bucketId as string, runId as string);
    const doc = await db.doc(docPath).get();

    if (!doc.exists) {
      return res.status(404).json({ ok: false, error: "not found" });
    }

    return res.status(200).json({ ok: true, data: doc.data() });
  } catch (error: any) {
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({ ok: false, error: "failed to read run", details: error.message });
  }
});

app.post("/v1/tenants/:tenantId/approvals", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId } = req.params;

  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  // Check body tenantId mismatch before validation
  if (req.body?.tenantId && req.body.tenantId !== authedTenantId) {
    return res.status(400).json({
      ok: false,
      error: "Validation failed",
      details: `tenantId mismatch: expected ${authedTenantId}, got ${req.body.tenantId}`,
    });
  }

  const result = validateApproval(req.body);
  if (!result.ok) {
    return res.status(400).json({ ok: false, error: "Validation failed", details: result.error });
  }

  const approval = result.data;

  const db = getFirestore();
  if (!db) {
    return res.status(503).json({ ok: false, error: "firebase unavailable" });
  }

  try {
    const docPath = approvalDocPath(authedTenantId, approval.id);
    await db.doc(docPath).set(approval);
    return res.status(201).json({ ok: true, data: approval });
  } catch (error: any) {
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({ ok: false, error: "failed to save approval", details: error.message });
  }
});

app.get("/v1/tenants/:tenantId/approvals/:approvalId", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId, approvalId } = req.params;

  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  const db = getFirestore();
  if (!db) {
    return res.status(503).json({ ok: false, error: "firebase unavailable" });
  }

  try {
    const docPath = approvalDocPath(authedTenantId, approvalId as string);
    const doc = await db.doc(docPath).get();

    if (!doc.exists) {
      return res.status(404).json({ ok: false, error: "not found" });
    }

    return res.status(200).json({ ok: true, data: doc.data() });
  } catch (error: any) {
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({ ok: false, error: "failed to read approval", details: error.message });
  }
});

// ---------------------------------------------------------------------------
// BusinessProfile CRUD Endpoints
// ---------------------------------------------------------------------------

app.post("/v1/tenants/:tenantId/business-profiles", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId } = req.params;

  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  // Check body tenantId mismatch before validation
  if (req.body?.tenantId && req.body.tenantId !== authedTenantId) {
    return res.status(400).json({
      ok: false,
      error: "Validation failed",
      details: `tenantId mismatch: expected ${authedTenantId}, got ${req.body.tenantId}`,
    });
  }

  const now = new Date().toISOString();
  const profileId = crypto.randomUUID();

  const payload = {
    ...req.body,
    id: profileId,
    tenantId: authedTenantId,
    createdAt: now,
    updatedAt: now,
  };

  const result = validateBusinessProfile(payload);
  if (!result.ok) {
    return res.status(400).json({ ok: false, error: "Validation failed", details: result.error });
  }

  const db = getFirestore();
  if (!db) {
    return res.status(503).json({ ok: false, error: "firebase unavailable" });
  }

  try {
    const docPath = businessProfileDocPath(authedTenantId, profileId);
    await db.doc(docPath).set(result.data);
    return res.status(201).json({ ok: true, data: result.data });
  } catch (error: any) {
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({ ok: false, error: "failed to save business profile", details: error.message });
  }
});

app.get("/v1/tenants/:tenantId/business-profiles", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId } = req.params;

  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  const db = getFirestore();
  if (!db) {
    return res.status(503).json({ ok: false, error: "firebase unavailable" });
  }

  try {
    const colPath = tenantBusinessProfilesColPath(authedTenantId);
    const snapshot = await db.collection(colPath).get();
    const profiles = snapshot.docs.map((doc: firestore.QueryDocumentSnapshot) => doc.data());

    return res.status(200).json({ ok: true, data: profiles });
  } catch (error: any) {
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({
      ok: false,
      error: "failed to list business profiles",
      details: error.message,
    });
  }
});

app.get("/v1/tenants/:tenantId/business-profiles/:profileId", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId, profileId } = req.params;

  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  const db = getFirestore();
  if (!db) {
    return res.status(503).json({ ok: false, error: "firebase unavailable" });
  }

  try {
    const docPath = businessProfileDocPath(authedTenantId, profileId as string);
    const doc = await db.doc(docPath).get();

    if (!doc.exists) {
      return res.status(404).json({ ok: false, error: "not found" });
    }

    return res.status(200).json({ ok: true, data: doc.data() });
  } catch (error: any) {
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({ ok: false, error: "failed to read business profile", details: error.message });
  }
});

app.put("/v1/tenants/:tenantId/business-profiles/:profileId", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId, profileId } = req.params;

  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  // Check body tenantId mismatch
  if (req.body?.tenantId && req.body.tenantId !== authedTenantId) {
    return res.status(400).json({
      ok: false,
      error: "Validation failed",
      details: `tenantId mismatch: expected ${authedTenantId}, got ${req.body.tenantId}`,
    });
  }

  // Check body id mismatch
  if (req.body?.id && req.body.id !== profileId) {
    return res.status(400).json({
      ok: false,
      error: "Validation failed",
      details: `id mismatch: expected ${profileId}, got ${req.body.id}`,
    });
  }

  const db = getFirestore();
  if (!db) {
    return res.status(503).json({ ok: false, error: "firebase unavailable" });
  }

  try {
    const docPath = businessProfileDocPath(authedTenantId, profileId as string);
    const existingDoc = await db.doc(docPath).get();

    if (!existingDoc.exists) {
      return res.status(404).json({ ok: false, error: "not found" });
    }

    const existingData = existingDoc.data()!;
    const now = new Date().toISOString();

    const payload = {
      ...existingData,
      ...req.body,
      id: profileId,
      tenantId: authedTenantId,
      createdAt: existingData.createdAt,
      updatedAt: now,
    };

    const result = validateBusinessProfile(payload);
    if (!result.ok) {
      return res.status(400).json({ ok: false, error: "Validation failed", details: result.error });
    }

    await db.doc(docPath).set(result.data);
    return res.status(200).json({ ok: true, data: result.data });
  } catch (error: any) {
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({ ok: false, error: "failed to update business profile", details: error.message });
  }
});

// DELETE /v1/tenants/:tenantId/business-profiles/:profileId
app.delete("/v1/tenants/:tenantId/business-profiles/:profileId", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId, profileId } = req.params;

  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  const db = getFirestore();
  if (!db) {
    return res.status(503).json({ ok: false, error: "firebase unavailable" });
  }

  try {
    const docPath = businessProfileDocPath(authedTenantId, profileId as string);
    const doc = await db.doc(docPath).get();

    if (!doc.exists) {
      return res.status(404).json({ ok: false, error: "not found" });
    }

    await db.doc(docPath).delete();
    return res.status(200).json({ ok: true, deleted: true });
  } catch (error: any) {
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({ ok: false, error: "failed to delete business profile", details: error.message });
  }
});

// ---------------------------------------------------------------------------
// Usage Tracking Endpoint
// ---------------------------------------------------------------------------

app.get(
  "/v1/tenants/:tenantId/business-profiles/:profileId/usage",
  requireAuth,
  async (req, res) => {
    const authedTenantId = req.auth!.tenantId;
    const { tenantId, profileId } = req.params;

    if (authedTenantId !== tenantId) {
      return res.status(403).json({ ok: false, error: "forbidden" });
    }

    const db = getFirestore();
    if (!db) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }

    try {
      // Get current month or specified month via query param
      const yearMonth = (req.query.yearMonth as string) || getYearMonth();

      // Validate yearMonth format
      if (!/^\d{4}-\d{2}$/.test(yearMonth)) {
        return res.status(400).json({
          ok: false,
          error: "Invalid yearMonth format",
          details: "Expected format: YYYY-MM (e.g., 2026-02)",
        });
      }

      const docPath = profileUsageDocPath(tenantId as string, yearMonth, profileId as string);
      const doc = await db.doc(docPath).get();

      if (!doc.exists) {
        // Return empty usage if no data yet
        return res.status(200).json({
          ok: true,
          usage: {
            yearMonth,
            textInputTokens: 0,
            textOutputTokens: 0,
            imagesGenerated: 0,
            providers: {},
            estimatedCostUsd: 0,
            lastUpdated: null,
          },
        });
      }

      return res.status(200).json({
        ok: true,
        usage: {
          yearMonth,
          ...doc.data(),
        },
      });
    } catch (error: any) {
      if (isFirebaseUnavailableError(error)) {
        return res.status(503).json({ ok: false, error: "firebase unavailable" });
      }
      return res.status(500).json({
        ok: false,
        error: "failed to fetch usage",
        details: error.message,
      });
    }
  }
);

// Website analysis endpoint for business profile import
const AnalyzeWebsiteSchema = z.object({
  url: z.string().url(),
});

app.post("/v1/analyze-website", requireAuth, async (req, res) => {
  const parsed = AnalyzeWebsiteSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ ok: false, error: "Invalid URL" });
  }

  try {
    const { url } = parsed.data;

    // SSRF protection — block internal/private addresses
    if (!isPublicUrl(url)) {
      return res.status(400).json({
        ok: false,
        error: "URL not allowed: must be a public HTTP(S) address",
      });
    }

    // Rate limit: 10 requests per minute per tenant
    if (!rateLimit(`${req.auth!.tenantId}:analyze-website`, 10, 60000)) {
      return res.status(429).json({
        ok: false,
        error: "Rate limit exceeded. Try again later.",
      });
    }

    const userAgent = "AgentArmy/1.0 (Business Profile Import)";

    // Step 1: Scrape homepage with 10s timeout
    const homepageResponse = await fetch(url, {
      signal: AbortSignal.timeout(10000),
      headers: { "User-Agent": userAgent },
    });
    const homepageHtml = await homepageResponse.text();

    // Extract colors from CSS/HTML before stripping - prioritize by importance
    const extractColorsFromHtml = (html: string): string[] => {
      const colorScores = new Map<string, number>();

      // Helper: Normalize hex to 6-digit uppercase
      const normalizeHex = (hex: string): string => {
        const clean = hex.replace('#', '').toUpperCase();
        if (clean.length === 3) {
          return '#' + clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
        }
        return '#' + clean;
      };

      // Helper: Check if color is grayscale or near-grayscale
      const isGrayscale = (hex: string): boolean => {
        const clean = hex.replace('#', '');
        const r = parseInt(clean.slice(0, 2), 16);
        const g = parseInt(clean.slice(2, 4), 16);
        const b = parseInt(clean.slice(4, 6), 16);
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        return (max - min) < 40; // Low saturation = grayscale
      };

      // Helper: Check if too dark or too light
      const isExtreme = (hex: string): boolean => {
        const clean = hex.replace('#', '');
        const r = parseInt(clean.slice(0, 2), 16);
        const g = parseInt(clean.slice(2, 4), 16);
        const b = parseInt(clean.slice(4, 6), 16);
        const brightness = (r + g + b) / 3;
        return brightness < 30 || brightness > 230;
      };

      let match;

      // 1. HIGHEST PRIORITY: theme-color meta tag (score: 100)
      const themeColorMatch = html.match(/<meta[^>]+name=["']theme-color["'][^>]+content=["']([#][0-9A-Fa-f]{3,6})["']/i);
      if (themeColorMatch && themeColorMatch[1]) {
        const normalized = normalizeHex(themeColorMatch[1]);
        if (!isGrayscale(normalized) && !isExtreme(normalized)) {
          colorScores.set(normalized, 100);
        }
      }

      // 2. HIGH PRIORITY: CSS variables with brand names (score: 50)
      const cssVarPattern = /--(?:primary|brand|accent|main|secondary|theme|site)[-_]?(?:color)?[^:]*:\s*(#[0-9A-Fa-f]{3,6})\b/gi;
      while ((match = cssVarPattern.exec(html)) !== null) {
        if (!match[1]) continue;
        const normalized = normalizeHex(match[1]);
        if (!isGrayscale(normalized) && !isExtreme(normalized)) {
          colorScores.set(normalized, (colorScores.get(normalized) || 0) + 50);
        }
      }

      // 3. MEDIUM PRIORITY: Colors appearing multiple times (frequency = importance)
      const allHexPattern = /#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})\b/g;
      while ((match = allHexPattern.exec(html)) !== null) {
        const normalized = normalizeHex(match[0]);
        if (!isGrayscale(normalized) && !isExtreme(normalized)) {
          colorScores.set(normalized, (colorScores.get(normalized) || 0) + 1);
        }
      }

      // Sort by score (highest first) and take top 4
      const sorted = Array.from(colorScores.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([color]) => color);

      return sorted;
    };

    // Extract colors before stripping HTML
    const extractedColors = extractColorsFromHtml(homepageHtml);
    console.log('[analyze-website] Extracted colors:', extractedColors);

    // Step 2: Extract internal links
    const baseUrl = new URL(url);
    const linkRegex = /<a[^>]+href=["']([^"']+)["']/gi;
    const links: string[] = [];
    let match;
    while ((match = linkRegex.exec(homepageHtml)) !== null) {
      const href = match[1];
      if (!href) continue;
      try {
        const fullUrl = new URL(href, baseUrl.origin);
        if (fullUrl.hostname === baseUrl.hostname) {
          links.push(fullUrl.href);
        }
      } catch {
        // Skip invalid URLs
      }
    }

    // Step 3: Score links by keywords
    const keywords: Record<string, number> = {
      about: 10,
      story: 10,
      mission: 9,
      "who-we-are": 10,
      team: 8,
      services: 9,
      products: 9,
      offerings: 9,
      contact: 7,
      testimonials: 8,
      reviews: 8,
      faq: 6,
    };
    const scoredLinks = links.map((link) => {
      let score = 0;
      for (const [kw, pts] of Object.entries(keywords)) {
        if (link.toLowerCase().includes(kw)) score += pts;
      }
      return { url: link, score };
    });
    const topLinks = scoredLinks
      .filter((l) => l.score > 0 && l.url !== url)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((l) => l.url);

    // Step 4: Scrape pages in parallel with 10s timeout each
    const stripHtml = (html: string) =>
      html
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    const pagePromises = topLinks.map(async (pageUrl) => {
      try {
        const resp = await fetch(pageUrl, {
          signal: AbortSignal.timeout(10000),
          headers: { "User-Agent": userAgent },
        });
        return { url: pageUrl, content: stripHtml(await resp.text()).slice(0, 5000) };
      } catch {
        return null;
      }
    });
    const pages = (await Promise.all(pagePromises)).filter(Boolean) as Array<{
      url: string;
      content: string;
    }>;

    // Step 5: Build content for GPT
    let fullContent = `=== Homepage ===\n${stripHtml(homepageHtml).slice(0, 5000)}\n\n`;
    pages.forEach((p) => {
      fullContent += `=== ${p.url.split("/").pop() || "page"} ===\n${p.content}\n\n`;
    });

    // Add extracted colors context for GPT
    if (extractedColors.length > 0) {
      fullContent += `=== Detected Brand Colors (from CSS/HTML) ===\n${extractedColors.join(", ")}\n\n`;
    }

    // Step 6: GPT-4o extraction with 60s timeout
    const openaiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: AbortSignal.timeout(60000),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content:
              "You are an expert at analyzing business websites and extracting structured business profiles. Return valid JSON only.",
          },
          {
            role: "user",
            content: `Analyze this business website and extract a comprehensive business profile.

Content from multiple pages:
${fullContent}

Extract and return JSON with this exact structure:
{
  "name": "Business name",
  "industry": "Industry category",
  "description": "2-3 sentence overview",
  "brandVoice": {
    "tone": "Overall tone (e.g., professional, warm, casual)",
    "traits": ["trait1", "trait2", "trait3"],
    "avoid": ["thing1", "thing2"]
  },
  "targetAudiences": [
    {
      "name": "Audience name",
      "description": "Who they are and what they need"
    }
  ],
  "visualBrandGuidelines": {
    "primaryColor": "#HEX or null if unclear",
    "secondaryColor": "#HEX or null if unclear",
    "accentColors": ["#HEX"] or null,
    "visualStyle": "professional|playful|modern|classic|edgy|elegant",
    "photographyStyle": "lifestyle|product|illustration|abstract|mixed",
    "mustInclude": ["visual elements frequently used"],
    "mustAvoid": ["generic elements to avoid"]
  }
}

Guidelines:
- Use their actual language and tone
- Extract audiences from who they serve AND testimonials
- Traits should reflect how they describe themselves
- Avoid should include things they distance themselves from

Visual Analysis:
- DETECTED COLORS from website CSS are listed above - USE THESE for primaryColor and secondaryColor
- First detected color = primaryColor, second = secondaryColor, rest = accentColors (comma-separated)
- If fewer than 2 colors detected, leave missing color fields as null
- Do NOT guess colors - only use what was detected from the CSS
- For visualStyle: tech/startups = "modern", law/finance = "professional", kids/creative = "playful"
- For photographyStyle: service = "lifestyle", e-commerce = "product", tech = "abstract"
- mustInclude: visual elements that resonate (people, products, nature, technology, workspace)
- mustAvoid: what would be off-brand (luxury avoids cheap/cluttered, friendly avoids cold/corporate)

Return ONLY the JSON, no other text`,
          },
        ],
        temperature: 0.3,
        max_tokens: 1000,
      }),
    });

    const gptData = await openaiResponse.json();

    // Log response for debugging
    console.log('[analyze-website] GPT-4o response status:', openaiResponse.status);

    // Validate response structure
    if (!gptData.choices || gptData.choices.length === 0) {
      console.error('[analyze-website] Empty choices in GPT-4o response:', JSON.stringify(gptData, null, 2));
      return res.status(500).json({
        ok: false,
        error: "AI analysis returned no content",
        details: gptData.error?.message || "No choices in response"
      });
    }

    const messageContent = gptData.choices[0]?.message?.content;
    if (!messageContent) {
      console.error('[analyze-website] No message content:', JSON.stringify(gptData.choices[0], null, 2));
      return res.status(500).json({
        ok: false,
        error: "AI analysis returned empty message"
      });
    }

    const extractedText = messageContent.trim();

    const jsonMatch =
      extractedText.match(/```json\n([\s\S]*?)\n```/) || extractedText.match(/```([\s\S]*?)```/);
    const jsonText = jsonMatch ? jsonMatch[1] : extractedText;
    const profile = JSON.parse(jsonText);

    // Debug logging removed — was leaking extracted business data to logs

    return res.status(200).json({ ok: true, profile });
  } catch (error: any) {
    console.error("Website analysis failed:", error);
    return res.status(500).json({
      ok: false,
      error: "Failed to analyze website",
      details: error.message,
    });
  }
});

app.post("/v1/tenants/:tenantId/buckets/:bucketId/retests", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId, bucketId } = req.params;

  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  // Check body tenantId mismatch before validation
  if (req.body?.tenantId && req.body.tenantId !== authedTenantId) {
    return res.status(400).json({
      ok: false,
      error: "Validation failed",
      details: `tenantId mismatch: expected ${authedTenantId}, got ${req.body.tenantId}`,
    });
  }

  // Check body bucketId mismatch before validation
  if (req.body?.bucketId && req.body.bucketId !== bucketId) {
    return res.status(400).json({
      ok: false,
      error: "Validation failed",
      details: `bucketId mismatch: expected ${bucketId}, got ${req.body.bucketId}`,
    });
  }

  const result = validateRetest(req.body);
  if (!result.ok) {
    return res.status(400).json({ ok: false, error: "Validation failed", details: result.error });
  }

  const retest = result.data;

  const db = getFirestore();
  if (!db) {
    return res.status(503).json({ ok: false, error: "firebase unavailable" });
  }

  try {
    const docPath = retestDocPath(authedTenantId, bucketId as string, retest.id);
    await db.doc(docPath).set(retest);
    return res.status(201).json({ ok: true, data: retest });
  } catch (error: any) {
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({ ok: false, error: "failed to save retest", details: error.message });
  }
});

app.get("/v1/tenants/:tenantId/buckets/:bucketId/retests/:retestId", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId, bucketId, retestId } = req.params;

  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  const db = getFirestore();
  if (!db) {
    return res.status(503).json({ ok: false, error: "firebase unavailable" });
  }

  try {
    const docPath = retestDocPath(authedTenantId, bucketId as string, retestId as string);
    const doc = await db.doc(docPath).get();

    if (!doc.exists) {
      return res.status(404).json({ ok: false, error: "not found" });
    }

    return res.status(200).json({ ok: true, data: doc.data() });
  } catch (error: any) {
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({ ok: false, error: "failed to read retest", details: error.message });
  }
});

app.post("/v1/tenants/:tenantId/buckets/:bucketId/runs/start", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId, bucketId } = req.params;

  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  const db = getFirestore();
  if (!db) {
    console.error("[cloudrun-api] runs/start getFirestore() returned null");
    return res.status(503).json({ ok: false, error: "firebase unavailable" });
  }

  const now = new Date().toISOString();
  const runId = crypto.randomUUID();
  const eventId = crypto.randomUUID();

  const run = {
    id: runId,
    tenantId: authedTenantId,
    bucketId: bucketId as string,
    status: "running",
    startedAt: now,
    createdAt: now,
    updatedAt: now,
  };

  const event: Record<string, unknown> = {
    id: eventId,
    tenantId: authedTenantId,
    bucketId: bucketId as string,
    runId,
    type: "run.started",
    at: now,
  };
  if (req.body?.input !== undefined) {
    event.data = req.body.input;
  }

  try {
    const batch = db.batch();
    batch.set(db.doc(runDocPath(authedTenantId, bucketId as string, runId)), run);
    batch.set(db.doc(runEventDocPath(authedTenantId, bucketId as string, runId, eventId)), event);
    await batch.commit();
    return res.status(201).json({ ok: true, runId });
  } catch (error: any) {
    console.error("[cloudrun-api] runs/start error", {
      message: error?.message,
      code: error?.code,
      details: error?.details,
      stack: error?.stack,
    });
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({ ok: false, error: "failed to start run", details: error.message });
  }
});

app.get("/v1/tenants/:tenantId/buckets/:bucketId/runs/:runId/events", requireAuth, async (req, res) => {
  const authedTenantId = req.auth!.tenantId;
  const { tenantId, bucketId, runId } = req.params;

  if (authedTenantId !== tenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  const db = getFirestore();
  if (!db) {
    return res.status(503).json({ ok: false, error: "firebase unavailable" });
  }

  try {
    const colPath = runEventsColPath(authedTenantId, bucketId as string, runId as string);
    const snapshot = await db.collection(colPath).orderBy("at", "asc").get();
const events = snapshot.docs.map((doc: firestore.QueryDocumentSnapshot) => doc.data());
    return res.status(200).json({ ok: true, events });
  } catch (error: any) {
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    return res.status(500).json({ ok: false, error: "failed to list events", details: error.message });
  }
});

// ---------------------------------------------------------------------------
// Creative Selection Endpoint (Milestone 7D)
// ---------------------------------------------------------------------------

const SelectBodySchema = z.object({
  option: z.enum(["A", "B"]),
  runId: z.string().optional(),
});

const GenerateImageAssetSchema = z.object({
  tenantId: z.string().min(1),
  bucketId: z.string().min(1),
  retestId: z.string().min(1),
  variantId: z.string().min(1),
  runId: z.string().optional(),
  imagePrompt: z.string().optional(),
  providerKey: z.string().optional(),
  model: z.string().optional(),
});

const GenerateVideoAssetSchema = z.object({
  tenantId: z.string().min(1),
  bucketId: z.string().min(1),
  retestId: z.string().min(1),
  variantId: z.string().min(1),
  runId: z.string().optional(),
  videoPrompt: z.string().optional(),
  providerKey: z.string().optional(),
  model: z.string().optional(),
  durationSec: z.number().positive().optional(),
});

const PublishPostDraftSchema = z.object({
  tenantId: z.string().min(1),
  bucketId: z.string().min(1),
  runId: z.string().min(1),
  postDraftId: z.string().min(1),
  organizationUrn: z.string().optional(),
  platformKey: z.enum(["linkedin", "facebook"]).optional(),
  pageId: z.string().optional(),
});

const GenerateCreativeABSchema = z.object({
  platformKey: z.string().min(1),
  inputPrompt: z.string().min(1),
  imagePrompt: z.string().optional(),
  providerKeyA: z.string().default("openai"),
  providerKeyB: z.string().default("google"),
  runId: z.string().optional(),
});

const ExpandPlatformsSchema = z.object({
  winningOption: z.enum(["A", "B"]),
  platforms: z.array(z.enum(["instagram", "linkedin"])).min(1),
  targetAudienceIndex: z.number().int().nonnegative().optional(),
});

const GenerateContentSchema = z.object({
  inputPrompt: z.string().min(1),
  imagePrompt: z.string().optional(),
  targetAudienceIndex: z.number().int().nonnegative().optional(),
  platforms: z
    .array(z.enum(["facebook", "instagram", "linkedin"]))
    .min(1)
    .default(["facebook", "instagram", "linkedin"]),
});

const UpdateContentStatusSchema = z.object({
  status: z.enum(["generated", "approved", "rejected", "scheduled", "exported"]),
});

// Schema for broader content item updates (status and/or scheduledFor)
const UpdateContentItemSchema = z.object({
  status: z
    .enum(["generated", "approved", "rejected", "scheduled", "exported"])
    .optional(),
  scheduledFor: z.string().nullable().optional(), // ISO date or null to unschedule
});

app.post(
  "/v1/tenants/:tenantId/buckets/:bucketId/retests/:retestId/creatives/select",
  requireAuth,
  async (req, res) => {
    const authedTenantId = req.auth!.tenantId;
    const { tenantId, bucketId, retestId } = req.params;

    // Tenant auth check
    if (authedTenantId !== tenantId) {
      return res.status(403).json({ ok: false, error: "forbidden" });
    }

    // Validate request body
    const parsed = SelectBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: "Invalid request body",
        details: parsed.error.flatten(),
      });
    }

    try {
      const result = await selectCreativeWinner({
        tenantId: tenantId as string,
        bucketId: bucketId as string,
        retestId: retestId as string,
        option: parsed.data.option,
        runId: parsed.data.runId,
      });

      return res.status(200).json({
        ok: true,
        selectedOption: result.selectedOption,
        creativeModelLock: result.creativeModelLock,
      });
    } catch (error: unknown) {
      if (error instanceof FirestoreUnavailableError) {
        return res.status(503).json({ ok: false, error: "firebase unavailable" });
      }
      if (error instanceof VariantNotFoundError) {
        return res.status(400).json({
          ok: false,
          error: "variant not found",
          details: error.message,
        });
      }
      if (error instanceof VariantValidationError) {
        return res.status(400).json({
          ok: false,
          error: "variant validation failed",
          details: error.message,
        });
      }
      if (isFirebaseUnavailableError(error)) {
        return res.status(503).json({ ok: false, error: "firebase unavailable" });
      }
      const errMsg = error instanceof Error ? error.message : String(error);
      return res.status(500).json({
        ok: false,
        error: "selection failed",
        details: errMsg,
      });
    }
  }
);

// ---------------------------------------------------------------------------
// A/B Creative Generation Endpoint
// ---------------------------------------------------------------------------

app.post(
  "/v1/tenants/:tenantId/buckets/:bucketId/retests/:retestId/creatives/generate",
  requireAuth,
  async (req, res) => {
    const authedTenantId = req.auth!.tenantId;
    const { tenantId, bucketId, retestId } = req.params;

    // Tenant auth check
    if (authedTenantId !== tenantId) {
      return res.status(403).json({ ok: false, error: "forbidden" });
    }

    // Rate limit: 20 requests per minute per tenant
    if (!rateLimit(`${authedTenantId}:creatives-generate`, 20, 60000)) {
      return res.status(429).json({ ok: false, error: "Rate limit exceeded. Try again later." });
    }

    // Validate request body
    const parsed = GenerateCreativeABSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: "Invalid request body",
        details: parsed.error.flatten(),
      });
    }

    const db = getFirestore();
    if (!db) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }

    try {
      // 1. Load bucket
      const bucketDoc = await db.doc(bucketDocPath(tenantId as string, bucketId as string)).get();
      if (!bucketDoc.exists) {
        return res.status(404).json({ ok: false, error: "bucket not found" });
      }
      const bucketData = bucketDoc.data()!;

      // 2. Load BusinessProfile if bucket has businessProfileId
      let businessProfile = undefined;
      if (bucketData.businessProfileId) {
        const profileDoc = await db
          .doc(businessProfileDocPath(tenantId as string, bucketData.businessProfileId))
          .get();
        if (!profileDoc.exists) {
          return res.status(404).json({ ok: false, error: "business profile not found" });
        }
        const profileValidation = validateBusinessProfile(profileDoc.data());
        if (!profileValidation.ok) {
          return res.status(400).json({
            ok: false,
            error: "business profile validation failed",
            details: profileValidation.error,
          });
        }
        businessProfile = profileValidation.data;
      }

      // 3. Generate A/B creatives
      const abResult = await generateCreativeAB({
        tenantId: tenantId as string,
        bucketId: bucketId as string,
        retestId: retestId as string,
        runId: parsed.data.runId,
        platformKey: parsed.data.platformKey,
        providerKeyA: parsed.data.providerKeyA,
        providerKeyB: parsed.data.providerKeyB,
        inputPrompt: parsed.data.inputPrompt,
        businessProfile,
      });

      // 4. Generate images for both variants
      const imagePrompt = parsed.data.imagePrompt ?? parsed.data.inputPrompt;

      const [imageA, imageB] = await Promise.all([
        generateCreativeImageAsset({
          tenantId: tenantId as string,
          bucketId: bucketId as string,
          retestId: retestId as string,
          variantId: "var_A",
          runId: parsed.data.runId,
          imagePrompt,
          providerKey: parsed.data.providerKeyA,
          businessProfile,
        }),
        generateCreativeImageAsset({
          tenantId: tenantId as string,
          bucketId: bucketId as string,
          retestId: retestId as string,
          variantId: "var_B",
          runId: parsed.data.runId,
          imagePrompt,
          providerKey: parsed.data.providerKeyB,
          businessProfile,
        }),
      ]);

      // 5. Record usage for billing transparency (non-blocking)
      if (businessProfile) {
        const profileId = businessProfile.id;

        // Track text generation usage
        const usagePromises: Promise<void>[] = [];

        if (abResult.usageA) {
          usagePromises.push(
            recordUsage({
              tenantId: tenantId as string,
              profileId,
              providerKey: abResult.usageA.providerKey,
              textInputTokens: abResult.usageA.inputTokens,
              textOutputTokens: abResult.usageA.outputTokens,
            })
          );
        }

        if (abResult.usageB) {
          usagePromises.push(
            recordUsage({
              tenantId: tenantId as string,
              profileId,
              providerKey: abResult.usageB.providerKey,
              textInputTokens: abResult.usageB.inputTokens,
              textOutputTokens: abResult.usageB.outputTokens,
            })
          );
        }

        // Track image generation usage
        if (!imageA.stub) {
          usagePromises.push(
            recordUsage({
              tenantId: tenantId as string,
              profileId,
              providerKey: imageA.providerKey,
              imagesGenerated: imageA.imageCount,
            })
          );
        }

        if (!imageB.stub) {
          usagePromises.push(
            recordUsage({
              tenantId: tenantId as string,
              profileId,
              providerKey: imageB.providerKey,
              imagesGenerated: imageB.imageCount,
            })
          );
        }

        // Fire and forget - don't block response
        Promise.all(usagePromises).catch((err) => {
          console.error("[creatives/generate] Usage tracking failed:", err);
        });
      }

      // 6. Log success
      console.log(
        `[creatives/generate] generated: tenant=${redactId(tenantId)} bucket=${redactId(bucketId)} retest=${redactId(retestId)}`
      );

      // 7. Return result
      return res.status(200).json({
        ok: true,
        variantA: abResult.variantA,
        variantB: abResult.variantB,
        imageAssetA: imageA.asset,
        imageAssetB: imageB.asset,
      });
    } catch (error: unknown) {
      if (error instanceof FirestoreUnavailableError) {
        return res.status(503).json({ ok: false, error: "firebase unavailable" });
      }
      if (error instanceof StorageUnavailableError) {
        return res.status(503).json({
          ok: false,
          error: "storage unavailable",
          details: error.message,
        });
      }
      if (error instanceof VariantNotFoundError) {
        return res.status(404).json({
          ok: false,
          error: "variant not found",
          details: error.message,
        });
      }
      if (error instanceof VariantValidationError) {
        return res.status(400).json({
          ok: false,
          error: "variant validation failed",
          details: error.message,
        });
      }
      if (isFirebaseUnavailableError(error)) {
        return res.status(503).json({ ok: false, error: "firebase unavailable" });
      }
      const errMsg = error instanceof Error ? error.message : String(error);
      return res.status(500).json({
        ok: false,
        error: "creative generation failed",
        details: errMsg,
      });
    }
  }
);

// ---------------------------------------------------------------------------
// List Creative Variants Endpoint
// ---------------------------------------------------------------------------

app.get(
  "/v1/tenants/:tenantId/buckets/:bucketId/retests/:retestId/creatives",
  requireAuth,
  async (req, res) => {
    const authedTenantId = req.auth!.tenantId;
    const { tenantId, bucketId, retestId } = req.params;

    if (authedTenantId !== tenantId) {
      return res.status(403).json({ ok: false, error: "forbidden" });
    }

    const db = getFirestore();
    if (!db) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }

    try {
      const colPath = abTestCreativesColPath(
        tenantId as string,
        bucketId as string,
        retestId as string
      );
      const snapshot = await db.collection(colPath).get();
      const variants = snapshot.docs.map((doc: firestore.QueryDocumentSnapshot) => doc.data());

      return res.status(200).json({ ok: true, variants });
    } catch (error: any) {
      if (isFirebaseUnavailableError(error)) {
        return res.status(503).json({ ok: false, error: "firebase unavailable" });
      }
      return res.status(500).json({
        ok: false,
        error: "failed to list variants",
        details: error.message,
      });
    }
  }
);

// ---------------------------------------------------------------------------
// Expand Platforms Endpoint (Phase 2 Multi-Platform Generation)
// ---------------------------------------------------------------------------

app.post(
  "/v1/tenants/:tenantId/buckets/:bucketId/retests/:retestId/creatives/expand",
  requireAuth,
  async (req, res) => {
    const authedTenantId = req.auth!.tenantId;
    const { tenantId, bucketId, retestId } = req.params;

    // 1. Auth check
    if (authedTenantId !== tenantId) {
      return res.status(403).json({ ok: false, error: "forbidden" });
    }

    // Rate limit: 20 requests per minute per tenant
    if (!rateLimit(`${authedTenantId}:creatives-expand`, 20, 60000)) {
      return res.status(429).json({ ok: false, error: "Rate limit exceeded. Try again later." });
    }

    // 2. Validate request body
    const parsed = ExpandPlatformsSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: "Invalid request body",
        details: parsed.error.flatten(),
      });
    }

    const { winningOption, platforms, targetAudienceIndex } = parsed.data;

    // 3. Get Firestore
    const db = getFirestore();
    if (!db) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }

    try {
      // 4. Load bucket
      const bucketDoc = await db
        .doc(bucketDocPath(tenantId as string, bucketId as string))
        .get();
      if (!bucketDoc.exists) {
        return res.status(404).json({ ok: false, error: "bucket not found" });
      }
      const bucketData = bucketDoc.data()!;

      // 5. Load BusinessProfile (required for content generation)
      if (!bucketData.businessProfileId) {
        return res.status(400).json({
          ok: false,
          error: "bucket missing businessProfileId",
        });
      }

      const profileDoc = await db
        .doc(businessProfileDocPath(tenantId as string, bucketData.businessProfileId))
        .get();
      if (!profileDoc.exists) {
        return res.status(404).json({ ok: false, error: "business profile not found" });
      }

      const profileValidation = validateBusinessProfile(profileDoc.data());
      if (!profileValidation.ok) {
        return res.status(400).json({
          ok: false,
          error: "business profile validation failed",
          details: profileValidation.error,
        });
      }
      const businessProfile = profileValidation.data;

      // 6. Load winning variant (var_A or var_B)
      const variantId = winningOption === "A" ? "var_A" : "var_B";
      const variantPath = abTestCreativeDocPath(
        tenantId as string,
        bucketId as string,
        retestId as string,
        variantId
      );
      const variantDoc = await db.doc(variantPath).get();

      if (!variantDoc.exists) {
        return res.status(404).json({
          ok: false,
          error: "variant not found",
          details: `Variant ${variantId} not found for retest ${retestId}`,
        });
      }

      const variantValidation = validateCreativeVariant(variantDoc.data());
      if (!variantValidation.ok) {
        return res.status(400).json({
          ok: false,
          error: "variant validation failed",
          details: variantValidation.error,
        });
      }
      const winningVariant = variantValidation.data;

      // 7. Generate platform content using winning provider
      const expandedContent = await generatePlatformContent({
        businessProfile,
        basePrompt: winningVariant.inputPrompt,
        platforms: platforms as ("instagram" | "linkedin")[],
        providerKey: winningVariant.providerKey,
        targetAudienceIndex: targetAudienceIndex ?? 0,
      });

      // 7.5. Persist expanded variants to Firestore
      const now = new Date().toISOString();
      const batch = db.batch();

      for (const platform of platforms) {
        const platformContent = expandedContent[platform];
        if (!platformContent) continue;

        const expandedVariantId = `var_${winningOption}_${platform}`;
        const expandedVariant = {
          id: expandedVariantId,
          tenantId: tenantId as string,
          bucketId: bucketId as string,
          retestId: retestId as string,
          option: winningOption as "A" | "B",
          providerKey: platformContent.providerKey,
          model: winningVariant.model,
          platformKey: platform,
          inputPrompt: winningVariant.inputPrompt,
          postText: platformContent.text,
          assets: [],
          createdAt: now,
          updatedAt: now,
        };

        const expandedVariantPath = abTestCreativeDocPath(
          tenantId as string,
          bucketId as string,
          retestId as string,
          expandedVariantId
        );
        batch.set(db.doc(expandedVariantPath), expandedVariant);
      }

      await batch.commit();

      // 8. Record usage for billing transparency (non-blocking)
      const profileId = businessProfile.id;
      const usagePromises: Promise<void>[] = [];

      for (const platform of platforms) {
        const platformContent = expandedContent[platform];
        if (platformContent && !platformContent.stub && platformContent.usage) {
          usagePromises.push(
            recordUsage({
              tenantId: tenantId as string,
              profileId,
              providerKey: platformContent.providerKey,
              textInputTokens: platformContent.usage.inputTokens,
              textOutputTokens: platformContent.usage.outputTokens,
            })
          );
        }
      }

      // Fire and forget - don't block response
      if (usagePromises.length > 0) {
        Promise.all(usagePromises).catch((err) => {
          console.error("[creatives/expand] Usage tracking failed:", err);
        });
      }

      // 9. Log success
      console.log(
        `[creatives/expand] expanded + persisted: tenant=${redactId(tenantId)} bucket=${redactId(bucketId)} ` +
          `retest=${redactId(retestId)} variants=${platforms.map((p) => `var_${winningOption}_${p}`).join(",")}`
      );

      // 10. Return result
      return res.status(200).json({
        ok: true,
        winningVariant: {
          id: winningVariant.id,
          option: winningVariant.option,
          providerKey: winningVariant.providerKey,
          model: winningVariant.model,
          platformKey: winningVariant.platformKey,
          postText: winningVariant.postText,
        },
        expandedContent,
      });
    } catch (error: unknown) {
      if (error instanceof FirestoreUnavailableError) {
        return res.status(503).json({ ok: false, error: "firebase unavailable" });
      }
      if (isFirebaseUnavailableError(error)) {
        return res.status(503).json({ ok: false, error: "firebase unavailable" });
      }
      const errMsg = error instanceof Error ? error.message : String(error);
      return res.status(500).json({
        ok: false,
        error: "platform expansion failed",
        details: errMsg,
      });
    }
  }
);

// ---------------------------------------------------------------------------
// Multi-Platform Content Generation Endpoint (Uses Locked Provider)
// Generates platform-tailored text for multiple platforms with one shared image
// ---------------------------------------------------------------------------

app.post(
  "/v1/tenants/:tenantId/buckets/:bucketId/content/generate",
  requireAuth,
  async (req, res) => {
    const authedTenantId = req.auth!.tenantId;
    const { tenantId, bucketId } = req.params;

    // 1. Auth check
    if (authedTenantId !== tenantId) {
      return res.status(403).json({ ok: false, error: "forbidden" });
    }

    // Rate limit: 30 requests per minute per tenant
    if (!rateLimit(`${authedTenantId}:content-generate`, 30, 60000)) {
      return res.status(429).json({ ok: false, error: "Rate limit exceeded. Try again later." });
    }

    // 2. Validate request body
    const parsed = GenerateContentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: "Invalid request body",
        details: parsed.error.flatten(),
      });
    }

    const { inputPrompt, imagePrompt, targetAudienceIndex, platforms } = parsed.data;

    // 3. Get Firestore
    const db = getFirestore();
    if (!db) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }

    try {
      // 4. Load bucket and check for lock
      const bucketDoc = await db
        .doc(bucketDocPath(tenantId as string, bucketId as string))
        .get();
      if (!bucketDoc.exists) {
        return res.status(404).json({ ok: false, error: "bucket not found" });
      }
      const bucketData = bucketDoc.data()!;

      // 5. Require creativeModelLock (must have done A/B selection first)
      if (!bucketData.creativeModelLock) {
        return res.status(400).json({
          ok: false,
          error: "bucket has no locked provider",
          details: "Complete A/B testing and select a winner first",
        });
      }

      const lockedProvider = bucketData.creativeModelLock.provider;
      const lockedModel = bucketData.creativeModelLock.model;

      // 6. Load BusinessProfile (required)
      if (!bucketData.businessProfileId) {
        return res.status(400).json({
          ok: false,
          error: "bucket missing businessProfileId",
        });
      }

      const profileDoc = await db
        .doc(businessProfileDocPath(tenantId as string, bucketData.businessProfileId))
        .get();
      if (!profileDoc.exists) {
        return res.status(404).json({ ok: false, error: "business profile not found" });
      }

      const profileValidation = validateBusinessProfile(profileDoc.data());
      if (!profileValidation.ok) {
        return res.status(400).json({
          ok: false,
          error: "business profile validation failed",
          details: profileValidation.error,
        });
      }
      const businessProfile = profileValidation.data;

      // 7. Generate groupId to link all platform items together
      const groupId = `grp_${crypto.randomUUID()}`;
      const now = new Date().toISOString();

      // 8. Generate platform-specific text for all requested platforms
      const platformResults = await generatePlatformContent({
        businessProfile,
        basePrompt: inputPrompt,
        platforms: platforms as ("facebook" | "instagram" | "linkedin")[],
        providerKey: lockedProvider,
        targetAudienceIndex: targetAudienceIndex ?? 0,
      });

      // 9. Generate ONE shared image (if imagePrompt provided)
      let sharedImageAsset: {
        id: string;
        kind: "image" | "video";
        uri: string;
        mimeType?: string;
        width?: number;
        height?: number;
      } | null = null;
      let imageError: string | null = null;

      if (imagePrompt) {
        try {
          // 1. Enrich image prompt with business profile visual guidelines
          const enrichedImagePrompt = buildEnrichedImagePrompt({
            basePrompt: imagePrompt,
            businessProfile,
          });

          // 2. Get provider from registry and generate image
          const registry = defaultRegistry();
          const provider = registry.require(lockedProvider);
          const imageResult = await provider.generateImage({ prompt: enrichedImagePrompt });

          if (!imageResult.bytes || imageResult.bytes.length === 0) {
            throw new Error("Provider returned no image bytes");
          }

          // 3. Upload to GCS
          const assetId = `img_${crypto.randomUUID()}`;
          const ext = imageResult.asset?.mimeType === "image/jpeg" ? "jpg" : "png";
          const objectPath = `tenants/${tenantId}/buckets/${bucketId}/content/${groupId}/${assetId}.${ext}`;
          const contentType = imageResult.asset?.mimeType ?? "image/png";

          const upload = await uploadBufferToGcs({
            objectPath,
            buffer: imageResult.bytes,
            contentType,
          });

          // 4. Build asset reference
          sharedImageAsset = {
            id: assetId,
            kind: "image" as const,
            uri: upload.gsUri,
            mimeType: contentType,
            width: imageResult.asset?.width,
            height: imageResult.asset?.height,
          };

          console.log(`[content/generate] Image generated: ${upload.gsUri}`);
        } catch (imgErr) {
          console.error("[content/generate] Image generation failed:", imgErr);
          imageError = imgErr instanceof Error ? imgErr.message : "Image generation failed";
        }
      }

      // 10. Create content items for each platform
      const batch = db.batch();
      const createdItems: Array<{
        itemId: string;
        platform: string;
        postText: string;
        imageUri: string | null;
        status: string;
      }> = [];

      for (const platform of platforms) {
        const itemId = `item_${crypto.randomUUID()}`;
        const variantId = "var_A";
        const platformText = platformResults[platform];

        // Validate platformText exists (defensive check)
        if (!platformText) {
          console.warn(`[content/generate] No text generated for platform=${platform}, skipping`);
          continue;
        }

        // Content item document
        const itemPath = contentItemDocPath(tenantId as string, bucketId as string, itemId);
        batch.set(db.doc(itemPath), {
          id: itemId,
          tenantId: tenantId as string,
          bucketId: bucketId as string,
          businessProfileId: bucketData.businessProfileId, // Denormalized from bucket for efficient queries
          groupId, // Links items together
          status: "generated",
          generationType: "multi-platform",
          platformKey: platform,
          scheduledFor: null, // Default to unscheduled
          createdAt: now,
          updatedAt: now,
        });

        // Variant document with platform-specific text + shared image
        const variant = {
          id: variantId,
          tenantId: tenantId as string,
          bucketId: bucketId as string,
          itemId,
          groupId,
          option: "A" as const,
          providerKey: platformText.providerKey,
          model: lockedModel,
          platformKey: platform,
          inputPrompt,
          postText: platformText.text,
          assets: sharedImageAsset ? [sharedImageAsset] : [],
          generationType: "multi-platform",
          createdAt: now,
          updatedAt: now,
        };

        const variantPath = contentItemCreativeDocPath(
          tenantId as string,
          bucketId as string,
          itemId,
          variantId
        );
        batch.set(db.doc(variantPath), variant);

        createdItems.push({
          itemId,
          platform,
          postText: platformText.text,
          imageUri: sharedImageAsset?.uri ?? null,
          status: "generated",
        });
      }

      await batch.commit();

      // 11. Record usage for billing transparency (non-blocking)
      const profileId = bucketData.businessProfileId;
      const usagePromises: Promise<void>[] = [];

      // Track text generation usage for each platform
      for (const platform of platforms) {
        const platformContent = platformResults[platform];
        if (platformContent && !platformContent.stub && platformContent.usage) {
          usagePromises.push(
            recordUsage({
              tenantId: tenantId as string,
              profileId,
              providerKey: platformContent.providerKey,
              textInputTokens: platformContent.usage.inputTokens,
              textOutputTokens: platformContent.usage.outputTokens,
            })
          );
        }
      }

      // Track image generation usage (if image was generated)
      if (sharedImageAsset && imagePrompt) {
        usagePromises.push(
          recordUsage({
            tenantId: tenantId as string,
            profileId,
            providerKey: lockedProvider,
            imagesGenerated: 1,
          })
        );
      }

      // Fire and forget - don't block response
      if (usagePromises.length > 0) {
        Promise.all(usagePromises).catch((err) => {
          console.error("[content/generate] Usage tracking failed:", err);
        });
      }

      // 12. Log success
      console.log(
        `[content/generate] multi-platform content: tenant=${redactId(tenantId)} bucket=${redactId(bucketId)} ` +
          `group=${redactId(groupId)} platforms=${platforms.join(",")} provider=${lockedProvider}`
      );

      // 13. Return result
      return res.status(200).json({
        ok: true,
        groupId,
        items: createdItems,
        imageAsset: sharedImageAsset,
        imageError,
        lockedProvider: {
          provider: lockedProvider,
          model: lockedModel,
        },
      });
    } catch (error: unknown) {
      if (error instanceof FirestoreUnavailableError) {
        return res.status(503).json({ ok: false, error: "firebase unavailable" });
      }
      if (error instanceof StorageUnavailableError) {
        return res.status(503).json({
          ok: false,
          error: "storage unavailable",
          details: error.message,
        });
      }
      if (isFirebaseUnavailableError(error)) {
        return res.status(503).json({ ok: false, error: "firebase unavailable" });
      }
      const errMsg = error instanceof Error ? error.message : String(error);
      return res.status(500).json({
        ok: false,
        error: "content generation failed",
        details: errMsg,
      });
    }
  }
);

// ---------------------------------------------------------------------------
// List Content Items for Bucket (Single and Multi-Platform Content)
// ---------------------------------------------------------------------------

app.get(
  "/v1/tenants/:tenantId/buckets/:bucketId/content/list",
  requireAuth,
  async (req, res) => {
    const authedTenantId = req.auth!.tenantId;
    const { tenantId, bucketId } = req.params;

    // Auth check
    if (authedTenantId !== tenantId) {
      return res.status(403).json({ ok: false, error: "forbidden" });
    }

    const db = getFirestore();
    if (!db) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }

    try {
      // 1. Get all content items for this bucket
      const itemsPath = contentItemsColPath(tenantId as string, bucketId as string);
      const itemsSnapshot = await db.collection(itemsPath).get();

      if (itemsSnapshot.empty) {
        return res.status(200).json({ ok: true, items: [] });
      }

      // 2. contentItems collection contains both single and multi-platform content
      const contentItems = itemsSnapshot.docs;

      if (contentItems.length === 0) {
        return res.status(200).json({ ok: true, items: [] });
      }

      // 3. For each content item, get the variant data
      // Content can be stored in two ways:
      // - A/B winner content: all fields directly on contentItem doc
      // - Multi-platform generated: fields in nested creatives/var_A subcollection
      const items = await Promise.all(
        contentItems.map(async (itemDoc) => {
          const itemId = itemDoc.id;
          const itemData = itemDoc.data();

          // Check if content data is on item doc itself (A/B winner content)
          // or in nested variant doc (multi-platform generated content)
          let variantData = null;
          if (!itemData.postText) {
            // Try nested variant doc for generated content
            const variantPath = contentItemCreativeDocPath(
              tenantId as string,
              bucketId as string,
              itemId,
              "var_A"
            );
            const variantDoc = await db.doc(variantPath).get();
            if (variantDoc.exists) {
              variantData = variantDoc.data()!;
            }
          }

          // Use item data first (A/B winner), fall back to variant data (generated)
          const source = itemData.postText ? itemData : variantData;
          if (!source) return null;

          return {
            itemId,
            variantId: "var_A",
            status: itemData.status || "generated",
            platformKey: source.platformKey || itemData.platformKey,
            postText: source.postText,
            assets: source.assets || [],
            providerKey: source.providerKey,
            model: source.model,
            inputPrompt: source.inputPrompt,
            groupId: itemData.groupId || null,
            businessProfileId: itemData.businessProfileId || null,
            scheduledFor: itemData.scheduledFor || null,
            createdAt: source.createdAt || itemData.createdAt,
            updatedAt: source.updatedAt || itemData.updatedAt,
          };
        })
      );

      // 4. Filter out nulls and sort by createdAt (newest first)
      const validItems = items
        .filter((item) => item !== null)
        .sort((a, b) => {
          const dateA = new Date(a!.createdAt).getTime();
          const dateB = new Date(b!.createdAt).getTime();
          return dateB - dateA; // Newest first
        });

      // 5. Return items
      return res.status(200).json({
        ok: true,
        items: validItems,
      });
    } catch (error) {
      console.error("[content/list] Error:", error);

      if (error instanceof FirestoreUnavailableError) {
        return res.status(503).json({ ok: false, error: "firebase unavailable" });
      }

      const errMsg = error instanceof Error ? error.message : String(error);
      return res.status(500).json({
        ok: false,
        error: "failed to list content",
        details: errMsg,
      });
    }
  }
);

// ---------------------------------------------------------------------------
// Update Content Item Status
// PATCH /v1/tenants/:tenantId/buckets/:bucketId/content/:itemId/status
// ---------------------------------------------------------------------------

app.patch(
  "/v1/tenants/:tenantId/buckets/:bucketId/content/:itemId/status",
  requireAuth,
  async (req, res) => {
    const authedTenantId = req.auth!.tenantId;
    const { tenantId, bucketId, itemId } = req.params;

    // Tenant auth check
    if (authedTenantId !== tenantId) {
      return res.status(403).json({ ok: false, error: "forbidden" });
    }

    // Validate request body
    const parsed = UpdateContentStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: "Invalid status",
        details: parsed.error.flatten(),
      });
    }

    const db = getFirestore();
    if (!db) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }

    try {
      // Update the content item document
      const itemPath = contentItemDocPath(tenantId as string, bucketId as string, itemId as string);
      const itemDoc = await db.doc(itemPath).get();

      if (!itemDoc.exists) {
        return res.status(404).json({ ok: false, error: "content item not found" });
      }

      await db.doc(itemPath).update({
        status: parsed.data.status,
        updatedAt: new Date().toISOString(),
      });

      console.log(`[content/status] Updated item=${itemId} to status=${parsed.data.status}`);

      return res.status(200).json({
        ok: true,
        itemId,
        status: parsed.data.status,
      });
    } catch (error) {
      console.error("[content/status] Error:", error);
      const errMsg = error instanceof Error ? error.message : String(error);
      return res.status(500).json({
        ok: false,
        error: "status update failed",
        details: errMsg,
      });
    }
  }
);

// ---------------------------------------------------------------------------
// Update Content Item (status and/or scheduledFor)
// PATCH /v1/tenants/:tenantId/buckets/:bucketId/content/:itemId
// ---------------------------------------------------------------------------

app.patch(
  "/v1/tenants/:tenantId/buckets/:bucketId/content/:itemId",
  requireAuth,
  async (req, res) => {
    const authedTenantId = req.auth!.tenantId;
    const { tenantId, bucketId, itemId } = req.params;

    // Tenant auth check
    if (authedTenantId !== tenantId) {
      return res.status(403).json({ ok: false, error: "forbidden" });
    }

    // Validate request body
    const parsed = UpdateContentItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: "Invalid request body",
        details: parsed.error.flatten(),
      });
    }

    // Must provide at least one field to update
    if (parsed.data.status === undefined && parsed.data.scheduledFor === undefined) {
      return res.status(400).json({
        ok: false,
        error: "Must provide status and/or scheduledFor to update",
      });
    }

    const db = getFirestore();
    if (!db) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }

    try {
      const itemPath = contentItemDocPath(tenantId as string, bucketId as string, itemId as string);
      const itemDoc = await db.doc(itemPath).get();

      if (!itemDoc.exists) {
        return res.status(404).json({ ok: false, error: "content item not found" });
      }

      // Build update object
      const now = new Date().toISOString();
      const updates: Record<string, unknown> = { updatedAt: now };

      if (parsed.data.status !== undefined) {
        updates.status = parsed.data.status;
      }
      if (parsed.data.scheduledFor !== undefined) {
        updates.scheduledFor = parsed.data.scheduledFor;
      }

      await db.doc(itemPath).update(updates);

      console.log(
        `[content/update] Updated item=${itemId} ` +
          `status=${parsed.data.status ?? "(unchanged)"} ` +
          `scheduledFor=${parsed.data.scheduledFor ?? "(unchanged)"}`
      );

      return res.status(200).json({
        ok: true,
        itemId,
        ...updates,
      });
    } catch (error) {
      console.error("[content/update] Error:", error);
      const errMsg = error instanceof Error ? error.message : String(error);
      return res.status(500).json({
        ok: false,
        error: "content update failed",
        details: errMsg,
      });
    }
  }
);

// ---------------------------------------------------------------------------
// Content Summary Endpoint (Counts across all buckets in tenant)
// ---------------------------------------------------------------------------

app.get(
  "/v1/tenants/:tenantId/content/summary",
  requireAuth,
  async (req, res) => {
    const authedTenantId = req.auth!.tenantId;
    const { tenantId } = req.params;

    if (authedTenantId !== tenantId) {
      return res.status(403).json({ ok: false, error: "forbidden" });
    }

    const db = getFirestore();
    if (!db) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }

    try {
      let generated = 0;
      let approved = 0;
      let rejected = 0;
      let scheduled = 0;
      let exported = 0;

      // Get all buckets for this tenant
      const bucketsSnapshot = await db
        .collection(`tenants/${tenantId}/buckets`)
        .get();

      // For each bucket, count contentItems by status
      for (const bucketDoc of bucketsSnapshot.docs) {
        const bucketId = bucketDoc.id;
        const itemsSnapshot = await db
          .collection(`tenants/${tenantId}/buckets/${bucketId}/contentItems`)
          .get();

        itemsSnapshot.docs.forEach((doc) => {
          const status = doc.data().status;
          if (status === "generated") generated++;
          else if (status === "approved") approved++;
          else if (status === "rejected") rejected++;
          else if (status === "scheduled") scheduled++;
          else if (status === "exported") exported++;
        });
      }

      return res.status(200).json({
        ok: true,
        generated,
        approved,
        rejected,
        scheduled,
        exported,
        total: generated + approved + rejected + scheduled + exported,
      });
    } catch (error: unknown) {
      console.error("[content/summary] Error:", error);
      const errMsg = error instanceof Error ? error.message : String(error);
      return res.status(500).json({
        ok: false,
        error: "failed to get content summary",
        details: errMsg,
      });
    }
  }
);

// ---------------------------------------------------------------------------
// Get Content by Business Profile
// GET /v1/tenants/:tenantId/business-profiles/:profileId/content
// Returns all contentItems across all buckets for a given business profile
// ---------------------------------------------------------------------------

app.get(
  "/v1/tenants/:tenantId/business-profiles/:profileId/content",
  requireAuth,
  async (req, res) => {
    const authedTenantId = req.auth!.tenantId;
    const { tenantId, profileId } = req.params;
    const { status, scheduledAfter, scheduledBefore } = req.query;

    if (authedTenantId !== tenantId) {
      return res.status(403).json({ ok: false, error: "forbidden" });
    }

    const db = getFirestore();
    if (!db) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }

    try {
      // Get all buckets for this profile
      const bucketsSnapshot = await db
        .collection(`tenants/${tenantId}/buckets`)
        .where("businessProfileId", "==", profileId)
        .get();

      const items: Array<Record<string, unknown>> = [];

      // For each bucket, get contentItems
      for (const bucketDoc of bucketsSnapshot.docs) {
        const bucketId = bucketDoc.id;
        const snapshot = await db
          .collection(`tenants/${tenantId}/buckets/${bucketId}/contentItems`)
          .get();

        for (const doc of snapshot.docs) {
          const itemData = doc.data();

          // Client-side filtering
          if (status && itemData.status !== status) continue;
          if (
            scheduledAfter &&
            (!itemData.scheduledFor || itemData.scheduledFor < scheduledAfter)
          )
            continue;
          if (
            scheduledBefore &&
            (!itemData.scheduledFor || itemData.scheduledFor > scheduledBefore)
          )
            continue;

          // Check if content data is on item doc (A/B winner) or nested variant (generated)
          let variantData = null;
          if (!itemData.postText) {
            const variantPath = contentItemCreativeDocPath(
              tenantId as string,
              bucketId,
              doc.id,
              "var_A"
            );
            const variantDoc = await db.doc(variantPath).get();
            variantData = variantDoc.exists ? variantDoc.data() : null;
          }

          // Use item data first (A/B winner), fall back to variant data (generated)
          const source = itemData.postText ? itemData : variantData;

          items.push({
            itemId: doc.id,
            bucketId,
            status: itemData.status || "generated",
            platformKey: itemData.platformKey,
            groupId: itemData.groupId || null,
            businessProfileId: itemData.businessProfileId || null,
            scheduledFor: itemData.scheduledFor || null,
            postText: source?.postText || null,
            inputPrompt: source?.inputPrompt || null,
            assets: source?.assets || [],
            providerKey: source?.providerKey || null,
            model: source?.model || null,
            createdAt: source?.createdAt || itemData.createdAt,
            updatedAt: source?.updatedAt || itemData.updatedAt,
          });
        }
      }

      // Sort: scheduled items first (by date), then unscheduled by createdAt
      items.sort((a, b) => {
        const aScheduled = a.scheduledFor as string | null;
        const bScheduled = b.scheduledFor as string | null;
        const aCreated = a.createdAt as string;
        const bCreated = b.createdAt as string;

        if (aScheduled && !bScheduled) return -1;
        if (!aScheduled && bScheduled) return 1;
        if (aScheduled && bScheduled) {
          return aScheduled.localeCompare(bScheduled);
        }
        return bCreated.localeCompare(aCreated);
      });

      return res.status(200).json({ ok: true, items });
    } catch (error: unknown) {
      console.error("[profile-content] Error:", error);
      const errMsg = error instanceof Error ? error.message : String(error);
      return res.status(500).json({
        ok: false,
        error: "failed to fetch profile content",
        details: errMsg,
      });
    }
  }
);

// ---------------------------------------------------------------------------
// Export Content as CSV (Phase 13)
// GET /v1/tenants/:tenantId/business-profiles/:profileId/content/export
// Returns CSV file for SocialPilot or Buffer bulk import
// ---------------------------------------------------------------------------

app.get(
  "/v1/tenants/:tenantId/business-profiles/:profileId/content/export",
  requireAuth,
  async (req, res) => {
    const authedTenantId = req.auth!.tenantId;
    const { tenantId, profileId } = req.params;
    const {
      format = "socialpilot",
      status = "scheduled",
      startDate,
      endDate,
    } = req.query;

    if (authedTenantId !== tenantId) {
      return res.status(403).json({ ok: false, error: "forbidden" });
    }

    // Validate format
    if (format !== "socialpilot" && format !== "buffer") {
      return res.status(400).json({
        ok: false,
        error: "Invalid format. Must be 'socialpilot' or 'buffer'",
      });
    }

    const db = getFirestore();
    if (!db) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }

    try {
      // Get business profile name for filename
      const profileDoc = await db
        .doc(businessProfileDocPath(tenantId as string, profileId as string))
        .get();
      const profileName = profileDoc.exists
        ? (profileDoc.data()?.name as string | undefined)
        : undefined;

      // Get all buckets for this profile
      const bucketsSnapshot = await db
        .collection(`tenants/${tenantId}/buckets`)
        .where("businessProfileId", "==", profileId)
        .get();

      // Use ContentItem type for proper typing
      const items: ContentItem[] = [];

      // For each bucket, get contentItems
      for (const bucketDoc of bucketsSnapshot.docs) {
        const bucketId = bucketDoc.id;
        const snapshot = await db
          .collection(`tenants/${tenantId}/buckets/${bucketId}/contentItems`)
          .get();

        for (const doc of snapshot.docs) {
          const itemData = doc.data();

          // Filter by status
          if (status && itemData.status !== status) continue;

          // Filter by date range
          if (startDate && (!itemData.scheduledFor || itemData.scheduledFor < startDate)) continue;
          if (endDate && (!itemData.scheduledFor || itemData.scheduledFor > endDate)) continue;

          // Check if content data is on item doc (A/B winner) or nested variant (generated)
          let variantData = null;
          if (!itemData.postText) {
            const variantPath = contentItemCreativeDocPath(
              tenantId as string,
              bucketId,
              doc.id,
              "var_A"
            );
            const variantDoc = await db.doc(variantPath).get();
            variantData = variantDoc.exists ? variantDoc.data() : null;
          }

          // Use item data first (A/B winner), fall back to variant data (generated)
          const source = itemData.postText ? itemData : variantData;
          if (!source?.postText) continue; // Skip items without content

          // Get image URI from assets if available
          let imageUri: string | null = null;
          if (source.assets && source.assets.length > 0) {
            const imageAsset = source.assets.find(
              (a: { kind: string; uri?: string }) => a.kind === "image"
            );
            if (imageAsset?.uri) {
              imageUri = imageAsset.uri;
            }
          }

          items.push({
            id: doc.id,
            tenantId: tenantId as string,
            bucketId,
            businessProfileId: itemData.businessProfileId || (profileId as string),
            groupId: itemData.groupId || doc.id,
            platform: itemData.platformKey || "facebook",
            status: (itemData.status || "generated") as ContentItemStatus,
            inputPrompt: source.inputPrompt || "",
            postText: source.postText,
            imageUri,
            providerKey: source.providerKey || "unknown",
            model: source.model,
            scheduledFor: itemData.scheduledFor || null,
            createdAt: source.createdAt || itemData.createdAt,
            updatedAt: source.updatedAt || itemData.updatedAt,
          });
        }
      }

      // Sort by scheduled date
      items.sort((a, b) => {
        if (a.scheduledFor && b.scheduledFor) {
          return a.scheduledFor.localeCompare(b.scheduledFor);
        }
        if (a.scheduledFor && !b.scheduledFor) return -1;
        if (!a.scheduledFor && b.scheduledFor) return 1;
        return 0;
      });

      // Generate signed URLs for images
      const getSignedUrl = async (gcsUri: string): Promise<string> => {
        try {
          const result = await getSignedUrlFromGcs({
            gsUri: gcsUri,
            expiresInMs: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
          });
          return result.url;
        } catch {
          return "";
        }
      };

      // Generate CSV
      const csv = await generateCSV(items, {
        format: format as ExportFormat,
        getSignedUrl,
      });

      // Generate filename
      const filename = getExportFilename(format as ExportFormat, profileName);

      // Return CSV file
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      return res.status(200).send(csv);
    } catch (error: unknown) {
      console.error("[content-export] Error:", error);
      const errMsg = error instanceof Error ? error.message : String(error);
      return res.status(500).json({
        ok: false,
        error: "failed to export content",
        details: errMsg,
      });
    }
  }
);

// ---------------------------------------------------------------------------
// Creative Image Asset Generation Endpoint (Milestone 7E.4)
// ---------------------------------------------------------------------------

app.post("/v1/creative/image-asset", requireAuth, async (req, res) => {
  // Validate request body
  const parsed = GenerateImageAssetSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: "Invalid request body",
      details: parsed.error.flatten(),
    });
  }

  // Tenant binding: body tenantId must match authenticated tenant
  const authedTenantId = req.auth!.tenantId;
  if (parsed.data.tenantId !== authedTenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  // Rate limit: 20 requests per minute per tenant
  if (!rateLimit(`${authedTenantId}:image-asset`, 20, 60000)) {
    return res.status(429).json({ ok: false, error: "Rate limit exceeded. Try again later." });
  }

  try {
    const result = await generateCreativeImageAsset({
      tenantId: parsed.data.tenantId,
      bucketId: parsed.data.bucketId,
      retestId: parsed.data.retestId,
      variantId: parsed.data.variantId,
      runId: parsed.data.runId,
      imagePrompt: parsed.data.imagePrompt,
      providerKey: parsed.data.providerKey,
      model: parsed.data.model,
    });

    // Log success
    console.log(
      `[image-asset] generated: tenant=${redactId(parsed.data.tenantId)} bucket=${redactId(parsed.data.bucketId)} retest=${redactId(parsed.data.retestId)} variant=${parsed.data.variantId} uri=[redacted]`
    );

    return res.status(200).json({
      ok: true,
      result,
    });
  } catch (error: unknown) {
    // Map typed errors to HTTP codes
    if (error instanceof FirestoreUnavailableError) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    if (error instanceof StorageUnavailableError) {
      return res.status(503).json({
        ok: false,
        error: "storage unavailable",
        details: error.message,
      });
    }
    if (error instanceof VariantNotFoundError) {
      return res.status(404).json({
        ok: false,
        error: "variant not found",
        details: error.message,
      });
    }
    if (error instanceof VariantValidationError) {
      return res.status(400).json({
        ok: false,
        error: "variant validation failed",
        details: error.message,
      });
    }
    // Fallback for Firebase credential errors
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    // Generic error
    const errMsg = error instanceof Error ? error.message : String(error);
    return res.status(500).json({
      ok: false,
      error: "image asset generation failed",
      details: errMsg,
    });
  }
});

// ---------------------------------------------------------------------------
// Creative Video Asset Generation Endpoint (Milestone 7F)
// ---------------------------------------------------------------------------

app.post("/v1/creative/video-asset", requireAuth, async (req, res) => {
  // Validate request body
  const parsed = GenerateVideoAssetSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: "Invalid request body",
      details: parsed.error.flatten(),
    });
  }

  // Tenant binding: body tenantId must match authenticated tenant
  const authedTenantId = req.auth!.tenantId;
  if (parsed.data.tenantId !== authedTenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  // Rate limit: 10 requests per minute per tenant
  if (!rateLimit(`${authedTenantId}:video-asset`, 10, 60000)) {
    return res.status(429).json({ ok: false, error: "Rate limit exceeded. Try again later." });
  }

  try {
    const result = await generateCreativeVideoAsset({
      tenantId: parsed.data.tenantId,
      bucketId: parsed.data.bucketId,
      retestId: parsed.data.retestId,
      variantId: parsed.data.variantId,
      runId: parsed.data.runId,
      videoPrompt: parsed.data.videoPrompt,
      providerKey: parsed.data.providerKey,
      model: parsed.data.model,
      durationSec: parsed.data.durationSec,
    });

    // Log success
    console.log(
      `[video-asset] generated: tenant=${redactId(parsed.data.tenantId)} bucket=${redactId(parsed.data.bucketId)} retest=${redactId(parsed.data.retestId)} variant=${parsed.data.variantId} uri=[redacted]`
    );

    return res.status(200).json({
      ok: true,
      result,
    });
  } catch (error: unknown) {
    // Map typed errors to HTTP codes
    if (error instanceof FirestoreUnavailableError) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    if (error instanceof StorageUnavailableError) {
      return res.status(503).json({
        ok: false,
        error: "storage unavailable",
        details: error.message,
      });
    }
    if (error instanceof VariantNotFoundError) {
      return res.status(404).json({
        ok: false,
        error: "variant not found",
        details: error.message,
      });
    }
    if (error instanceof VariantValidationError) {
      return res.status(400).json({
        ok: false,
        error: "variant validation failed",
        details: error.message,
      });
    }
    // Fallback for Firebase credential errors
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    // Generic error
    const errMsg = error instanceof Error ? error.message : String(error);
    return res.status(500).json({
      ok: false,
      error: "video asset generation failed",
      details: errMsg,
    });
  }
});

// ---------------------------------------------------------------------------
// Publish PostDraft Endpoint (Milestone 7G)
// ---------------------------------------------------------------------------

app.post("/v1/publish/postdraft", requireAuth, async (req, res) => {
  const parsed = PublishPostDraftSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: "Invalid request body",
      details: parsed.error.flatten(),
    });
  }

  // Tenant binding: body tenantId must match authenticated tenant
  const authedTenantId = req.auth!.tenantId;
  if (parsed.data.tenantId !== authedTenantId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  try {
    const result = await publishPostDraft({
      tenantId: parsed.data.tenantId,
      bucketId: parsed.data.bucketId,
      runId: parsed.data.runId,
      postDraftId: parsed.data.postDraftId,
      organizationUrn: parsed.data.organizationUrn,
      platformKey: parsed.data.platformKey,
      pageId: parsed.data.pageId,
    });

    console.log(
      `[publish/postdraft] published: tenant=${redactId(parsed.data.tenantId)} bucket=${redactId(parsed.data.bucketId)} run=${redactId(parsed.data.runId)} draft=${redactId(parsed.data.postDraftId)} urn=[redacted]`
    );

    return res.status(200).json({ ok: true, result });
  } catch (error: unknown) {
    if (error instanceof FirestoreUnavailableError) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    if (error instanceof PostDraftNotFoundError) {
      return res.status(404).json({
        ok: false,
        error: "postdraft not found",
        details: error.message,
      });
    }
    if (error instanceof PostDraftValidationError) {
      return res.status(400).json({
        ok: false,
        error: "postdraft validation failed",
        details: error.message,
      });
    }
    if (error instanceof PostDraftNoTextError) {
      return res.status(400).json({
        ok: false,
        error: "postdraft has no text",
        details: error.message,
      });
    }
    if (error instanceof ConnectorAuthError) {
      return res.status(401).json({
        ok: false,
        error: "connector not authenticated",
        details: error.message,
      });
    }
    if (error instanceof ConnectorRateLimitError) {
      return res.status(429).json({
        ok: false,
        error: "rate limit exceeded",
        details: error.message,
      });
    }
    if (error instanceof ConnectorUnavailableError) {
      return res.status(503).json({
        ok: false,
        error: "connector unavailable",
        details: error.message,
      });
    }
    if (error instanceof ConnectorValidationError) {
      return res.status(400).json({
        ok: false,
        error: "connector validation failed",
        details: error.message,
      });
    }
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    const errMsg = error instanceof Error ? error.message : String(error);
    return res.status(500).json({
      ok: false,
      error: "publish failed",
      details: errMsg,
    });
  }
});

// ---------------------------------------------------------------------------
// Signed URL Generation Endpoint
// ---------------------------------------------------------------------------

const SignedUrlSchema = z.object({
  uri: z.string().startsWith("gs://"),
});

app.get("/v1/assets/signed-url", requireAuth, async (req, res) => {
  const uri = req.query.uri;

  if (!uri || typeof uri !== "string") {
    return res.status(400).json({ ok: false, error: "uri query param required" });
  }

  const parsed = SignedUrlSchema.safeParse({ uri });
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: "invalid GCS URI format",
      details: parsed.error.flatten(),
    });
  }

  // Tenant scoping: verify the GCS path belongs to the authenticated tenant
  const gsMatch = parsed.data.uri.match(/^gs:\/\/[^/]+\/(.+)$/);
  if (!gsMatch || !gsMatch[1]) {
    return res.status(400).json({ ok: false, error: "invalid GCS URI format" });
  }
  const objectPath = gsMatch[1];
  const tenantPrefix = `tenants/${req.auth!.tenantId}/`;
  if (!objectPath.startsWith(tenantPrefix)) {
    return res.status(403).json({ ok: false, error: "access denied to this resource" });
  }

  try {
    const result = await getSignedUrlFromGcs({ gsUri: parsed.data.uri });
    return res.status(200).json({
      ok: true,
      url: result.url,
      expiresAt: result.expiresAt,
    });
  } catch (error: unknown) {
    if (error instanceof StorageUnavailableError) {
      return res.status(503).json({
        ok: false,
        error: "storage unavailable",
        details: error.message,
      });
    }
    if (isFirebaseUnavailableError(error)) {
      return res.status(503).json({ ok: false, error: "firebase unavailable" });
    }
    const errMsg = error instanceof Error ? error.message : String(error);
    return res.status(500).json({
      ok: false,
      error: "failed to generate signed URL",
      details: errMsg,
    });
  }
});

const port = Number(process.env.PORT ?? 8080);
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`[cloudrun-api] listening on http://localhost:${port}`);
});
