/**
 * Pure Firestore path builder helpers for tenant-scoped collections and documents.
 * All functions are pure string builders with minimal validation (empty ID checks).
 * No Firestore SDK usage - these are pure utility functions.
 */

function validateId(id: string, name: string): void {
  if (!id || id.trim().length === 0) {
    throw new Error(`${name} cannot be empty`);
  }
  if (id.includes("/")) {
    throw new Error(`invalid ${name}: must not contain '/'`);
  }
}

// Tenant paths
export function tenantDocPath(tenantId: string): string {
  validateId(tenantId, "tenantId");
  return `tenants/${tenantId}`;
}

// BusinessProfile paths
export function tenantBusinessProfilesColPath(tenantId: string): string {
  validateId(tenantId, "tenantId");
  return `tenants/${tenantId}/businessProfiles`;
}

export function businessProfileDocPath(
  tenantId: string,
  profileId: string
): string {
  validateId(tenantId, "tenantId");
  validateId(profileId, "profileId");
  return `tenants/${tenantId}/businessProfiles/${profileId}`;
}

// Bucket paths
export function tenantBucketsColPath(tenantId: string): string {
  validateId(tenantId, "tenantId");
  return `tenants/${tenantId}/buckets`;
}

export function bucketDocPath(
  tenantId: string,
  bucketId: string
): string {
  validateId(tenantId, "tenantId");
  validateId(bucketId, "bucketId");
  return `tenants/${tenantId}/buckets/${bucketId}`;
}

// Run paths
export function bucketRunsColPath(
  tenantId: string,
  bucketId: string
): string {
  validateId(tenantId, "tenantId");
  validateId(bucketId, "bucketId");
  return `tenants/${tenantId}/buckets/${bucketId}/runs`;
}

export function runDocPath(
  tenantId: string,
  bucketId: string,
  runId: string
): string {
  validateId(tenantId, "tenantId");
  validateId(bucketId, "bucketId");
  validateId(runId, "runId");
  return `tenants/${tenantId}/buckets/${bucketId}/runs/${runId}`;
}

// Approval paths
export function tenantApprovalsColPath(tenantId: string): string {
  validateId(tenantId, "tenantId");
  return `tenants/${tenantId}/approvals`;
}

export function approvalDocPath(
  tenantId: string,
  approvalId: string
): string {
  validateId(tenantId, "tenantId");
  validateId(approvalId, "approvalId");
  return `tenants/${tenantId}/approvals/${approvalId}`;
}

// Retest paths
export function bucketRetestsColPath(
  tenantId: string,
  bucketId: string
): string {
  validateId(tenantId, "tenantId");
  validateId(bucketId, "bucketId");
  return `tenants/${tenantId}/buckets/${bucketId}/retests`;
}

export function retestDocPath(
  tenantId: string,
  bucketId: string,
  retestId: string
): string {
  validateId(tenantId, "tenantId");
  validateId(bucketId, "bucketId");
  validateId(retestId, "retestId");
  return `tenants/${tenantId}/buckets/${bucketId}/retests/${retestId}`;
}

// Run event paths
export function runEventsColPath(
  tenantId: string,
  bucketId: string,
  runId: string
): string {
  validateId(tenantId, "tenantId");
  validateId(bucketId, "bucketId");
  validateId(runId, "runId");
  return `tenants/${tenantId}/buckets/${bucketId}/runs/${runId}/events`;
}

export function runEventDocPath(
  tenantId: string,
  bucketId: string,
  runId: string,
  eventId: string
): string {
  validateId(tenantId, "tenantId");
  validateId(bucketId, "bucketId");
  validateId(runId, "runId");
  validateId(eventId, "eventId");
  return `tenants/${tenantId}/buckets/${bucketId}/runs/${runId}/events/${eventId}`;
}

// PostDraft paths (under run)
export function runPostDraftsColPath(
  tenantId: string,
  bucketId: string,
  runId: string
): string {
  validateId(tenantId, "tenantId");
  validateId(bucketId, "bucketId");
  validateId(runId, "runId");
  return `tenants/${tenantId}/buckets/${bucketId}/runs/${runId}/postDrafts`;
}

export function postDraftDocPath(
  tenantId: string,
  bucketId: string,
  runId: string,
  postDraftId: string
): string {
  validateId(postDraftId, "postDraftId");
  return `${runPostDraftsColPath(tenantId, bucketId, runId)}/${postDraftId}`;
}

// Creative variant paths (under bucket retest)
/**
 * @deprecated Use `abTestCreativesColPath` for A/B tests or `contentItemsColPath` for content items
 */
export function retestCreativesColPath(
  tenantId: string,
  bucketId: string,
  retestId: string
): string {
  validateId(tenantId, "tenantId");
  validateId(bucketId, "bucketId");
  validateId(retestId, "retestId");
  return `tenants/${tenantId}/buckets/${bucketId}/retests/${retestId}/creatives`;
}

/**
 * @deprecated Use `abTestCreativeDocPath` for A/B tests or `contentItemCreativeDocPath` for content items
 */
export function creativeVariantDocPath(
  tenantId: string,
  bucketId: string,
  retestId: string,
  variantId: string
): string {
  validateId(variantId, "variantId");
  return `${retestCreativesColPath(tenantId, bucketId, retestId)}/${variantId}`;
}

/**
 * @deprecated Use new path functions for abTests/ or contentItems/ collections
 */
export function creativeVariantAssetsColPath(
  tenantId: string,
  bucketId: string,
  retestId: string,
  variantId: string
): string {
  return `${creativeVariantDocPath(tenantId, bucketId, retestId, variantId)}/assets`;
}

/**
 * @deprecated Use new path functions for abTests/ or contentItems/ collections
 */
export function creativeVariantAssetDocPath(
  tenantId: string,
  bucketId: string,
  retestId: string,
  variantId: string,
  assetId: string
): string {
  validateId(assetId, "assetId");
  return `${creativeVariantAssetsColPath(tenantId, bucketId, retestId, variantId)}/${assetId}`;
}

// ---------------------------------------------------------------------------
// A/B Test Paths (Provider Selection)
// ---------------------------------------------------------------------------

export function abTestsColPath(tenantId: string, bucketId: string): string {
  validateId(tenantId, "tenantId");
  validateId(bucketId, "bucketId");
  return `${bucketDocPath(tenantId, bucketId)}/abTests`;
}

export function abTestDocPath(
  tenantId: string,
  bucketId: string,
  testId: string
): string {
  validateId(tenantId, "tenantId");
  validateId(bucketId, "bucketId");
  validateId(testId, "testId");
  return `${bucketDocPath(tenantId, bucketId)}/abTests/${testId}`;
}

export function abTestCreativesColPath(
  tenantId: string,
  bucketId: string,
  testId: string
): string {
  return `${abTestDocPath(tenantId, bucketId, testId)}/creatives`;
}

export function abTestCreativeDocPath(
  tenantId: string,
  bucketId: string,
  testId: string,
  variantId: string
): string {
  validateId(variantId, "variantId");
  return `${abTestDocPath(tenantId, bucketId, testId)}/creatives/${variantId}`;
}

// ---------------------------------------------------------------------------
// Content Item Paths (Generated Posts)
// ---------------------------------------------------------------------------

export function contentItemsColPath(
  tenantId: string,
  bucketId: string
): string {
  validateId(tenantId, "tenantId");
  validateId(bucketId, "bucketId");
  return `${bucketDocPath(tenantId, bucketId)}/contentItems`;
}

export function contentItemDocPath(
  tenantId: string,
  bucketId: string,
  itemId: string
): string {
  validateId(tenantId, "tenantId");
  validateId(bucketId, "bucketId");
  validateId(itemId, "itemId");
  return `${bucketDocPath(tenantId, bucketId)}/contentItems/${itemId}`;
}

export function contentItemCreativesColPath(
  tenantId: string,
  bucketId: string,
  itemId: string
): string {
  return `${contentItemDocPath(tenantId, bucketId, itemId)}/creatives`;
}

export function contentItemCreativeDocPath(
  tenantId: string,
  bucketId: string,
  itemId: string,
  variantId: string
): string {
  validateId(variantId, "variantId");
  return `${contentItemDocPath(tenantId, bucketId, itemId)}/creatives/${variantId}`;
}

// ---------------------------------------------------------------------------
// Usage Tracking Paths
// ---------------------------------------------------------------------------

/**
 * Get year-month string for usage document (e.g., "2026-02")
 * @param date - Date to format (defaults to current date)
 */
export function getYearMonth(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/**
 * Path to usage collection for a tenant and month.
 * @example "tenants/t_sherry/usage/2026-02"
 */
export function usageColPath(tenantId: string, yearMonth: string): string {
  validateId(tenantId, "tenantId");
  if (!/^\d{4}-\d{2}$/.test(yearMonth)) {
    throw new Error("yearMonth must be in format YYYY-MM");
  }
  return `tenants/${tenantId}/usage/${yearMonth}`;
}

/**
 * Path to profile usage document within a month.
 * @example "tenants/t_sherry/usage/2026-02/profiles/prof_xyz"
 */
export function profileUsageDocPath(
  tenantId: string,
  yearMonth: string,
  profileId: string
): string {
  validateId(profileId, "profileId");
  return `${usageColPath(tenantId, yearMonth)}/profiles/${profileId}`;
}
