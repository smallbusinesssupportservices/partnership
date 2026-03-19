import admin from "firebase-admin";
import fs from "node:fs";

let isInitialized = false;

export function initFirebase(): { initialized: boolean } {
  if (isInitialized) {
    return { initialized: true };
  }

  try {
    const credEnv = process.env.FIREBASE_CREDENTIALS;
    if (credEnv) {
      let serviceAccount;
      const trimmed = credEnv.trim();
      if (trimmed.startsWith("{")) {
        // Raw JSON string
        serviceAccount = JSON.parse(trimmed);
      } else if (trimmed.includes("/") || trimmed.includes("\\") || trimmed.endsWith(".json")) {
        // File path
        serviceAccount = JSON.parse(fs.readFileSync(trimmed, "utf8"));
      } else {
        // Base64-encoded JSON
        serviceAccount = JSON.parse(Buffer.from(trimmed, "base64").toString("utf8"));
      }
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: process.env.FIREBASE_PROJECT_ID || serviceAccount.project_id,
      });
    } else {
      // ADC fallback (works for Firestore/Auth but NOT signed URLs)
      admin.initializeApp();
    }
    isInitialized = true;
    return { initialized: true };
  } catch (error) {
    console.error("[initFirebase] Failed to initialize:", error);
    return { initialized: false };
  }
}

export type FirestoreAccessResult =
  | { initialized: true; firestoreAccessible: true }
  | { initialized: true; firestoreAccessible: false; reason: "firestore_error" }
  | { initialized: false; firestoreAccessible: false; reason: "not_initialized" };

/**
 * Non-throwing probe to test actual Firestore accessibility.
 * Returns both initialized and firestoreAccessible in one result.
 */
export function testFirestoreAccess(): FirestoreAccessResult {
  const result = initFirebase();
  if (!result.initialized) {
    return { initialized: false, firestoreAccessible: false, reason: "not_initialized" };
  }

  try {
    admin.firestore();
    return { initialized: true, firestoreAccessible: true };
  } catch {
    return { initialized: true, firestoreAccessible: false, reason: "firestore_error" };
  }
}

/**
 * Returns Firestore instance or null if unavailable.
 * Uses the same admin instance as initFirebase().
 */
export function getFirestore(): FirebaseFirestore.Firestore | null {
  const result = initFirebase();
  if (!result.initialized) {
    return null;
  }

  try {
    return admin.firestore();
  } catch {
    return null;
  }
}

// Path helpers
export * from "./paths.js";

// Storage helpers
export * from "./storage.js";

// Auth helpers
export * from "./auth.js";
