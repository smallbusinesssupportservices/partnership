/**
 * Facebook Page connector for @agentarmy/connectors.
 * Supports posting to Facebook Pages using Page Access Token.
 * Uses manual env secrets and REAL Facebook Graph API.
 */

import {
  ConnectorAuthError,
  ConnectorRateLimitError,
  ConnectorUnavailableError,
  ConnectorValidationError,
} from "./errors.js";

export interface FacebookPagePostRequest {
  pageId?: string;
  message: string;
}

export interface FacebookPagePostResult {
  platformKey: "facebook";
  pageId: string;
  remotePostId: string;
  postedAt: string;
}

/**
 * Post text to a Facebook Page using the Graph API.
 * Requires env vars:
 *   - FACEBOOK_PAGE_ACCESS_TOKEN: Page Access Token with pages_manage_posts permission
 *   - FACEBOOK_PAGE_ID: (optional) fallback if req.pageId not provided
 *   - FACEBOOK_GRAPH_VERSION: (optional) Graph API version, default "v19.0"
 *
 * Facebook Graph API docs: https://developers.facebook.com/docs/pages-api/posts
 */
export async function postTextToFacebookPage(
  req: FacebookPagePostRequest
): Promise<FacebookPagePostResult> {
  const accessToken = process.env.FACEBOOK_PAGE_ACCESS_TOKEN;
  if (!accessToken) {
    throw new ConnectorAuthError(
      "facebook",
      "FACEBOOK_PAGE_ACCESS_TOKEN not set"
    );
  }

  if (!req.message || req.message.trim().length === 0) {
    throw new ConnectorValidationError("Post message cannot be empty");
  }

  const pageId = req.pageId ?? process.env.FACEBOOK_PAGE_ID;
  if (!pageId) {
    throw new ConnectorValidationError(
      "pageId required (param or FACEBOOK_PAGE_ID env)"
    );
  }

  const graphVersion = process.env.FACEBOOK_GRAPH_VERSION ?? "v19.0";
  const url = `https://graph.facebook.com/${graphVersion}/${pageId}/feed`;

  // Build form-urlencoded body
  const body = new URLSearchParams();
  body.append("message", req.message);
  body.append("access_token", accessToken);

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    throw new ConnectorUnavailableError(
      "facebook",
      `Network error: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  // Handle errors
  if (!response.ok) {
    let errorDetails = "";
    let graphError: {
      error?: {
        message?: string;
        type?: string;
        code?: number;
        error_subcode?: number;
        fbtrace_id?: string;
      };
    } | null = null;

    try {
      graphError = await response.json();
      if (graphError?.error) {
        const e = graphError.error;
        errorDetails = `${e.type ?? "Error"}: ${e.message ?? "Unknown error"}`;
        if (e.code) errorDetails += ` (code: ${e.code})`;
        if (e.error_subcode) errorDetails += ` (subcode: ${e.error_subcode})`;
      }
    } catch {
      errorDetails = await response.text().catch(() => "");
    }

    if (response.status === 401 || response.status === 403) {
      throw new ConnectorAuthError(
        "facebook",
        errorDetails || `Auth error ${response.status}`
      );
    }

    if (response.status === 429) {
      const retryAfter = response.headers.get("Retry-After");
      throw new ConnectorRateLimitError(
        "facebook",
        retryAfter ? parseInt(retryAfter, 10) : undefined
      );
    }

    if (response.status >= 500) {
      throw new ConnectorUnavailableError(
        "facebook",
        `Facebook API returned ${response.status}: ${errorDetails}`
      );
    }

    // Other 4xx
    throw new ConnectorValidationError(
      `Facebook API error ${response.status}: ${errorDetails}`
    );
  }

  // Success: extract post ID
  const respBody = await response.json();
  const remotePostId = respBody.id;
  if (!remotePostId) {
    throw new ConnectorValidationError(
      "Facebook API did not return post id in response"
    );
  }

  const postedAt = new Date().toISOString();

  return {
    platformKey: "facebook",
    pageId,
    remotePostId,
    postedAt,
  };
}
