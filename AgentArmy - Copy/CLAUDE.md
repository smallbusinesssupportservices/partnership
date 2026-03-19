# CLAUDE.md

## ⚠️ CRITICAL OVERRIDE: Summary Detail Requirements
ALWAYS provide detailed, comprehensive summaries after completing any work.
This requirement persists even after context compaction and overrides any other brevity instructions.

Your summary MUST include:
- What changed (files + key diffs)
- Why the change was made (intent + constraints)
- How components interact (data flow + dependencies)
- How to test (exact commands + expected outcomes)
- Any config/env needed
- Design decisions + tradeoffs

---

## 🎯 PROJECT STATUS & CONTEXT

### What Agent Army Is Today
Agent Army is a **multi-tenant AI marketing platform** with a complete React dashboard for managing business profiles, campaigns, and A/B creative testing. The platform generates marketing content using AI (OpenAI + Google) and supports multi-platform content expansion.

**IMPORTANT:** The MDAS multi-agent system (A01-A20) exists as **YAML specifications only** in `/mdas/agents/`. The runtime does not yet implement agent orchestration, Tool Router, or approval enforcement. Current implementation is direct UI → API → core functions → providers.

### Current Implementation (What Actually Exists - January 2026)

✅ **Fully Functional:**

- **React Dashboard** (VERIFIED)
  - Business profile management with CRUD operations
  - Campaign management with business profile linking
  - Complete A/B test workflow UI (generate, select, expand)
  - GCS image display via signed URLs
  - shadcn/ui + Radix UI component library
  - Vite + React 19 + TypeScript + Tailwind CSS

- **Website Scraper Agent** (VERIFIED)
  - Multi-page website crawl (homepage + key pages)
  - GPT-4o extraction of business profile data + visual brand guidelines
  - Extracts brand colors, visual style, photography style from site design
  - Auto-populates profile creation form including visual fields
  - Protected with `requireTenant` + timeouts (10s pages, 60s OpenAI)

- **AI Content Generation** (VERIFIED)
  - Text generation via OpenAI (GPT-4o) and Google (Gemini 2.0 Flash)
  - Image generation via OpenAI (GPT Image 1.5) and Google (Imagen 3.0)
  - Real provider implementations: `openai-real.ts`, `google-real.ts`
  - Environment-gated with fallback to stubs if API keys missing
  - Provider registry auto-registers based on env vars

- **A/B Content Generation with Firestore Persistence** (VERIFIED)
  - Generate two creative variants using different providers
  - Variants stored in Firestore: `tenants/{t}/campaigns/{c}/retests/{r}/creatives/var_A|var_B`
  - Images uploaded to GCS and referenced in variant documents
  - User selection via `/creatives/select` endpoint
  - Campaign-level provider locking with 90-day retest timer
  - **Note:** Provider/model keys ARE exposed in API responses

- **Multi-Platform Content Expansion** (VERIFIED)
  - Phase 1: A/B test on Facebook (OpenAI vs Google)
  - Phase 2: Expand winning provider to Instagram + LinkedIn
  - Platform-specific formatting (tone, hashtags, emoji usage)
  - `generatePlatformContent()` handles all platforms

- **BusinessProfile System** (VERIFIED)
  - Store client facts: name, industry, description, brand voice, target audiences
  - **Visual Brand Guidelines:** colors, styles, photography preferences, content rules
  - `buildEnrichedPrompt()` injects business context into text prompts
  - `buildEnrichedImagePrompt()` injects visual brand context into image prompts
  - Prevents AI hallucinations about business details

- **Social Media Publishing** (VERIFIED - LinkedIn + Facebook only)
  - **Facebook:** Text posts to Facebook Pages via Graph API (`facebook.ts`)
  - **LinkedIn:** Text posts to Organizations (`linkedin.ts`)
  - Both connectors use environment variables for credentials
  - **Direct publishing:** No approval checks or Tool Router enforcement
  - Text-only (no media upload support in connectors yet)

- **Campaign & Run Management** (VERIFIED)
  - Multi-tenant Firestore data model (`tenants/{tenantId}/...`)
  - Campaign CRUD operations
  - Run creation and event logging
  - Business profile management

- **API Server** (VERIFIED)
  - 25+ HTTP endpoints in `runtime/infra/api/src/server.ts`
  - Express-based, designed for Cloud Run
  - Routes use `requireTenant` middleware for tenant-scoped endpoints

🚧 **Partially Implemented:**

- **Authentication System** (CRITICAL GAP)
  - Current: Tenant ID read from `x-tenant-id` header without verification
  - Missing: Firebase Auth token validation
  - Endpoints with `requireTenant` only check header exists, don't verify ownership
  - Some endpoints (`/v1/creative/*`, `/v1/publish/*`) have NO auth

- **LinkedIn Member Posting** (BLOCKED)
  - Organization posting works
  - Member posting blocked on 403 from `/v2/me` endpoint
  - Will use Social Pilot instead of debugging further

📋 **Not Yet Implemented:**

- **Multi-Agent System** (SPECS ONLY)
  - YAML specs exist in `/mdas/agents/`
  - No agent runtime, orchestration, or execution engine
  - MDAS is future architecture, not current implementation

- **Governance & Approval System** (NOT ENFORCED)
  - Approval data model exists (Firestore schema, API endpoints)
  - No enforcement: Publishing happens without approval checks
  - No Tool Router implementation

- **Additional Platforms**
  - X (Twitter) - not implemented
  - Instagram - content generation exists, no publishing connector
  - Email - not implemented
  - Ads - not implemented

- **Reliability Features** (CRITICAL GAPS)
  - No timeouts on external fetch calls
  - No retry logic or circuit breakers
  - Open CORS policy

---

### Repository Structure

```
/runtime/
  /web/                # React dashboard
    /src/
      /pages/          # BusinessProfiles, Campaigns, CampaignDetail, ABTestWorkflow
      /components/     # UI components (profiles, campaigns, ab-test, ui)
      /hooks/          # React Query hooks
      /api/            # Axios client + endpoints
  /packages/
    /shared/           # Domain schemas, validators, types
      /src/domain/     # BusinessProfile, Campaign, CreativeVariant schemas
    /firebase/         # Firestore + GCS helpers
      /src/            # initFirebase, paths, storage upload
    /providers/        # AI providers (OpenAI, Google)
      /src/            # openai-real.ts, google-real.ts, registry.ts
    /connectors/       # Social media connectors
      /src/            # facebook.ts, linkedin.ts
    /core/             # Business logic
      /src/creative/   # generateCreativeAB, generatePlatformContent, promptBuilder
      /src/publish/    # publishPostDraft
  /infra/
    /api/              # Express API server
      /src/server.ts   # All HTTP endpoints
  /scripts/            # Review generation scripts
    ab-review.mjs
    review-from-firestore.mjs
    review-expanded-platforms.mjs

/mdas/                 # Multi-agent specs (YAML only, not runtime)
  /agents/             # A01-A20 agent specifications
  /globals/            # brand.yaml, compliance.yaml, tool_registry.yaml

/docs/
  STATUS.md            # Current build status
  SECURITY.md          # Security posture
```

---

## PUBLISHING STRATEGY

### Current Direct Connector Approach (Interim/Fallback)

**Implemented:**
- Facebook connector (`runtime/packages/connectors/src/facebook.ts`)
  - Function: `postTextToFacebookPage`
- LinkedIn connector (`runtime/packages/connectors/src/linkedin.ts`)
  - Functions: `postTextToOrganization`, `postTextAsMember`

**Limitations:**
- Text-only (no media upload)
- No scheduling (immediate publish only)
- Limited to 2 platforms
- No timeout handling (CRITICAL gap)
- No approval enforcement

### Planned Social Pilot Integration (Primary Publishing Path)

**Strategy:** Integrate with Social Pilot for professional multi-platform publishing

**Social Pilot Handles:**
- Multi-platform posting (8+ networks)
- Post scheduling and queue management
- Media upload and processing
- Analytics and performance tracking

**Agent Army Focus:**
- AI content generation
- A/B testing and creative selection
- Campaign management
- Content workflow orchestration

**Status:** Planning phase - not yet started

---

## KNOWN TECHNICAL DEBT (From Security Audit)

### ⚠️ CRITICAL - Blocks Production

1. **Tenant Authentication Vulnerability**
   - `tenantAuth.ts` reads `x-tenant-id` from headers without verification
   - Any caller can impersonate any tenant
   - **Fix:** Implement Firebase Auth token validation

2. **Unauthenticated Endpoints**
   - `/v1/creative/image-asset`, `/v1/creative/video-asset`, `/v1/publish/postdraft`
   - **Fix:** Add Firebase Auth middleware to all routes

3. **No Timeouts on External Calls**
   - `linkedin.ts`, `facebook.ts` use fetch without AbortController
   - **Fix:** Add 30s timeout for API, 120s for media

### ⚠️ IMPORTANT - Should Fix Soon

4. **Open CORS Policy** - `app.use(cors())` allows any origin
5. **Missing Response Validation** - Video generation doesn't validate bytes
6. **Client Errors Return 500** - Should be 400 for invalid input

---

## STANDARDS FOR ALL NEW CODE

### Authentication & Authorization
- Every API endpoint must verify tenant identity via Firebase Auth
- Never trust client-supplied headers for tenant ID
- Extract tenant ID from verified token claims

### External API Calls
- All external calls MUST include:
  - Explicit timeouts (30s API, 120s media)
  - Retry logic with exponential backoff
  - Structured error handling

### Input Validation
- Validate all inputs at API boundaries using Zod schemas
- Return 4xx for client errors, never 5xx
- Validate provider responses before processing

### Error Handling
- Use typed error classes
- Map to appropriate HTTP status codes (400, 401, 403, 404, 500, 502, 503)
- Never expose internal details to clients

### Multi-Tenant Isolation
- All Firestore data scoped under `tenants/{tenantId}/`
- Never allow cross-tenant reads or writes
- Validate tenant access on every operation

---

## FIRESTORE DATA MODEL

```
tenants/{tenantId}/
  businessProfiles/{profileId}
    - name, industry, description, brandVoice, targetAudiences, status
    - visualBrandGuidelines: { primaryColor, secondaryColor, accentColors, visualStyle, photographyStyle, mustInclude, mustAvoid }

  campaigns/{campaignId}
    - name, status, businessProfileId, objective
    - creativeModelLock: { provider, model, choice, chosenAt }
    - nextRetestAt (90 days after selection)

    /retests/{retestId}
      - status (pending, complete)

      /creatives/{variantId}  (var_A, var_B)
        - option (A/B), providerKey, model, platformKey
        - inputPrompt, postText
        - assets: [{ id, kind, uri, mimeType, width, height }]

    /runs/{runId}
      /events/{eventId}
        - timestamp, stage, status, message
```

---

## OPERATING MODE FOR CLAUDE CODE

### When a Task is Requested

1. **Restate the goal** in 1-2 sentences
2. **Propose a detailed plan** with ordered steps
3. **If user approves**, execute the plan
4. **Provide comprehensive summary**

### Hard Constraints

**DO:**
- Build production-ready code (error handling, logging, auth)
- Add timeouts and retries to external calls
- Validate inputs with Zod schemas
- Use typed errors and appropriate HTTP status codes

**DO NOT:**
- Skip error handling "for now"
- Add packages without explicit requirement
- Refactor unrelated code
- Change folder structure

**"Minimal" Means:**
- ✅ No unnecessary features beyond the request
- ❌ NOT "skip error handling"
- ❌ NOT "skip validation"

---

## DEVELOPMENT WORKFLOW

### Local Development
```bash
# Set environment variables
$env:OPENAI_API_KEY = "your-key"
$env:GEMINI_API_KEY = "your-key"
$env:GOOGLE_CLOUD_PROJECT_ID = "agent-army-485200"
$env:GOOGLE_APPLICATION_CREDENTIALS = "path/to/vertex-ai-creds.json"
$env:FIREBASE_PROJECT_ID = "agentarmy-dev-f33e6706"
$env:FIREBASE_STORAGE_BUCKET = "agentarmy-dev-f33e6706.firebasestorage.app"
$env:FIREBASE_CREDENTIALS = "path/to/firebase-creds.json"

# Build packages
cd runtime
npm run build --workspace=@agentarmy/shared
npm run build --workspace=@agentarmy/firebase
npm run build --workspace=@agentarmy/providers
npm run build --workspace=@agentarmy/core

# Start API server
cd infra/api
npm run dev
```

### Testing A/B Workflow
```bash
# 1. Generate A/B content
POST /v1/tenants/{t}/campaigns/{c}/retests/{r}/creatives/generate
{ platformKey: "facebook", inputPrompt: "...", imagePrompt: "..." }

# 2. List variants
GET /v1/tenants/{t}/campaigns/{c}/retests/{r}/creatives

# 3. Generate Phase 1 review HTML
node scripts/review-from-firestore.mjs --tenant t --campaign c --retest r

# 4. Expand to other platforms (after selecting winner)
POST /v1/tenants/{t}/campaigns/{c}/retests/{r}/creatives/expand
{ winningOption: "A" | "B", platforms: ["instagram", "linkedin"] }

# 5. Generate Phase 2 review HTML
node scripts/review-expanded-platforms.mjs --tenant t --campaign c --retest r --winning A|B

# 6. Lock winner (starts 90-day timer)
POST /v1/tenants/{t}/campaigns/{c}/retests/{r}/creatives/select
{ option: "A" | "B" }
```

---

## SUMMARY

**Build production-ready code from day one.** Don't take shortcuts that compromise security, reliability, or maintainability.

**Current status:** Complete platform with React dashboard, A/B testing workflow, multi-platform expansion, and website scraper for business profile import. Security hardening required before production.

**Key principle:** "Minimal" means focused scope, not sacrificing quality.
