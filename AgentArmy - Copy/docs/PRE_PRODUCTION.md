# Pre-Production Checklist

Items to complete before removing the beta allowlist and launching publicly.

## Security Fixes (High Priority)

### 1. Tenant Binding Gaps ✅ COMPLETED (February 2026)
**Issue:** Some endpoints trust client-supplied tenant IDs instead of deriving from `req.auth.tenantId`
**Affected:**
- `/v1/creative/image-asset`
- `/v1/creative/video-asset`
- `/v1/publish/postdraft`
- `/creatives/select` (param-based — was missing the check present on sibling endpoints)
**Fix:** All four endpoints now validate tenant ID matches `req.auth!.tenantId`, returning 403 on mismatch.

### 2. Signed URL Scoping ✅ COMPLETED (February 2026)
**Issue:** `/v1/assets/signed-url` can mint URLs for any `gs://` path
**Fix:** GCS object path validated to start with `tenants/{req.auth.tenantId}/`. Returns 403 for unauthorized paths.

### 3. SSRF Protection ✅ COMPLETED (February 2026)
**Issue:** `/v1/analyze-website` fetches user-supplied URLs without validation
**Fix:** `isPublicUrl()` blocks private IPs, localhost, cloud metadata endpoints (`169.254.169.254`, `metadata.google.internal`), and non-HTTP(S) protocols. Returns 400 for blocked URLs.

### 4. Rate Limiting ✅ COMPLETED (February 2026)
**Issue:** No rate limits on expensive AI endpoints
**Fix:** In-memory per-tenant sliding window rate limiter applied to:
- `analyze-website`: 10/min
- `creatives/generate`: 20/min
- `creatives/expand`: 20/min
- `content/generate`: 30/min
- `image-asset`: 20/min
- `video-asset`: 10/min
Returns 429 when exceeded. 5-minute cleanup interval prevents memory leaks.

## Business Logic (High Priority)

### 5. Subscription & Payments
**Status:** Not implemented
**Decisions needed:**
- [ ] Billing model: Flat monthly vs usage-based vs hybrid
- [ ] Plan tiers and pricing
- [ ] Free trial period?
- [ ] Per-seat or per-workspace billing?
- [ ] Limits per tier (profiles, generations, A/B tests)
- [ ] Payment processor (Stripe?)

**Implementation:**
- [ ] Stripe integration
- [ ] Plan/subscription Firestore schema
- [ ] Usage tracking per tenant
- [ ] Upgrade/downgrade flow
- [ ] Replace allowlist check with subscription status check

## Medium Priority

### 6. Approval Workflow Enforcement
**Issue:** Publish endpoint callable without approval verification
**Fix:** Require valid approval state before publish

### 7. Idempotency on Publish
**Issue:** Retries can cause duplicate social posts
**Fix:** Add idempotency key + dedupe check

## Low Priority / Optional

### 8. CORS Hardening
**Current:** Falls back to permissive if `NODE_ENV !== 'production'`
**Fix:** Explicit allowlist regardless of env

### 9. Logging Redaction
**Issue:** Tenant IDs and payloads logged
**Fix:** Structured logging with redaction policy

---

## Current Beta Status

- ✅ Allowlist enforced (frontend + backend)
- ✅ Only approved emails can authenticate
- ✅ All vulnerabilities require authentication
- ✅ Tenant binding enforced on all endpoints
- ✅ Signed URLs scoped to authenticated tenant
- ✅ SSRF protection on website analyzer
- ✅ Rate limiting on expensive AI endpoints
- ⚠️ Trusted testers only until subscription/payments complete
