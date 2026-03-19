/**
 * HTML builder for A/B review page.
 * Generates a complete HTML document for side-by-side comparison of content variants.
 * Pure function with no side effects or external dependencies.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ABReviewHTMLParams {
  businessName: string;
  basePrompt: string;
  variantA: { providerKey: string; text: string; imageBase64: string };
  variantB: { providerKey: string; text: string; imageBase64: string };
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

// ---------------------------------------------------------------------------
// Main Function
// ---------------------------------------------------------------------------

/**
 * Build an HTML document for A/B content review.
 *
 * Flow:
 * 1. Escape user-provided text to prevent XSS
 * 2. Build CSS styles inline
 * 3. Build HTML structure with side-by-side comparison
 * 4. Return complete HTML document
 */
export function buildABReviewHTML(params: ABReviewHTMLParams): string {
  const { businessName, basePrompt, variantA, variantB } = params;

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
    .prompt-label {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #666;
      margin-bottom: 4px;
    }
    .prompt-text {
      font-size: 14px;
      color: #555;
      max-width: 600px;
      margin: 0 auto;
      white-space: pre-wrap;
    }
    .comparison {
      display: flex;
      gap: 24px;
      justify-content: center;
      flex-wrap: wrap;
    }
    .variant {
      background: #fff;
      border-radius: 12px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
      overflow: hidden;
      flex: 1;
      min-width: 300px;
      max-width: 500px;
    }
    .variant-header {
      padding: 12px 16px;
      font-weight: 600;
      font-size: 14px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .variant-a .variant-header {
      background: #e3f2fd;
      color: #1565c0;
    }
    .variant-b .variant-header {
      background: #fce4ec;
      color: #c62828;
    }
    .variant-image {
      width: 100%;
      height: auto;
      display: block;
      border-bottom: 1px solid #eee;
    }
    .variant-text {
      padding: 16px;
      font-size: 14px;
      white-space: pre-wrap;
      word-wrap: break-word;
    }
  `;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>A/B Review - ${escapeHtml(businessName)}</title>
  <style>${styles}</style>
</head>
<body>
  <div class="header">
    <h1>${escapeHtml(businessName)}</h1>
    <div class="prompt-label">Base Prompt</div>
    <div class="prompt-text">${escapeHtml(basePrompt)}</div>
  </div>
  <div class="comparison">
    <div class="variant variant-a">
      <div class="variant-header">Option A - ${escapeHtml(variantA.providerKey)}</div>
      <img class="variant-image" src="data:image/png;base64,${variantA.imageBase64}" alt="Variant A image">
      <div class="variant-text">${escapeHtml(variantA.text)}</div>
    </div>
    <div class="variant variant-b">
      <div class="variant-header">Option B - ${escapeHtml(variantB.providerKey)}</div>
      <img class="variant-image" src="data:image/png;base64,${variantB.imageBase64}" alt="Variant B image">
      <div class="variant-text">${escapeHtml(variantB.text)}</div>
    </div>
  </div>
</body>
</html>`;

  return html;
}
