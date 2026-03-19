/**
 * Cloud Storage upload helper for @agentarmy/firebase.
 * Uploads byte buffers to GCS and returns gs:// URIs.
 */

import admin from "firebase-admin";
import { initFirebase } from "./index.js";

// ---------------------------------------------------------------------------
// Error
// ---------------------------------------------------------------------------

/**
 * Thrown when Cloud Storage is unavailable or upload fails.
 */
export class StorageUnavailableError extends Error {
  override readonly name = "StorageUnavailableError" as const;

  constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace?.(this, StorageUnavailableError);
  }
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface UploadBufferParams {
  /** Object path in bucket (no leading slash). e.g. "tenants/t1/images/abc.png" */
  objectPath: string;
  /** Raw bytes to upload */
  buffer: Uint8Array | Buffer;
  /** MIME type. e.g. "image/png" */
  contentType: string;
  /** Optional bucket name. Defaults to FIREBASE_STORAGE_BUCKET env var. */
  bucket?: string;
}

export interface UploadBufferResult {
  /** Full gs:// URI. e.g. "gs://my-bucket/path/to/file.png" */
  gsUri: string;
  /** Bucket name used */
  bucket: string;
  /** Object path used */
  objectPath: string;
}

// ---------------------------------------------------------------------------
// Upload Function
// ---------------------------------------------------------------------------

/**
 * Uploads a buffer to Cloud Storage and returns the gs:// URI.
 *
 * @throws {StorageUnavailableError} if bucket not configured or upload fails
 */
export async function uploadBufferToGcs(
  params: UploadBufferParams
): Promise<UploadBufferResult> {
  // Determine bucket
  const bucketName = params.bucket ?? process.env.FIREBASE_STORAGE_BUCKET;
  if (!bucketName || bucketName.trim().length === 0) {
    throw new StorageUnavailableError("FIREBASE_STORAGE_BUCKET not configured");
  }

  // Validate objectPath
  if (!params.objectPath || params.objectPath.trim().length === 0) {
    throw new StorageUnavailableError("objectPath must be specified");
  }

  // Ensure Firebase initialized (safe - never throws)
  initFirebase();

  try {
    const bucket = admin.storage().bucket(bucketName);
    const file = bucket.file(params.objectPath);

    await file.save(Buffer.from(params.buffer), {
      contentType: params.contentType,
      metadata: {
        contentType: params.contentType,
      },
    });

    return {
      gsUri: `gs://${bucketName}/${params.objectPath}`,
      bucket: bucketName,
      objectPath: params.objectPath,
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? `Storage upload failed: ${error.message}`
        : "Storage upload failed: unknown error";
    throw new StorageUnavailableError(message);
  }
}

// ---------------------------------------------------------------------------
// Signed URL Generation
// ---------------------------------------------------------------------------

export interface GetSignedUrlParams {
  /** Full gs:// URI. e.g. "gs://my-bucket/path/to/file.png" */
  gsUri: string;
  /** Expiry time in milliseconds. Defaults to 1 hour (3600000ms). */
  expiresInMs?: number;
}

export interface GetSignedUrlResult {
  /** Signed HTTP(S) URL for direct browser access */
  url: string;
  /** ISO 8601 timestamp when the URL expires */
  expiresAt: string;
}

/**
 * Generates a signed URL for a GCS object.
 * The signed URL allows temporary read access without authentication.
 *
 * @throws {StorageUnavailableError} if URI format is invalid or signing fails
 */
export async function getSignedUrlFromGcs(
  params: GetSignedUrlParams
): Promise<GetSignedUrlResult> {
  // Parse gs:// URI
  const match = params.gsUri.match(/^gs:\/\/([^/]+)\/(.+)$/);
  if (!match || !match[1] || !match[2]) {
    throw new StorageUnavailableError("Invalid GCS URI format");
  }

  const bucketName = match[1];
  const objectPath = match[2];

  // Ensure Firebase initialized
  initFirebase();

  try {
    const bucket = admin.storage().bucket(bucketName);
    const file = bucket.file(objectPath);

    const expiresInMs = params.expiresInMs ?? 60 * 60 * 1000; // 1 hour default
    const expiresAt = new Date(Date.now() + expiresInMs);

    const [signedUrl] = await file.getSignedUrl({
      action: "read",
      expires: expiresAt,
    });

    return {
      url: signedUrl,
      expiresAt: expiresAt.toISOString(),
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? `Failed to generate signed URL: ${error.message}`
        : "Failed to generate signed URL: unknown error";
    throw new StorageUnavailableError(message);
  }
}
