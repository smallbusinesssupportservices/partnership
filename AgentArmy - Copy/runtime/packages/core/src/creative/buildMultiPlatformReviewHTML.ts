/**
 * HTML builder for multi-platform review page.
 * Shows Facebook, Instagram, LinkedIn content side-by-side with shared image.
 * Pure function with no side effects or external dependencies.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface PlatformContent {
  platform: string;
  text: string;
}

export interface MultiPlatformReviewHTMLParams {
  businessName: string;
  basePrompt: string;
  providerKey: string;
  imageBase64: string;
  platforms: PlatformContent[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getPlatformColor(platform: string): { bg: string; text: string } {
  switch (platform.toLowerCase()) {
    case "facebook":
      return { bg: "#e7f3ff", text: "#1877f2" };
    case "instagram":
      return { bg: "#fce4ec", text: "#e4405f" };
    case "linkedin":
      return { bg: "#e8f4f8", text: "#0a66c2" };
    default:
      return { bg: "#f5f5f5", text: "#333" };
  }
}

function getPlatformDisplayName(platform: string): string {
  switch (platform.toLowerCase()) {
    case "facebook":
      return "Facebook";
    case "instagram":
      return "Instagram";
    case "linkedin":
      return "LinkedIn";
    default:
      return platform;
  }
}

// ---------------------------------------------------------------------------
// Main Function
// ---------------------------------------------------------------------------

/**
 * Build an HTML document for multi-platform content review.
 *
 * Flow:
 * 1. Escape user-provided text to prevent XSS
 * 2. Build CSS styles for responsive 3-column grid
 * 3. Build HTML structure with platform cards
 * 4. Return complete HTML document
 */
export function buildMultiPlatformReviewHTML(params: MultiPlatformReviewHTMLParams): string {
  const { businessName, basePrompt, providerKey, imageBase64, platforms } = params;

  const styles = `
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: #f5f5f5;
      color: #333;
      line-height: 1.6;
      padding: 24px;
    }
    .header {
      text-align: center;
      margin-bottom: 32px;
    }
    .header h1 {
      font-size: 24px;
      font-weight: 600;
      margin-bottom: 12px;
    }
    .meta {
      display: flex;
      justify-content: center;
      gap: 24px;
      margin-bottom: 16px;
      flex-wrap: wrap;
    }
    .meta-item {
      text-align: center;
    }
    .meta-label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #666;
      margin-bottom: 2px;
    }
    .meta-value {
      font-size: 14px;
      color: #333;
      font-weight: 500;
    }
    .prompt-section {
      background: #fff;
      border-radius: 8px;
      padding: 16px;
      max-width: 800px;
      margin: 0 auto 32px auto;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    }
    .prompt-label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #666;
      margin-bottom: 8px;
    }
    .prompt-text {
      font-size: 14px;
      color: #555;
      white-space: pre-wrap;
    }
    .image-section {
      text-align: center;
      margin-bottom: 32px;
    }
    .shared-image {
      max-width: 400px;
      width: 100%;
      height: auto;
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
    }
    .image-caption {
      font-size: 12px;
      color: #666;
      margin-top: 8px;
    }
    .platforms {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 24px;
      max-width: 1200px;
      margin: 0 auto;
    }
    .platform-card {
      background: #fff;
      border-radius: 12px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
      overflow: hidden;
    }
    .platform-header {
      padding: 12px 16px;
      font-weight: 600;
      font-size: 14px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .platform-text {
      padding: 16px;
      font-size: 14px;
      white-space: pre-wrap;
      word-wrap: break-word;
      min-height: 150px;
    }
    .footer {
      text-align: center;
      margin-top: 32px;
      padding-top: 16px;
      border-top: 1px solid #ddd;
      color: #888;
      font-size: 12px;
    }
  `;

  const platformCards = platforms
    .map((p) => {
      const colors = getPlatformColor(p.platform);
      const displayName = getPlatformDisplayName(p.platform);
      return `
    <div class="platform-card">
      <div class="platform-header" style="background: ${colors.bg}; color: ${colors.text};">
        ${escapeHtml(displayName)}
      </div>
      <div class="platform-text">${escapeHtml(p.text)}</div>
    </div>`;
    })
    .join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Multi-Platform Review - ${escapeHtml(businessName)}</title>
  <style>${styles}</style>
</head>
<body>
  <div class="header">
    <h1>${escapeHtml(businessName)}</h1>
    <div class="meta">
      <div class="meta-item">
        <div class="meta-label">Provider</div>
        <div class="meta-value">${escapeHtml(providerKey)}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">Platforms</div>
        <div class="meta-value">${platforms.length}</div>
      </div>
    </div>
  </div>

  <div class="prompt-section">
    <div class="prompt-label">Base Prompt</div>
    <div class="prompt-text">${escapeHtml(basePrompt)}</div>
  </div>

  <div class="image-section">
    <img class="shared-image" src="data:image/png;base64,${imageBase64}" alt="Shared creative image">
    <div class="image-caption">Shared image across all platforms</div>
  </div>

  <div class="platforms">
    ${platformCards}
  </div>

  <div class="footer">
    Generated by AgentArmy | Review and approve to start 90-day creative lock
  </div>
</body>
</html>`;

  return html;
}
