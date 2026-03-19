/**
 * CSV Export Module
 *
 * Generates CSV files compatible with SocialPilot and Buffer bulk import features.
 *
 * SocialPilot format (6 columns):
 *   Caption, Image URLs, Date/Time, Account ID, First Comment, Tags
 *
 * Buffer format (4 columns):
 *   Text, Image URL, Tags, Posting Time
 */

import type { ContentItem } from "@agentarmy/shared";

export type ExportFormat = "socialpilot" | "buffer";

export interface ExportOptions {
  format: ExportFormat;
  /** SocialPilot account ID mapping per platform */
  accountIds?: {
    facebook?: string;
    instagram?: string;
    linkedin?: string;
  };
  /** Buffer tags to include (optional) */
  tags?: string[];
  /** Generate signed URLs for images (callback) */
  getSignedUrl?: (gcsUri: string) => Promise<string>;
}

/**
 * Escapes a CSV field value.
 * - Wraps in double quotes if contains comma, newline, or double quote
 * - Escapes double quotes by doubling them
 */
function escapeCSVField(value: string): string {
  if (!value) return "";
  const needsQuotes = /[,"\n\r]/.test(value);
  if (needsQuotes) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Formats ISO date for SocialPilot: MM/DD/YYYY HH:mm (in EST/America/New_York)
 * SocialPilot accepts various formats, this is common US format.
 */
function formatDateForSocialPilot(isoDate: string | null | undefined): string {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (isNaN(date.getTime())) return "";

  // Format in America/New_York (EST/EDT) timezone
  const formatted = date.toLocaleString("en-US", {
    timeZone: "America/New_York",
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  // toLocaleString returns "MM/DD/YYYY, HH:mm" - remove the comma
  return formatted.replace(",", "");
}

/**
 * Formats ISO date for Buffer: YYYY-MM-DD HH:mm (in EST/America/New_York)
 */
function formatDateForBuffer(isoDate: string | null | undefined): string {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (isNaN(date.getTime())) return "";

  // Format in America/New_York (EST/EDT) timezone
  const options: Intl.DateTimeFormatOptions = {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  };
  const parts = new Intl.DateTimeFormat("en-CA", options).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
}

/**
 * Generates CSV content for SocialPilot bulk import.
 *
 * Columns: Caption, Image URLs, Date/Time, Account ID, First Comment, Tags
 */
export async function generateSocialPilotCSV(
  items: ContentItem[],
  options: ExportOptions = { format: "socialpilot" }
): Promise<string> {
  const rows: string[] = [];

  // SocialPilot doesn't require headers, but we add them for clarity
  rows.push("Caption,Image URLs,Date/Time,Account ID,First Comment,Tags");

  for (const item of items) {
    // Column 1: Caption (post text)
    const caption = escapeCSVField(item.postText);

    // Column 2: Image URLs (semicolon-separated if multiple)
    let imageUrl = "";
    if (item.imageUri && options.getSignedUrl) {
      try {
        imageUrl = await options.getSignedUrl(item.imageUri);
      } catch {
        // If signing fails, leave empty
        imageUrl = "";
      }
    }

    // Column 3: Date/Time
    const dateTime = formatDateForSocialPilot(item.scheduledFor);

    // Column 4: Account ID (platform-specific)
    const accountId =
      options.accountIds?.[
        item.platform as "facebook" | "instagram" | "linkedin"
      ] || "";

    // Column 5: First Comment (optional, leave empty)
    const firstComment = "";

    // Column 6: Tags (semicolon-separated)
    const tags = options.tags?.join(";") || "";

    rows.push(
      [caption, imageUrl, dateTime, accountId, firstComment, tags].join(",")
    );
  }

  return rows.join("\n");
}

/**
 * Generates CSV content for Buffer bulk import.
 *
 * Columns: Text, Image URL, Tags, Posting Time
 */
export async function generateBufferCSV(
  items: ContentItem[],
  options: ExportOptions = { format: "buffer" }
): Promise<string> {
  const rows: string[] = [];

  // Buffer requires headers
  rows.push("Text,Image URL,Tags,Posting Time");

  for (const item of items) {
    // Column 1: Text (post content)
    const text = escapeCSVField(item.postText);

    // Column 2: Image URL (single URL, must be direct link)
    let imageUrl = "";
    if (item.imageUri && options.getSignedUrl) {
      try {
        imageUrl = await options.getSignedUrl(item.imageUri);
      } catch {
        imageUrl = "";
      }
    }

    // Column 3: Tags (comma-separated, must exist in Buffer)
    const tags = options.tags?.join(",") || "";

    // Column 4: Posting Time (YYYY-MM-DD HH:mm)
    const postingTime = formatDateForBuffer(item.scheduledFor);

    rows.push([text, imageUrl, tags, postingTime].join(","));
  }

  return rows.join("\n");
}

/**
 * Generates CSV content in the specified format.
 */
export async function generateCSV(
  items: ContentItem[],
  options: ExportOptions
): Promise<string> {
  if (options.format === "buffer") {
    return generateBufferCSV(items, options);
  }
  return generateSocialPilotCSV(items, options);
}

/**
 * Gets the appropriate filename for the export.
 */
export function getExportFilename(
  format: ExportFormat,
  profileName?: string
): string {
  const sanitizedName = profileName
    ? profileName.replace(/[^a-zA-Z0-9]/g, "_").toLowerCase()
    : "content";
  const date = new Date().toISOString().split("T")[0];

  return `${sanitizedName}_${format}_${date}.csv`;
}
