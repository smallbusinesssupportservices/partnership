/**
 * LinkedIn connector for @agentarmy/connectors.
 * Supports posting as organization (Company Page) or member (personal profile).
 * Uses manual env secrets and REAL LinkedIn API.
 */

import {
  ConnectorAuthError,
  ConnectorRateLimitError,
  ConnectorUnavailableError,
  ConnectorValidationError,
} from "./errors.js";

export interface LinkedInPostRequest {
  organizationUrn: string;
  text: string;
}

export interface LinkedInPostResult {
  platformKey: "linkedin";
  organizationUrn: string;
  remotePostUrn: string;
  postedAt: string;
}

export interface LinkedInMemberPostRequest {
  text: string;
}

export interface LinkedInMemberPostResult {
  platformKey: "linkedin";
  authorUrn: string;
  remotePostUrn: string;
  postedAt: string;
}

/**
 * Post text to a LinkedIn organization page using the v2 API.
 * Requires env vars:
 *   - LINKEDIN_ACCESS_TOKEN: OAuth2 access token with w_organization_social scope
 *
 * LinkedIn API docs: https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api
 */
export async function postTextToOrganization(
  req: LinkedInPostRequest
): Promise<LinkedInPostResult> {
  const accessToken = process.env.LINKEDIN_ACCESS_TOKEN;
  if (!accessToken) {
    throw new ConnectorAuthError("linkedin", "LINKEDIN_ACCESS_TOKEN not set");
  }

  if (!req.text || req.text.trim().length === 0) {
    throw new ConnectorValidationError("Post text cannot be empty");
  }

  if (!req.organizationUrn) {
    throw new ConnectorValidationError("organizationUrn is required");
  }

  // Validate URN format: urn:li:organization:{id}
  if (!req.organizationUrn.startsWith("urn:li:organization:")) {
    throw new ConnectorValidationError(
      `Invalid organizationUrn format: expected urn:li:organization:{id}, got ${req.organizationUrn}`
    );
  }

  // LinkedIn Posts API v2 endpoint
  const url = "https://api.linkedin.com/v2/posts";

  const body = {
    author: req.organizationUrn,
    lifecycleState: "PUBLISHED",
    visibility: "PUBLIC",
    distribution: {
      feedDistribution: "MAIN_FEED",
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    commentary: req.text,
  };

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
        "LinkedIn-Version": "202401",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    // Network error or timeout
    throw new ConnectorUnavailableError(
      "linkedin",
      `Network error: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  // Parse common failure modes
  if (response.status === 401) {
    throw new ConnectorAuthError("linkedin", "Invalid or expired access token");
  }

  if (response.status === 403) {
    throw new ConnectorAuthError(
      "linkedin",
      "Forbidden: token may lack w_organization_social scope"
    );
  }

  if (response.status === 429) {
    const retryAfter = response.headers.get("Retry-After");
    throw new ConnectorRateLimitError(
      "linkedin",
      retryAfter ? parseInt(retryAfter, 10) : undefined
    );
  }

  if (response.status >= 500) {
    throw new ConnectorUnavailableError(
      "linkedin",
      `LinkedIn API returned ${response.status}`
    );
  }

  if (!response.ok) {
    // 4xx validation error
    let details = "";
    try {
      const errorBody = await response.json();
      details = JSON.stringify(errorBody);
    } catch {
      details = await response.text().catch(() => "");
    }
    throw new ConnectorValidationError(
      `LinkedIn API error ${response.status}: ${details}`
    );
  }

  // Success: Extract post URN from response
  // Try headers first, then fallback to body
  let remotePostUrn: string | undefined;

  // Try x-restli-id header (LinkedIn's standard)
  remotePostUrn = response.headers.get("x-restli-id") ?? undefined;

  // Fallback: try location header
  if (!remotePostUrn) {
    remotePostUrn = response.headers.get("location") ?? undefined;
  }

  // Fallback: try response body
  if (!remotePostUrn) {
    try {
      const respBody = await response.json();
      remotePostUrn = respBody.id ?? respBody.urn ?? undefined;
    } catch {
      // ignore parse errors
    }
  }

  // Throw only if all methods fail
  if (!remotePostUrn) {
    throw new ConnectorValidationError(
      "LinkedIn API did not return post URN in response (checked headers and body)"
    );
  }

  const postedAt = new Date().toISOString();

  return {
    platformKey: "linkedin",
    organizationUrn: req.organizationUrn,
    remotePostUrn,
    postedAt,
  };
}

// ---------------------------------------------------------------------------
// Member Posting (personal profile)
// ---------------------------------------------------------------------------

/**
 * Get the current member's author URN.
 * Priority:
 * 1. LINKEDIN_MEMBER_URN env (for testing when identity endpoints are inaccessible)
 * 2. /v2/userinfo (OIDC)
 * 3. /v2/me (fallback)
 */
async function getMemberAuthorUrn(accessToken: string): Promise<string> {
  // Check for hardcoded URN (testing override)
  const envUrn = process.env.LINKEDIN_MEMBER_URN;
  if (envUrn) {
    return envUrn;
  }

  // Try /v2/userinfo first (OIDC endpoint)
  const userinfoResult = await tryUserinfo(accessToken);
  if (userinfoResult) {
    return userinfoResult;
  }

  // Fallback to /v2/me
  return fetchMeEndpoint(accessToken);
}

/**
 * Try GET /v2/userinfo and return urn:li:person:{sub} if successful.
 * Returns null on 403 or missing sub (triggers fallback).
 * Throws on 401/429/5xx.
 */
async function tryUserinfo(accessToken: string): Promise<string | null> {
  let response: Response;
  try {
    response = await fetch("https://api.linkedin.com/v2/userinfo", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    throw new ConnectorUnavailableError(
      "linkedin",
      `Network error: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  if (response.status === 401) {
    throw new ConnectorAuthError("linkedin", "Invalid or expired access token");
  }
  if (response.status === 403) {
    // Fallback to /v2/me
    return null;
  }
  if (response.status === 429) {
    const retryAfter = response.headers.get("Retry-After");
    throw new ConnectorRateLimitError(
      "linkedin",
      retryAfter ? parseInt(retryAfter, 10) : undefined
    );
  }
  if (response.status >= 500) {
    throw new ConnectorUnavailableError(
      "linkedin",
      `LinkedIn API returned ${response.status}`
    );
  }
  if (!response.ok) {
    // Other 4xx: fallback to /v2/me
    return null;
  }

  const body = await response.json();
  const sub = body.sub;
  if (!sub) {
    // Missing sub: fallback to /v2/me
    return null;
  }

  return `urn:li:person:${sub}`;
}

/**
 * GET /v2/me and return urn:li:person:{id}.
 * Throws on any error.
 */
async function fetchMeEndpoint(accessToken: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch("https://api.linkedin.com/v2/me", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "X-Restli-Protocol-Version": "2.0.0",
      },
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    throw new ConnectorUnavailableError(
      "linkedin",
      `Network error: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  if (response.status === 401) {
    throw new ConnectorAuthError("linkedin", "Invalid or expired access token");
  }
  if (response.status === 403) {
    throw new ConnectorAuthError(
      "linkedin",
      "Forbidden: token may lack r_liteprofile scope"
    );
  }
  if (response.status === 429) {
    const retryAfter = response.headers.get("Retry-After");
    throw new ConnectorRateLimitError(
      "linkedin",
      retryAfter ? parseInt(retryAfter, 10) : undefined
    );
  }
  if (response.status >= 500) {
    throw new ConnectorUnavailableError(
      "linkedin",
      `LinkedIn API returned ${response.status}`
    );
  }
  if (!response.ok) {
    let details = "";
    try {
      const errorBody = await response.json();
      details = JSON.stringify(errorBody);
    } catch {
      details = await response.text().catch(() => "");
    }
    throw new ConnectorValidationError(
      `LinkedIn /v2/me error ${response.status}: ${details}`
    );
  }

  const body = await response.json();
  const memberId = body.id;
  if (!memberId) {
    throw new ConnectorValidationError(
      "LinkedIn /v2/me did not return id field"
    );
  }

  return `urn:li:person:${memberId}`;
}

/**
 * Post text as the member associated with LINKEDIN_ACCESS_TOKEN.
 * Requires env vars:
 *   - LINKEDIN_ACCESS_TOKEN: OAuth2 access token with w_member_social scope
 *
 * LinkedIn API docs: https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api
 */
export async function postTextAsMember(
  req: LinkedInMemberPostRequest
): Promise<LinkedInMemberPostResult> {
  const accessToken = process.env.LINKEDIN_ACCESS_TOKEN;
  if (!accessToken) {
    throw new ConnectorAuthError("linkedin", "LINKEDIN_ACCESS_TOKEN not set");
  }

  if (!req.text || req.text.trim().length === 0) {
    throw new ConnectorValidationError("Post text cannot be empty");
  }

  // Resolve member URN via /v2/me
  const authorUrn = await getMemberAuthorUrn(accessToken);

  // LinkedIn Posts API v2 endpoint
  const url = "https://api.linkedin.com/v2/posts";

  const body = {
    author: authorUrn,
    lifecycleState: "PUBLISHED",
    visibility: "PUBLIC",
    distribution: {
      feedDistribution: "MAIN_FEED",
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    commentary: req.text,
  };

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
        "LinkedIn-Version": "202401",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    throw new ConnectorUnavailableError(
      "linkedin",
      `Network error: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  // Same error handling as org posting
  if (response.status === 401) {
    throw new ConnectorAuthError("linkedin", "Invalid or expired access token");
  }
  if (response.status === 403) {
    throw new ConnectorAuthError(
      "linkedin",
      "Forbidden: token may lack w_member_social scope"
    );
  }
  if (response.status === 429) {
    const retryAfter = response.headers.get("Retry-After");
    throw new ConnectorRateLimitError(
      "linkedin",
      retryAfter ? parseInt(retryAfter, 10) : undefined
    );
  }
  if (response.status >= 500) {
    throw new ConnectorUnavailableError(
      "linkedin",
      `LinkedIn API returned ${response.status}`
    );
  }
  if (!response.ok) {
    let details = "";
    try {
      const errorBody = await response.json();
      details = JSON.stringify(errorBody);
    } catch {
      details = await response.text().catch(() => "");
    }
    throw new ConnectorValidationError(
      `LinkedIn API error ${response.status}: ${details}`
    );
  }

  // Extract post URN using same pattern as org posting
  let remotePostUrn: string | undefined;
  remotePostUrn = response.headers.get("x-restli-id") ?? undefined;
  if (!remotePostUrn) {
    remotePostUrn = response.headers.get("location") ?? undefined;
  }
  if (!remotePostUrn) {
    try {
      const respBody = await response.json();
      remotePostUrn = respBody.id ?? respBody.urn ?? undefined;
    } catch {
      // ignore parse errors
    }
  }
  if (!remotePostUrn) {
    throw new ConnectorValidationError(
      "LinkedIn API did not return post URN in response (checked headers and body)"
    );
  }

  const postedAt = new Date().toISOString();

  return {
    platformKey: "linkedin",
    authorUrn,
    remotePostUrn,
    postedAt,
  };
}
