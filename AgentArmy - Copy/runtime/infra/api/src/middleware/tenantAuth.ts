import { Request, Response, NextFunction } from "express";
import { verifyTokenAndGetTenant, getFirestore } from "@agentarmy/firebase";

// Extend Express Request to include auth context
declare global {
  namespace Express {
    interface Request {
      auth?: {
        uid: string;
        email: string;
        tenantId: string;
      };
    }
  }
}

// ── Beta whitelist cache ──────────────────────────────────────────────
const BETA_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
let betaEmailCache: Set<string> | null = null;
let betaCacheLoadedAt = 0;

async function loadBetaWhitelist(): Promise<Set<string>> {
  const now = Date.now();
  if (betaEmailCache && now - betaCacheLoadedAt < BETA_CACHE_TTL_MS) {
    return betaEmailCache;
  }

  const db = getFirestore();
  if (!db) {
    console.error("[betaWhitelist] Firestore unavailable — denying by default");
    return new Set();
  }

  try {
    const snap = await db.collection("allowlist").where("approved", "==", true).get();
    const emails = new Set<string>();
    for (const doc of snap.docs) {
      emails.add(doc.id.toLowerCase());
    }
    betaEmailCache = emails;
    betaCacheLoadedAt = now;
    console.log(`[betaWhitelist] Loaded ${emails.size} allowed emails`);
    return emails;
  } catch (error) {
    console.error(
      "[betaWhitelist] Failed to load whitelist:",
      error instanceof Error ? error.message : error
    );
    // If we have a stale cache, use it rather than locking everyone out
    if (betaEmailCache) {
      console.warn("[betaWhitelist] Using stale cache as fallback");
      return betaEmailCache;
    }
    return new Set();
  }
}

/**
 * Verifies Firebase ID token from Authorization header and attaches
 * verified user info (uid, email, tenantId) to req.auth.
 * Returns 401 if token is missing, invalid, or user has no tenant.
 * In production, also checks that the user's email is in the beta whitelist.
 */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({
      ok: false,
      error: "Missing or invalid Authorization header",
    });
  }

  const idToken = authHeader.slice(7);

  try {
    const user = await verifyTokenAndGetTenant(idToken);

    // Beta whitelist check — production only
    if (process.env.NODE_ENV === "production") {
      const allowed = await loadBetaWhitelist();
      if (!allowed.has(user.email.toLowerCase())) {
        const redacted = user.email
          ? `${user.email.slice(0, 3)}***@${user.email.split("@")[1] || "***"}`
          : "unknown";
        console.warn(`[requireAuth] Beta access denied for ${redacted}`);
        return res.status(403).json({
          ok: false,
          error: "Beta access restricted. Contact support for access.",
        });
      }
    }

    req.auth = user;
    next();
  } catch (error) {
    console.error(
      "[requireAuth] Token verification failed:",
      error instanceof Error ? error.message : error
    );
    return res.status(401).json({
      ok: false,
      error: "Invalid or expired token",
    });
  }
}
