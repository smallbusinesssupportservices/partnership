# STATUS.md (progress + verification steps)

## Milestone 1: Smallest Vertical Slice ? COMPLETED

**Goal:** Prove workspace dependency chain works: shared → core → firebase → cloudrun-api

**What Changed:**
- Implemented `EchoSchema`, `Echo` type, and `validateEcho()` in `@agentarmy/shared`
- Implemented `processEcho()` in `@agentarmy/core` (calls shared validation)
- Implemented `initFirebase()` in `@agentarmy/firebase` with lazy singleton + safe failure
- Added two new routes to `@agentarmy/cloudrun-api`:
  - `POST /v1/validate` - validates and echoes via processEcho
  - `GET /v1/firebase-status` - returns Firebase initialization status

**Files Modified:**
1. `runtime/packages/shared/src/index.ts` - EchoSchema + validateEcho
2. `runtime/packages/core/src/index.ts` - processEcho
3. `runtime/packages/firebase/src/index.ts` - initFirebase
4. `runtime/infra/api/src/server.ts` - new routes + imports
5. `docs/STATUS.md` - this file

**Verification Steps:**

1. **Typecheck (must pass):**
   ```bash
   cd runtime && npm run --workspaces typecheck
   ```

2. **Start dev server:**
   ```bash
   cd runtime/infra/api && npm run dev
   ```

3. **Test existing routes (must still work):**
   ```bash
   # Health check
   curl http://localhost:8080/health

   # Original echo endpoint
   curl -X POST http://localhost:8080/v1/echo \
     -H "Content-Type: application/json" \
     -d '{"message":"test"}'
   ```

4. **Test new routes:**
   ```bash
   # Validate endpoint (uses processEcho from core)
   curl -X POST http://localhost:8080/v1/validate \
     -H "Content-Type: application/json" \
     -d '{"message":"test"}'

   # Expected: {"ok":true,"echo":"test"}

   # Firebase status (no credentials = initialized:false)
   curl http://localhost:8080/v1/firebase-status

   # Expected: {"ok":true,"initialized":false}
   ```

**Configuration Required:**
- None for basic functionality
- For Firebase initialization to succeed, set `GOOGLE_APPLICATION_CREDENTIALS` environment variable

**Notes:**
- All internal dependencies use "0.0.0" (no workspace:* specs)
- Firebase init gracefully fails if credentials missing (returns initialized:false)
- ESM imports with NodeNext resolution working correctly

---

## Milestone 2: Multi-tenant Foundation ? COMPLETED

**Goal:** Define the minimal multi-tenant foundation

**What Changed:**

### Milestone 2A - Domain Foundation (@agentarmy/shared)
- Added domain schemas, types, and validators in `runtime/packages/shared/src/domain/`
- New entities exported:
  - `TenantSchema`, `Tenant`, `validateTenant`
  - `CampaignSchema`, `Campaign`, `validateCampaign`
  - `RunSchema`, `Run`, `validateRun`
  - `ApprovalSchema`, `Approval`, `validateApproval`
- New common primitives:
  - `IdSchema`, `IsoDateSchema`, `EntityMetaSchema`
- All validators follow the existing `validateEcho()` pattern (return `{ ok: true; data } | { ok: false; error }`)
- Campaign/Run/Approval are tenant-scoped (tenantId field); Tenant has id field
- EntityMetaSchema reused via `.merge()` for consistent createdAt/updatedAt fields

### Milestone 2B - Firestore Path Helpers (@agentarmy/firebase)
- Added pure path builder functions in `runtime/packages/firebase/src/paths.ts`
- New helpers exported:
  - `tenantDocPath` - Returns `"tenants/{tenantId}"`
  - `tenantCampaignsColPath` - Returns `"tenants/{tenantId}/campaigns"`
  - `campaignDocPath` - Returns `"tenants/{tenantId}/campaigns/{campaignId}"`
  - `campaignRunsColPath` - Returns `"tenants/{tenantId}/campaigns/{campaignId}/runs"`
  - `runDocPath` - Returns `"tenants/{tenantId}/campaigns/{campaignId}/runs/{runId}"`
  - `tenantApprovalsColPath` - Returns `"tenants/{tenantId}/approvals"`
  - `approvalDocPath` - Returns `"tenants/{tenantId}/approvals/{approvalId}"`
- All helpers are pure string builders (no Firestore SDK usage)
- Minimal validation: throws error if any ID parameter is empty/blank
- `initFirebase()` unchanged

**Files Modified:**
1. `runtime/packages/shared/src/domain/common.ts` - Common primitives (new file)
2. `runtime/packages/shared/src/domain/tenant.ts` - Tenant schema (new file)
3. `runtime/packages/shared/src/domain/campaign.ts` - Campaign schema (new file)
4. `runtime/packages/shared/src/domain/run.ts` - Run schema (new file)
5. `runtime/packages/shared/src/domain/approval.ts` - Approval schema (new file)
6. `runtime/packages/shared/src/index.ts` - Barrel exports for domain
7. `runtime/packages/firebase/src/paths.ts` - Path helpers (new file)
8. `runtime/packages/firebase/src/index.ts` - Barrel export for paths
9. `docs/STATUS.md` - this file

**Verification:**
```bash
cd runtime && npm run --workspaces typecheck
```

**Notes:**
- All domain types are strongly typed with Zod schemas
- Path helpers standardize tenant-scoped Firestore paths (tenants/{tenantId}/...) to reduce accidental cross-tenant mixing
- TenantId consistency is enforced in the Campaign create flow (path tenantId must match body tenantId)
- Hard authorization (auth-derived tenantId + Firestore Rules) is a future milestone

---

## Milestone 3: Campaign Processing + Tenant-scoped REST Endpoints ? COMPLETED

**Goal:** Add campaign processing to @agentarmy/core and tenant-scoped Campaign REST endpoints to @agentarmy/cloudrun-api

**What Changed:**

### Milestone 3A - Campaign Processing (@agentarmy/core)
- Added `processCampaignCreate(input, ctx?)` in `runtime/packages/core/src/campaign.ts`
- Validates campaign data using `validateCampaign()` from @agentarmy/shared
- Optional tenantId consistency check: when `ctx.tenantId` provided, ensures request body tenantId matches
- Returns `{ ok: true; data: Campaign } | { ok: false; error: any }`
- Exported from `runtime/packages/core/src/index.ts`

### Milestone 3B - Tenant-scoped Campaign Endpoints (@agentarmy/cloudrun-api)
- Added two new REST endpoints to `runtime/infra/api/src/server.ts`:
  - `POST /v1/tenants/:tenantId/campaigns` - Create campaign
  - `GET /v1/tenants/:tenantId/campaigns/:campaignId` - Read campaign
- Added `getFirestore()` helper function (matches existing firebase-status pattern)
- Uses `processCampaignCreate()` from @agentarmy/core for validation
- Uses `campaignDocPath()` from @agentarmy/firebase (no hardcoded Firestore paths)
- Safe Firebase handling:
  - Returns 503 when Firebase unavailable
  - Returns 400 for validation errors
  - Returns 404 when campaign not found
  - Returns 201/200 for successful create/read
  - Returns 500 for Firestore errors

**Files Modified:**
1. `runtime/packages/core/src/campaign.ts` - processCampaignCreate (new file)
2. `runtime/packages/core/src/index.ts` - Export campaign processing
3. `runtime/infra/api/src/server.ts` - New routes + imports + getFirestore helper
4. `docs/STATUS.md` - this file

**Verification Steps:**

1. **Typecheck (must pass):**
   ```bash
   cd runtime && npm run --workspaces typecheck
   ```

2. **Start dev server:**
   ```bash
   cd runtime/infra/api && npm run dev
   ```

3. **Test Campaign endpoints:**
   ```bash
   # Create a campaign (POST)
   curl -X POST http://localhost:8080/v1/tenants/tenant-123/campaigns \
     -H "Content-Type: application/json" \
     -d '{
       "tenantId": "tenant-123",
       "id": "campaign-456",
       "name": "Q1 Product Launch",
       "status": "draft",
       "objective": "Drive 10k signups",
       "createdAt": "2026-01-15T10:00:00Z",
       "updatedAt": "2026-01-15T10:00:00Z"
     }'

   # Expected (no Firebase): {"ok":false,"error":"firebase unavailable"}
   # Expected (with Firebase): {"ok":true,"data":{...campaign}}

   # Read a campaign (GET)
   curl http://localhost:8080/v1/tenants/tenant-123/campaigns/campaign-456

   # Expected (no Firebase): {"ok":false,"error":"firebase unavailable"}
   # Expected (with Firebase, not found): {"ok":false,"error":"not found"}
   # Expected (with Firebase, found): {"ok":true,"data":{...campaign}}
   ```

4. **Test validation (tenantId mismatch):**
   ```bash
   # Try to create campaign with mismatched tenantId
   curl -X POST http://localhost:8080/v1/tenants/tenant-123/campaigns \
     -H "Content-Type: application/json" \
     -d '{
       "tenantId": "tenant-999",
       "id": "campaign-456",
       "name": "Test",
       "status": "draft",
       "createdAt": "2026-01-15T10:00:00Z",
       "updatedAt": "2026-01-15T10:00:00Z"
     }'

   # Expected: {"ok":false,"error":"Validation failed","details":"tenantId mismatch: expected tenant-123, got tenant-999"}
   ```

**Configuration Required:**
- None for basic functionality (endpoints return 503 when Firebase unavailable)
- For Firestore read/write to work: set `GOOGLE_APPLICATION_CREDENTIALS` environment variable

**Notes:**
- Campaign endpoints are fully tenant-scoped using path helpers
- No hardcoded Firestore paths anywhere
- Safe failure mode: 503 when Firebase unavailable (never crashes)
- All response envelopes follow consistent `{ ok: true/false, ... }` pattern
- TenantId consistency enforced at both path and body level


---

## Milestone 6D: Run Event Log Persistence + Firebase Dev Accessibility ✅ COMPLETED

**Goal:** Persist run lifecycle events to Firestore and eliminate Firebase/Firestore “available but unusable” local-dev failure modes.

**What Changed:**

### Milestone 6D1 - Run Event Domain + Exports (@agentarmy/shared)
- Added `RunEventSchema`, `RunEvent`, and validation helpers under `runtime/packages/shared/src/domain/runEvent.ts`
- Exported via `runtime/packages/shared/src/index.ts`

### Milestone 6D2 - Firebase Admin Single-Instance + Access Helpers (@agentarmy/firebase)
- Added `testFirestoreAccess()` to surface whether Firestore is actually usable (not just SDK-initialized)
- Added `getFirestore()` export so all consumers use the same initialized `firebase-admin` instance (avoids module-instance mismatch)
- Extended path helpers in `runtime/packages/firebase/src/paths.ts` for run event persistence (run events collection + event doc path)

### Milestone 6D3 - API Run Start + Event Persistence (@agentarmy/cloudrun-api)
- Updated `/v1/firebase-status` to report both initialization and Firestore accessibility
- Updated `runs/start` flow to write `run.started` events into Firestore
- Added diagnostic logging around Firestore failures to surface real root causes (e.g., missing Project ID)

**Files Modified:**
1. `runtime/packages/shared/src/domain/runEvent.ts` - RunEvent schema/type (new file)
2. `runtime/packages/shared/src/index.ts` - Barrel exports for run events
3. `runtime/packages/firebase/src/index.ts` - `testFirestoreAccess()` + `getFirestore()` exports
4. `runtime/packages/firebase/src/paths.ts` - Run event path helpers
5. `runtime/infra/api/src/server.ts` - Uses shared firebase helpers; run event persistence + logging
6. `runtime/README.md` - Local dev notes (new file)

**Verification:**

1. **Typecheck (must pass):**
   ```bash
   cd runtime && npm run --workspaces typecheck
ruby
Copy code

2) Put the dev-server env + start command in a single PowerShell fence:

```md
2. **Dev server (ensure env is set in the same terminal):**
   ```powershell
   $env:GOOGLE_CLOUD_PROJECT = (gcloud config get-value project)
   $env:GCLOUD_PROJECT = $env:GOOGLE_CLOUD_PROJECT
   Remove-Item Env:GOOGLE_APPLICATION_CREDENTIALS -ErrorAction SilentlyContinue

   cd runtime/infra/api && npm run dev
go
Copy code

3) Keep the curl checks in normal bash fences (not “bash Copy code” text):

```md
3. **Firebase status includes accessibility:**
   ```bash
   curl http://localhost:8080/v1/firebase-status
   # Expected: {"ok":true,"initialized":true,"firestoreAccessible":true}
Start a run and read events:

bash
Copy code
curl -X POST http://localhost:8080/v1/tenants/t_demo/campaigns/c_demo/runs/start \
  -H "Content-Type: application/json" \
  -H "x-tenant-id: t_demo" \
  -d '{"input":{"goal":"test"}}'
# Expected: {"ok":true,"runId":"..."} (201)

curl http://localhost:8080/v1/tenants/t_demo/campaigns/c_demo/runs/<RUN_ID>/events \
  -H "x-tenant-id: t_demo"
# Expected: includes an event with type "run.started"

---

## Milestone 7A: Creative Variant Domain + Firestore Paths ✅ COMPLETED

**Goal:** Add tenant/campaign/retest-scoped creative storage contracts supporting A/B variants, provider/platform metadata, and text/image/video via metadata + URI (no bytes in Firestore).

**What Changed:**

### New Domain Schemas (@agentarmy/shared)
- Added `runtime/packages/shared/src/domain/creativeVariant.ts` with:
  - `CreativeOptionSchema` - z.enum(["A", "B"])
  - `ProviderKeySchema` - z.string().min(1) (e.g. "google", "openai")
  - `PlatformKeySchema` - z.string().min(1) (e.g. "facebook", "linkedin")
  - `MediaKindSchema` - z.enum(["image", "video"])
  - `CreativeAssetRefSchema` - metadata + URI for media assets
  - `CreativeVariantSchema` - full entity with tenant/campaign/retest scope
  - `validateCreativeVariant()` - safeParse validator

### New Firestore Path Helpers (@agentarmy/firebase)
- `retestCreativesColPath(tenantId, campaignId, retestId)` → `tenants/{tenantId}/campaigns/{campaignId}/retests/{retestId}/creatives`
- `creativeVariantDocPath(...)` → `.../creatives/{variantId}` (composes retestCreativesColPath)
- `creativeVariantAssetsColPath(...)` → `.../creatives/{variantId}/assets` (composes creativeVariantDocPath)
- `creativeVariantAssetDocPath(...)` → `.../assets/{assetId}` (composes creativeVariantAssetsColPath)

**Files Modified:**
1. `runtime/packages/shared/src/domain/creativeVariant.ts` - New domain schema file
2. `runtime/packages/shared/src/index.ts` - Barrel export added
3. `runtime/packages/firebase/src/paths.ts` - 4 new path helpers (with composition)
4. `docs/STATUS.md` - This section
5. `docs/PROMPTS/2026-01-17_07A_creative_domain.md` - Audit trail

**Verification:**

```bash
cd runtime && npm run --workspaces typecheck
```

**Schema Notes:**
- `CreativeVariantSchema` merges `EntityMetaSchema`, so `createdAt` and `updatedAt` are **required** fields
- Example valid variant:
  ```json
  {
    "id": "var_001",
    "tenantId": "t_demo",
    "campaignId": "c_demo",
    "retestId": "rt_001",
    "option": "A",
    "providerKey": "google",
    "model": "gemini-1.5-pro",
    "platformKey": "linkedin",
    "inputPrompt": "Generate engaging B2B copy for...",
    "postText": "Discover how AI transforms...",
    "assets": [],
    "createdAt": "2026-01-17T12:00:00Z",
    "updatedAt": "2026-01-17T12:00:00Z"
  }
  ```
- Path helpers use composition to avoid duplicate validateId checks
- Assets stored as metadata references only (URI points to Cloud Storage)
- Text content lives in `postText` field, not as an asset
- In 7A, assets are stored on the CreativeVariant doc (embedded array). The `/assets` subcollection paths are reserved for a future milestone if we decide to normalize assets into separate docs.

---

## Milestone 7B: Providers Interfaces + Registry (Stub Mode) ✅ COMPLETED

**Goal:** Make `@agentarmy/providers` non-empty with a clean adapter interface supporting infinite providers, with stub mode for missing config.

**What Changed:**

### Types (@agentarmy/providers)
- `runtime/packages/providers/src/types.ts`:
  - `ProviderKey` - string type for extensibility
  - `PROVIDER_GOOGLE`, `PROVIDER_OPENAI` - reserved provider key constants
  - `ReservedProviderKey` - union type for reserved keys
  - `ProviderCapabilities` - `{ text, image, video }` boolean flags
  - Request/response types for text, image, and video generation
  - All responses include `stub: boolean` flag

### Errors (@agentarmy/providers)
- `runtime/packages/providers/src/errors.ts`:
  - `ProviderNotFoundError` - typed error with `providerKey` property
  - Proper prototype chain fix for reliable `instanceof` checks

### ContentProvider Interface (@agentarmy/providers)
- `runtime/packages/providers/src/contentProvider.ts`:
  - `ContentProvider` interface with:
    - `providerKey: ProviderKey`
    - `capabilities: ProviderCapabilities`
    - `isConfigured(): boolean`
    - `generateText()`, `generateImage()`, `generateVideo()` methods

### Stub Providers (@agentarmy/providers)
- `runtime/packages/providers/src/google-stub.ts`:
  - `GoogleStubProvider` - stub for Google/Gemini
  - `isConfigured()` checks `GOOGLE_API_KEY` or `GEMINI_API_KEY`
  - Default models: `gemini-1.5-pro`, `imagen-3`, `veo-2`
- `runtime/packages/providers/src/openai-stub.ts`:
  - `OpenAIStubProvider` - stub for OpenAI
  - `isConfigured()` checks `OPENAI_API_KEY`
  - Default models: `gpt-4o`, `dall-e-3`, `sora`
- Both return deterministic stub outputs using djb2 hash
- Stub URIs: `stub://image/<hash>`, `stub://video/<hash>`

### Hash Utility (@agentarmy/providers)
- `runtime/packages/providers/src/hash.ts`:
  - `deterministicHash()` - djb2 algorithm, no dependencies

### ProviderRegistry (@agentarmy/providers)
- `runtime/packages/providers/src/registry.ts`:
  - `ProviderRegistry` class with:
    - `register(provider)` - register a provider
    - `get(key)` - get provider or undefined
    - `require(key)` - get provider, fallback to stub for known keys, throw for unknown
  - `defaultRegistry()` - factory with google + openai stubs pre-registered

### Exports (@agentarmy/providers)
- `runtime/packages/providers/src/index.ts`:
  - All types, constants, errors, interface, providers, and registry exported

**Files Created:**
1. `runtime/packages/providers/src/types.ts` - Type definitions
2. `runtime/packages/providers/src/errors.ts` - ProviderNotFoundError
3. `runtime/packages/providers/src/contentProvider.ts` - ContentProvider interface
4. `runtime/packages/providers/src/hash.ts` - Deterministic hash utility
5. `runtime/packages/providers/src/google-stub.ts` - GoogleStubProvider
6. `runtime/packages/providers/src/openai-stub.ts` - OpenAIStubProvider
7. `runtime/packages/providers/src/registry.ts` - ProviderRegistry + defaultRegistry

**Files Modified:**
1. `runtime/packages/providers/src/index.ts` - Barrel exports (replaced placeholder)
2. `docs/STATUS.md` - This section
3. `docs/PROMPTS/2026-01-17_07B_providers_interfaces.md` - Audit trail

**Verification:**

```bash
cd runtime && npm run --workspaces typecheck
```

**Design Notes:**
- Providers never crash when not configured; they return stub outputs marked `stub: true`
- `require()` auto-registers stubs for known keys (google/openai) if not already registered
- Unknown provider keys throw `ProviderNotFoundError`
- All internal imports use `.js` extension (NodeNext requirement)
- No real API calls in 7B (stubs only)

---

## Milestone 7C: A/B Creative Generation Orchestration ✅ COMPLETED

**Goal:** Add minimal orchestration in `@agentarmy/core` that generates A/B creative variants using stub providers, persists them to Firestore, and emits RunEvents.

**What Changed:**

### New Function (@agentarmy/core)
- `runtime/packages/core/src/creative/generateCreativeAB.ts`:
  - `generateCreativeAB(params)` - Main orchestration function
  - `GenerateCreativeABParams` interface with optional `runId`
  - `GenerateCreativeABResult` interface returning both variants

### Function Signature
```typescript
interface GenerateCreativeABParams {
  tenantId: string;
  campaignId: string;
  retestId: string;
  runId?: string;          // optional - only write RunEvents when provided
  platformKey: string;     // e.g. "linkedin"
  providerKeyA: string;    // e.g. "google"
  providerKeyB: string;    // e.g. "openai"
  modelA?: string;
  modelB?: string;
  inputPrompt: string;     // user intent / seed
}

interface GenerateCreativeABResult {
  variantA: CreativeVariant;
  variantB: CreativeVariant;
}
```

### Orchestration Flow
1. Initialize Firebase (never crash if unavailable)
2. Get providers from `defaultRegistry().require(providerKey)`
3. If `runId` provided + Firestore available → emit `creative.briefed` event
4. Generate Variant A text → emit `creative.variant.generated` event
5. Generate Variant B text → emit `creative.variant.generated` event
6. Build CreativeVariant objects with deterministic IDs (`var_A`, `var_B`)
7. Persist variants to Firestore (if available)
8. Emit `creative.assets.stored` event
9. Return both variants (always, even if Firestore unavailable)

### RunEvent Types
- `creative.briefed` - emitted after briefing with `{ retestId, platformKey, inputPrompt }`
- `creative.variant.generated` - emitted per variant with `{ retestId, variantId, option, providerKey, model, stub }`
- `creative.assets.stored` - emitted after persistence with `{ retestId, variantIds }`

### Firestore Persistence
- Variants stored at: `creativeVariantDocPath(tenantId, campaignId, retestId, "var_A|var_B")`
- Events stored at: `runEventDocPath(tenantId, campaignId, runId, eventId)` (only when runId provided)
- Event IDs: `evt_${crypto.randomUUID()}`

**Files Created:**
1. `runtime/packages/core/src/creative/generateCreativeAB.ts` - Main orchestration function

**Files Modified:**
1. `runtime/packages/core/src/index.ts` - Added export for creative generation
2. `docs/STATUS.md` - This section
3. `docs/PROMPTS/2026-01-17_07C_generate_creative_ab.md` - Audit trail

**Verification:**

```bash
cd runtime && npm run --workspaces typecheck
```

**Design Notes:**
- `runId` is optional - RunEvents only written when provided
- Variant persistence always attempted (independent of event logging)
- Never crashes - gracefully handles missing Firestore
- Stub providers only (no real API calls in 7C)
- Empty `assets: []` array (no GCS uploads in 7C)
- Deterministic variant IDs: `var_A`, `var_B`
- ISO timestamps for `createdAt`/`updatedAt`

---

## Milestone 7D: Selection + Winner Lock + 90-Day Retest ✅ COMPLETED

**Goal:** Close the A/B loop - user selects winner, campaign locks in the model/provider, schedules next retest in 90 days.

**What Changed:**

### New Core Function (@agentarmy/core)
- `runtime/packages/core/src/creative/selectCreativeWinner.ts`:
  - `selectCreativeWinner(params)` - Main selection logic
  - `SelectCreativeWinnerParams` interface
  - `SelectCreativeWinnerResult` interface
  - `FirestoreUnavailableError` - thrown when Firestore required but unavailable
  - `VariantNotFoundError` - thrown when selected variant doesn't exist
  - `VariantValidationError` - thrown when variant data invalid or option mismatch

### Function Signature
```typescript
interface SelectCreativeWinnerParams {
  tenantId: string;
  campaignId: string;
  retestId: string;
  option: "A" | "B";
  runId?: string;  // optional - only write RunEvent when provided
}

interface SelectCreativeWinnerResult {
  selectedOption: "A" | "B";
  creativeModelLock: {
    provider: string;   // from variant.providerKey
    model: string;
    choice: "A" | "B";
    chosenAt: string;   // ISO timestamp
  };
}
```

### Selection Flow
1. Initialize Firebase - throw `FirestoreUnavailableError` if unavailable (selection requires persistence)
2. Resolve variantId from option: `"A"` → `"var_A"`, `"B"` → `"var_B"`
3. Read selected CreativeVariant doc via `creativeVariantDocPath()`
4. Validate with `validateCreativeVariant()` - throw `VariantNotFoundError` if missing
5. Validate `variant.option === option` - throw `VariantValidationError` if mismatch
6. Build `creativeModelLock` object (matches existing `CreativeModelLockSchema`)
7. Calculate `nextRetestAt = now + 90 days`
8. Update campaign doc: `creativeModelLock`, `creativeRetestState.status = "idle"`, `nextRetestAt`, `updatedAt`
9. After campaign update succeeds: emit `creative.selected` event (only if `runId` provided)
10. Return result

### API Endpoint
**Route:** `POST /v1/tenants/:tenantId/campaigns/:campaignId/retests/:retestId/creatives/select`

**Request Body:**
```json
{
  "option": "A" | "B",
  "runId": "optional string"
}
```

**Response:**
- 200: `{ ok: true, selectedOption, creativeModelLock }`
- 400: Validation error, variant not found, option mismatch
- 503: Firebase unavailable
- 500: Unexpected error

### Campaign Fields Updated
- `creativeModelLock`: `{ provider, model, choice, chosenAt }` (CreativeModelLockSchema)
- `creativeRetestState`: `{ status: "idle" }`
- `nextRetestAt`: ISO date 90 days from now
- `updatedAt`: Current ISO date

**Files Created:**
1. `runtime/packages/core/src/creative/selectCreativeWinner.ts` - Core selection logic + errors

**Files Modified:**
1. `runtime/packages/core/src/index.ts` - Added export for selection function + errors
2. `runtime/infra/api/src/server.ts` - Added POST endpoint
3. `docs/STATUS.md` - This section
4. `docs/PROMPTS/2026-01-17_07D_select_winner.md` - Audit trail

**Verification:**

```bash
cd runtime && npm run --workspaces typecheck
```

**Design Notes:**
- Selection REQUIRES Firestore (unlike 7C generation which is tolerant)
- Uses existing `CreativeModelLockSchema` from campaign.ts
- 90-day calculation: `Date.now() + 90 * 24 * 60 * 60 * 1000`
- RunEvent `creative.selected` only emitted after campaign update succeeds
- Option validation ensures variant.option matches requested option (catches bad data)
- Thin API, fat core pattern - API does routing/validation, core does business logic

---

## Milestone 7E: Real Image Generation Wired (Google + OpenAI) ⚪ NOT DOCUMENTED

**Goal:** Wire real image generation end-to-end (providers → GCS → Firestore metadata) while keeping stub mode when keys are missing.

**Status:** This milestone’s work exists (or was started) but was not recorded here at the time. Fill in the “What Changed” bullets below with the actual files/behavior from the repo.

**What Changed (fill in):**
- Providers:
  - ...
- Storage (GCS):
  - ...
- Firestore metadata:
  - ...

**Files Modified (fill in):**
1. ...
2. ...

**Verification (fill in):**
cd runtime && npm run --workspaces typecheck
Notes:

Keep the “stub mode if keys missing” behavior consistent with 7B.

Persist only metadata/URIs in Firestore (no bytes).


> I’m intentionally not inventing 7E details because they need to match whatever actually landed in your repo.

---

### 2 Add this section for Milestone 7G (mark as BLOCKED + record what you built)

Paste this right after 7E:

```md
---

## Milestone 7G: Posting Connector POC (LinkedIn) ⚠️ BLOCKED (OAuth / Scopes)

**Goal:** Post an existing PostDraft to LinkedIn using a minimal dev auth strategy (env token), without blocking the rest of the pipeline.

**What Changed:**

### 7G1 - PostDraft publishResult widened (@agentarmy/shared)
- publishResult.organizationUrn` is now optional (was required)
- Added `publishResult.authorUrn?: string` for member posts
- Added `publishResult.authorType: "organization" | "member"` (required when publishResult exists)

### 7G2 - LinkedIn connector member fallback (@agentarmy/connectors)
- Added member posting support:
  - `postTextAsMember({ text })`
  - `getMemberAuthorUrn()` resolution order:
    1) If `LINKEDIN_MEMBER_URN` is set → use it (dev override)
    2) Else try `GET /v2/userinfo` and use `sub` (OIDC)
    3) Else fallback `GET /v2/me` and use `id`
- Preserved existing error handling patterns (401/403/429/5xx) and remote URN extraction order (x-restli-id → location → body)

### 7G3 - Core routing org vs member (@agentarmy/core)
- `publishPostDraft()` now routes:
  - If `organizationUrn` present (request param or `LINKEDIN_ORGANIZATION_URN`) → post as organization (existing flow)
  - Else → post as member (new flow)
- Persistence stores:
  - `authorType` (required)
  - exactly one of `organizationUrn` or `authorUrn` depending on mode
- Run event payload includes `authorType` and the applicable URN.

**Current Blocker (why it’s blocked):**
- LinkedIn identity endpoints are returning 403 in local testing:
  - `/v2/userinfo` → `ACCESS_DENIED ... userinfo.GET.NO_VERSION`
  - `/v2/me` → `ACCESS_DENIED ... me.GET.NO_VERSION`
- Posting is also failing with 403 indicating missing/insufficient member scopes (ex: `r_liteprofile` / OIDC scopes).
- Net: the connector code builds and is type-safe, but LinkedIn OAuth app permissions / token scopes are not currently sufficient to complete the live post.

**Verification (local dev):**
```powershell
# Set token in the SAME terminal used to start the API
$env:LINKEDIN_ACCESS_TOKEN = "<your token>"
Remove-Item Env:LINKEDIN_ORGANIZATION_URN -ErrorAction SilentlyContinue

cd runtime
npm run --workspaces typecheck
npm run --workspaces build
npm run -w @agentarmy/cloudrun-api start

# Member-mode publish test (omit organizationUrn)
curl -s -X POST http://localhost:8080/v1/publish/postdraft `
  -H "Content-Type: application/json" `
  -d '{"tenantId":"t_demo","campaignId":"c_demo","runId":"run_demo","postDraftId":"pd_demo"}'
Notes:

LINKEDIN_MEMBER_URN exists as a dev override to bypass identity calls, but successful posting still requires LinkedIn token scopes that allow posting as a member and/or organization.

This milestone should be revisited once LinkedIn app products/scopes are confirmed and a correctly-scoped token can be minted.

---

## Milestone 8A: BusinessProfile + Prompt Enrichment ✅ COMPLETED

**Goal:** Enable AI-generated content to use real business facts instead of hallucinations.

**What Changed:**

### BusinessProfile Schema (@agentarmy/shared)
- `BusinessProfileSchema` with fields: name, industry, description, brandVoice, targetAudiences
- `validateBusinessProfile()` validator
- Brand voice includes: tone, traits[], avoid[]
- Target audiences include: name, description

### BusinessProfile CRUD API (@agentarmy/cloudrun-api)
- `POST /v1/tenants/:tenantId/business-profiles` - Create profile
- `GET /v1/tenants/:tenantId/business-profiles/:profileId` - Read profile
- `PUT /v1/tenants/:tenantId/business-profiles/:profileId` - Update profile

### Prompt Enrichment (@agentarmy/core)
- `buildEnrichedPrompt()` in `runtime/packages/core/src/creative/promptBuilder.ts`
- Injects business context, brand voice guidelines, target audience into prompts
- Grounding instruction: "Use ONLY the business information provided above"

**Files Created:**
1. `runtime/packages/shared/src/domain/businessProfile.ts`
2. `runtime/packages/core/src/creative/promptBuilder.ts`

**Still TODO:**
- `GET /v1/tenants/:tenantId/business-profiles` - LIST endpoint

---

## Milestone 8B: Real Provider Implementations ✅ COMPLETED

**Goal:** Replace stub providers with real API calls for text and image generation.

**What Changed:**

### Google Real Provider (@agentarmy/providers)
- `GoogleRealProvider` in `runtime/packages/providers/src/google-real.ts`
- Text: Gemini API via `@google/generative-ai` (model: gemini-2.0-flash)
- Image: Vertex AI Imagen via `@google-cloud/aiplatform` (model: imagen-3.0-generate-001)
- Env vars: `GOOGLE_API_KEY` or `GEMINI_API_KEY` for text, `GOOGLE_CLOUD_PROJECT_ID` + `GOOGLE_APPLICATION_CREDENTIALS` for images

### OpenAI Real Provider (@agentarmy/providers)
- `OpenAIRealProvider` in `runtime/packages/providers/src/openai-real.ts`
- Text: GPT-4o via `openai` SDK
- Image: GPT Image 1.5 (replaced deprecated DALL-E 3)
- Env var: `OPENAI_API_KEY`

### Registry Auto-Selection
- `defaultRegistry()` automatically uses real providers when API keys present
- Falls back to stub providers when keys missing

**Files Modified:**
1. `runtime/packages/providers/src/google-real.ts` - Gemini + Vertex AI Imagen
2. `runtime/packages/providers/src/openai-real.ts` - GPT-4o + GPT Image 1.5
3. `runtime/packages/providers/src/registry.ts` - Auto-select real vs stub
4. `runtime/packages/providers/package.json` - Added `@google-cloud/aiplatform`

**Verification:**
All four providers tested working: GPT-4o ✅, Gemini ✅, GPT Image 1.5 ✅, Imagen ✅

---

## Milestone 8C: Multi-Platform Content Generation ✅ COMPLETED

**Goal:** Generate platform-tailored content for Facebook, Instagram, LinkedIn.

**What Changed:**

### Platform Specifications (@agentarmy/core)
- `runtime/packages/core/src/creative/platformSpecs.ts`
- Configs for: facebook, instagram, linkedin
- Each includes: maxLength, tone, hashtagCount, emojiUsage, guidelines

### Multi-Platform Generator (@agentarmy/core)
- `generatePlatformContent()` in `runtime/packages/core/src/creative/generatePlatformContent.ts`
- Generates text for multiple platforms in one call
- Combines platform specs + business profile + base prompt

**Files Created:**
1. `runtime/packages/core/src/creative/platformSpecs.ts`
2. `runtime/packages/core/src/creative/generatePlatformContent.ts`

**Files Modified:**
1. `runtime/packages/core/src/index.ts` - Exports

---

## Milestone 8D: Firebase Credentials Separation ✅ COMPLETED

**Goal:** Allow Firebase and Vertex AI to use different GCP projects/credentials.

**What Changed:**

### Firebase Init (@agentarmy/firebase)
- `initFirebase()` now checks `FIREBASE_CREDENTIALS` env var first
- Falls back to `GOOGLE_APPLICATION_CREDENTIALS` if not set
- Explicitly sets `projectId` from `FIREBASE_PROJECT_ID` or service account JSON

**Env Vars:**
- `FIREBASE_CREDENTIALS` - Path to Firebase service account JSON
- `FIREBASE_PROJECT_ID` - Firebase project ID (optional, reads from JSON)
- `GOOGLE_APPLICATION_CREDENTIALS` - Path to Vertex AI service account JSON
- `GOOGLE_CLOUD_PROJECT_ID` - Vertex AI project ID

**Files Modified:**
1. `runtime/packages/firebase/src/index.ts`

---

## Milestone 8E: Firestore A/B Pipeline ✅ COMPLETED

**Goal:** Full A/B creative generation with Firestore persistence, GCS image storage, and multi-platform expansion.

**What Changed:**

### API Endpoints (@agentarmy/cloudrun-api)
- `POST /v1/tenants/:tenantId/campaigns/:campaignId/retests/:retestId/creatives/generate` - Generate A/B text + images
- `GET /v1/tenants/:tenantId/campaigns/:campaignId/retests/:retestId/creatives` - List variants
- `POST /v1/tenants/:tenantId/campaigns/:campaignId/retests/:retestId/creatives/expand` - Phase 2 multi-platform expansion
- `POST /v1/tenants/:tenantId/campaigns/:campaignId/retests/:retestId/creatives/select` - Lock winner (90-day timer)

### Scripts (runtime/scripts/)
- `review-from-firestore.mjs` - Phase 1 HTML review from Firestore data (A/B comparison)
- `review-expanded-platforms.mjs` - Phase 2 HTML review (Facebook + Instagram + LinkedIn)

### Core Functions (@agentarmy/core)
- `buildMultiPlatformReviewHTML()` - 3-platform review page builder
- `generatePlatformContent()` - Multi-platform text generation

### Files Created
1. `runtime/packages/core/src/creative/buildMultiPlatformReviewHTML.ts`
2. `runtime/scripts/review-expanded-platforms.mjs`

### Files Modified
1. `runtime/packages/core/src/index.ts` - Added export for buildMultiPlatformReviewHTML
2. `runtime/infra/api/src/server.ts` - Added expand endpoint

**Verified Flow:**
1. Create BusinessProfile + Campaign + Retest
2. Phase 1: Generate A/B (OpenAI vs Google) → Review HTML (ab-review.html)
3. Select winning provider
4. Phase 2: Expand to Instagram + LinkedIn → Review HTML (expanded-review.html)
5. Lock winner → 90-day timer starts

**Verification:**
```bash
# Type check
cd runtime && npm run --workspaces typecheck

# Phase 1 review (after generate)
node runtime/scripts/review-from-firestore.mjs --tenant T --campaign C --retest R

# Phase 2 review (after selection)
node runtime/scripts/review-expanded-platforms.mjs --tenant T --campaign C --retest R --winning A
```

---

## Phase 8E: Data Model Refactor (retests → abTests + contentItems) ✅ COMPLETE

**Goal:** Split the confusing "retests" collection into two clear collections:
- `abTests/` for A/B provider selection tests
- `contentItems/` for generated content posts

### Phase 8E-1: Path Functions ✅
- Added 8 new Firestore path functions to `@agentarmy/firebase`
- `abTestsColPath`, `abTestDocPath`, `abTestCreativesColPath`, `abTestCreativeDocPath`
- `contentItemsColPath`, `contentItemDocPath`, `contentItemCreativesColPath`, `contentItemCreativeDocPath`

### Phase 8E-2: A/B Test Endpoints ✅
- Updated `/creatives/*` endpoints to store in `abTests/`
- Updated core functions: `generateCreativeAB`, `selectCreativeWinner`
- Updated `generateCreativeImageAsset` with `collectionType` parameter

### Phase 8E-3: Content Endpoints ✅
- Updated `/content/generate` to store in `contentItems/`
- Updated `/content/list` to query from `contentItems/`
- Response now includes `itemId` instead of `retestId`

### Phase 8E-4: Frontend + Cleanup ✅
- Updated API types (`retestId` → `itemId`)
- Updated BucketItems component to use `itemId`
- Added `@deprecated` notices to old path functions
- Updated documentation

**New Data Structure:**
```
tenants/{tenantId}/campaigns/{campaignId}/
├── abTests/{testId}/
│   └── creatives/var_A, var_B
└── contentItems/{itemId}/
    └── creatives/var_A
```

**Migration Note:** Old data in `retests/` collection is NOT automatically migrated. The old path functions still exist for backward compatibility but are marked `@deprecated`.

---

## Milestone 9: React Dashboard + Website Scraper Agent ✅ COMPLETED

**Goal:** Full web UI for platform management with AI-powered business profile import.

**What Changed:**

### React Dashboard (@agentarmy/web)
- Full Vite + React 19 + TypeScript + Tailwind CSS application
- React Query v5 for data fetching and cache management
- shadcn/ui component library (Dialog, Button, Input, Textarea, Select, Tabs, etc.)
- Radix UI primitives for accessibility

### Pages
- **Business Profiles** (`/business-profiles`)
  - List all profiles in responsive card grid
  - Create profile dialog with manual entry OR website import
  - ProfileCard component with industry badge
- **Campaigns** (`/campaigns`)
  - List all campaigns in responsive card grid
  - Create campaign dialog with business profile selector
  - CampaignCard with status badge and objective preview
- **Campaign Detail** (`/campaigns/:id`)
  - Campaign header with business profile info
  - Full A/B test workflow (3 steps)
- **A/B Test Workflow** (`/campaigns/:id/ab-test`)
  - Step 1: Generate A/B variants with side-by-side comparison
  - Step 2: Select winner (A or B)
  - Step 3: Expand to multiple platforms

### Website Scraper Agent (Business Profile Import)
- Backend: `POST /v1/analyze-website` endpoint
- Multi-page crawl (homepage + about/services/testimonials/faq)
- Link scoring by keywords to find relevant pages
- GPT-4o extraction of business profile data
- Security: `requireTenant` middleware, 10s/60s timeouts, User-Agent headers
- Frontend: Tabbed dialog with "Manual Entry" / "Import from Website"

### API Endpoints Added
- `POST /v1/analyze-website` - Website analysis with GPT-4o
- `GET /v1/assets/signed-url` - GCS signed URLs for image display

### Files Created
1. `runtime/web/` - Complete React application
2. `runtime/web/src/pages/` - BusinessProfiles, Campaigns, CampaignDetail, ABTestWorkflow
3. `runtime/web/src/components/ui/` - shadcn components (dialog, button, input, select, tabs, etc.)
4. `runtime/web/src/components/profiles/` - ProfileCard, CreateProfileDialog
5. `runtime/web/src/components/campaigns/` - CampaignCard, CreateCampaignDialog, CampaignHeader
6. `runtime/web/src/components/ab-test/` - VariantComparisonCard, Step1Generate, Step2Select, Step3Expand
7. `runtime/web/src/hooks/` - useBusinessProfiles, useCampaigns, useCreateProfile, useCreateCampaign, useCreativeVariants
8. `runtime/web/src/api/` - client.ts, endpoints.ts, types.ts

**Verification:**
```powershell
cd runtime/web
npm run typecheck
npm run build
npm run dev

# Test flows:
# 1. Create business profile (manual or website import)
# 2. Create campaign linked to profile
# 3. Generate A/B variants
# 4. View image comparison (via signed URLs)
# 5. Select winner
# 6. Expand to multiple platforms
```

---

## Milestone 10: Visual Brand Guidelines ✅ COMPLETED

**Goal:** Make AI-generated images brand-consistent by enriching prompts with visual context.

**What Changed:**

### Milestone 10A - BusinessProfile Schema Extension (@agentarmy/shared)
- Added `VisualBrandGuidelinesSchema` with visual brand fields:
  - **Color Palette:** primaryColor, secondaryColor, accentColors (hex codes)
  - **Style Preferences:** visualStyle (professional/playful/modern/classic/edgy/elegant), photographyStyle (lifestyle/product/illustration/abstract/mixed)
  - **Content Guidelines:** mustInclude, mustAvoid (arrays of visual elements)
- All fields optional - existing profiles unaffected
- Type-safe enums for consistent UI/backend alignment

### Milestone 10B - Website Scraper Visual Extraction (@agentarmy/cloudrun-api)
- Enhanced GPT-4o prompt to analyze visual brand alongside text content
- Extracts colors from HTML/CSS, design aesthetic, photography patterns
- Best-effort extraction - omits fields it cannot determine
- Defensive error handling for OpenAI response parsing

### Milestone 10C - Image Prompt Enrichment (@agentarmy/core)
- Created `buildEnrichedImagePrompt()` - image equivalent of `buildEnrichedPrompt()`
- Section-based output: IMAGE CONTEXT, VISUAL BRAND GUIDELINES, IMAGE REQUEST
- Gracefully handles missing visual guidelines
- Exported from @agentarmy/core

### Milestone 10D - Integration With Image Generation (@agentarmy/core + API)
- businessProfile passed from API → generateCreativeImageAsset()
- Prompts enriched before sending to OpenAI/Google providers
- Both A/B variants receive same brand context
- Works with GPT Image 1.5 and Imagen 3

### Milestone 10E - UI Form Fields (@agentarmy/web)
- Added "Visual Brand Guidelines" section to CreateProfileDialog
- Color inputs: Dual interface (color picker + hex text input)
- Style dropdowns: Pre-defined enums matching backend schema
- Content textareas: Comma-separated lists
- Pre-fill from website import and edit mode

**Files Modified:**
1. `runtime/packages/shared/src/domain/businessProfile.ts` - Schema extension
2. `runtime/packages/core/src/creative/imagePromptBuilder.ts` - New file
3. `runtime/packages/core/src/creative/generateCreativeImageAsset.ts` - Wired enrichment
4. `runtime/packages/core/src/index.ts` - Exports
5. `runtime/infra/api/src/server.ts` - Website scraper enhancement
6. `runtime/web/src/components/profiles/CreateProfileDialog.tsx` - UI form
7. `runtime/web/src/api/types.ts` - Frontend types

**Verification:**
```bash
cd runtime && npm run --workspaces typecheck
cd runtime/web && npm run build
```

**Notes:**
- Images now as brand-consistent as text generation
- Website scraper extracts visual brand automatically
- Manual editing supported for refinement
- All fields optional for backward compatibility

---

## Phase 10-Pre: Backend Prep for Calendar ✅ COMPLETED

**Goal:** Prepare backend infrastructure for calendar-based content scheduling.

**What Changed:**

### Schema Extensions (@agentarmy/shared)
- Added `scheduledFor?: string` (ISO date) to ContentItem schema
- Added `businessProfileId: string` to ContentItem schema
- Extended ContentItem status enum to include `'scheduled'` as 5th status
- Status values: `draft` | `pending_review` | `approved` | `rejected` | `scheduled`

### New API Endpoints (@agentarmy/cloudrun-api)
- `GET /v1/business-profiles/:profileId/content` - List all content for a business profile
- `PATCH /v1/buckets/:bucketId/content/:itemId` - Update content item (for scheduling)

### Core Logic (@agentarmy/core)
- Content items can now be scheduled to specific dates
- Scheduling updates both `scheduledFor` and `status` fields

**Files Modified:**
1. `runtime/packages/shared/src/domain/contentItem.ts` - Schema extensions
2. `runtime/infra/api/src/server.ts` - New endpoints
3. `runtime/packages/firebase/src/paths.ts` - Path helpers for content queries

**Verification:**
```bash
cd runtime && npm run --workspaces typecheck
```

---

## Phase 10A: Calendar Week View ✅ COMPLETED

**Goal:** Implement a week-view calendar for scheduling content across platforms.

**What Changed:**

### Calendar Components (@agentarmy/web)
- **CalendarWeekView** - Main 7-day × 3-platform grid component
- **CalendarCard** - Individual content card in calendar cells
- **ContentDetailDrawer** - Slide-out panel for full content details
- **ReadyToScheduleSidebar** - List of approved content ready to be scheduled

### Drag-Drop Scheduling
- Integrated `@dnd-kit/core` for drag-drop functionality
- Click vs drag detection using activation constraints (`distance: 8`)
- Drag content from sidebar or between calendar cells
- Visual drop indicators during drag operations

### Content Detail Drawer
- Shows full content text and image preview
- Schedule/Unschedule controls with date picker
- Platform badge and status indicators
- Slide-out animation from right side

### React Query Hooks (@agentarmy/web)
- `useProfileContent` - Fetch content items for a business profile
- `useUpdateContentSchedule` - Mutation for scheduling/unscheduling

**Files Created:**
1. `runtime/web/src/components/calendar/CalendarWeekView.tsx`
2. `runtime/web/src/components/calendar/CalendarCard.tsx`
3. `runtime/web/src/components/calendar/ContentDetailDrawer.tsx`
4. `runtime/web/src/components/calendar/ReadyToScheduleSidebar.tsx`
5. `runtime/web/src/hooks/useProfileContent.ts`
6. `runtime/web/src/hooks/useUpdateContentSchedule.ts`

**Files Modified:**
1. `runtime/web/src/pages/ProfileDetail.tsx` - Added Calendar tab
2. `runtime/web/package.json` - Added @dnd-kit dependencies

**Verification:**
```bash
cd runtime/web && npm run dev
# Navigate to Business Profile > Calendar tab
# Test drag-drop from sidebar to calendar
# Test clicking content to open detail drawer
```

---

## A/B Test Inline Flow ✅ COMPLETED

**Goal:** Streamline A/B test creation by combining bucket creation with variant generation.

**What Changed:**

### Two-Step Wizard Dialog (@agentarmy/web)
- **Step 1:** Bucket name and platform selection
- **Step 2:** Text prompt and image prompt inputs for A/B generation
- Single "Create & Generate" action creates bucket + generates variants
- Auto-navigates to A/B review page after generation

### A/B Winner Content Creation
- When user selects A/B winner, approved content items are automatically created
- Content created for all three platforms (Facebook, Instagram, LinkedIn)
- Uses winning provider for all platform content generation
- Content status set to `approved` and ready for scheduling

### API Integration
- Bucket creation returns bucket ID
- A/B generation called immediately with new bucket ID
- Success redirects to `/buckets/:id/ab-review`

**Files Modified:**
1. `runtime/web/src/components/buckets/CreateBucketDialog.tsx` - Two-step wizard
2. `runtime/web/src/hooks/useCreateBucket.ts` - Returns bucket ID
3. `runtime/web/src/pages/ABReview.tsx` - Winner selection triggers content creation

**Verification:**
```bash
cd runtime/web && npm run dev
# Click "New Bucket" button
# Complete Step 1 (name, platform)
# Complete Step 2 (prompts)
# Click "Create & Generate"
# Verify navigation to A/B review
# Select winner and verify content creation
```

---

## Phase 11: Usage Tracking ✅ COMPLETED

**Goal:** Track AI generation costs per business profile for billing and analytics.

**What Changed:**

### Pricing Configuration (@agentarmy/core)
- `runtime/packages/core/src/pricing.ts` - Centralized pricing constants
- Per-token pricing for GPT-4o and Gemini 2.0 Flash
- Per-image pricing for GPT Image 1.5 and Imagen 3.0
- Cost calculation functions: `calculateTextCost()`, `calculateImageCost()`

### Usage Metadata (@agentarmy/providers)
- Extended provider response types with `UsageMetadata`
- OpenAI: Captures `prompt_tokens`, `completion_tokens` from response
- Google: Captures `promptTokenCount`, `candidatesTokenCount` from response
- Both text and image generation now return usage data

### Firestore Usage Aggregation
- Path: `tenants/{tenantId}/usage/{yearMonth}/profiles/{profileId}`
- Monthly aggregation per business profile
- Fields: `textTokens`, `imageCount`, `estimatedCost`, `lastUpdated`
- `recordUsage()` function for atomic increments

### API Endpoint
- `GET /v1/business-profiles/:profileId/usage` - Get current month usage
- Returns: tokens, images, estimated cost for the profile

### UI Display (@agentarmy/web)
- "AI Usage This Month" card in Profile Overview tab
- Shows token count, image count, estimated cost
- Auto-refreshes with React Query

**Files Created:**
1. `runtime/packages/core/src/pricing.ts` - Pricing configuration
2. `runtime/web/src/hooks/useProfileUsage.ts` - Usage data hook

**Files Modified:**
1. `runtime/packages/providers/src/types.ts` - UsageMetadata type
2. `runtime/packages/providers/src/openai-real.ts` - Capture usage
3. `runtime/packages/providers/src/google-real.ts` - Capture usage
4. `runtime/packages/firebase/src/paths.ts` - Usage path helpers
5. `runtime/infra/api/src/server.ts` - Usage endpoint + recordUsage calls
6. `runtime/web/src/pages/ProfileDetail.tsx` - Usage display card

**Verification:**
```bash
cd runtime && npm run --workspaces typecheck
cd runtime/web && npm run dev
# Generate content for a business profile
# Check Profile Overview tab for usage display
# Verify Firestore usage document created
```

---

## Bug Fixes (January 2026) ✅ COMPLETED

**Goal:** Fix various issues discovered during development.

### Color Picker Display Fix
- **Issue:** Color picker inputs not showing colors from saved profiles
- **Cause:** Colors stored with various formats (rgb, hex without #, etc.)
- **Fix:** Normalize all colors to `#RRGGBB` format for `input type="color"`
- **File:** `runtime/web/src/components/profiles/CreateProfileDialog.tsx`

### Content List Endpoint Fix
- **Issue:** Content list returning empty or malformed data
- **Cause:** Different data structures for A/B winners vs generated content
- **Fix:** Handle both flat (A/B winner) and nested (generated) content structures
- **File:** `runtime/infra/api/src/server.ts`

### Image Preview Cropping Fix
- **Issue:** Images in A/B comparison cards cropped (top/bottom cut off)
- **Cause:** `object-cover` with `aspect-video` container
- **Fix:** Changed to `object-contain` with flexible height (`min-h-48 max-h-80`)
- **File:** `runtime/web/src/components/ab-test/VariantComparisonCard.tsx`

### Usage Tracking Integration Fix
- **Issue:** Usage not being recorded during content generation
- **Cause:** `recordUsage()` calls missing from generate endpoints
- **Fix:** Added `recordUsage()` calls to content/generate endpoint
- **File:** `runtime/infra/api/src/server.ts`

---

## Website Scraper Investigation (January 2026)

**Goal:** Understand limitations of color extraction from websites.

**Findings:**

### Current Implementation
- Uses regex-based CSS extraction from HTML
- Looks for `background-color`, `color`, `--primary-color` patterns
- GPT-4o also infers brand colors from business name/context

### Limitations Identified
- Regex extraction is inherently inconsistent (dynamic CSS, bundled styles)
- AI models infer colors for well-known companies from training data
- Color extraction accuracy: ~60% (best-effort)
- Users should manually verify/correct extracted colors

### Future Improvement Identified
- **Playwright-based extraction** would be more reliable
- Render page in headless browser
- Use `getComputedStyle()` on actual DOM elements
- Extract colors from rendered visual output

### Recommendation
- Current approach acceptable for MVP (with manual correction option)
- Playwright integration deferred to future iteration

---

## 🔒 SECURITY POSTURE (Updated February 2026)

### ✅ RESOLVED CRITICAL GAPS (Phase 14)

**1. Tenant Authentication Vulnerability** ✅ FIXED (Phase 14D)
- **Was:** Tenant ID accepted from client-supplied `x-tenant-id` header without verification
- **Now:** Firebase ID token verified server-side via `requireAuth` middleware; tenantId derived from `users/{uid}` Firestore doc

**2. Unauthenticated Endpoints** ✅ FIXED (Phase 14D)
- **Was:** `/v1/creative/image-asset`, `/v1/creative/video-asset`, `/v1/publish/postdraft`, `/v1/assets/signed-url` had no auth
- **Now:** All 4 endpoints protected with `requireAuth` middleware

### ⚠️ REMAINING GAPS

**3. No Timeouts on External Calls**
- **Affected:** `linkedin.ts`, `facebook.ts`, provider SDK calls
- **Risk:** Hung requests can tie up Cloud Run instances
- **Required Fix:** Add explicit timeouts with AbortController (30s API, 120s media)

**4. Open CORS Policy**
- **Issue:** `app.use(cors())` allows any origin
- **File:** `server.ts`
- **Fix:** Restrict to known frontend origins

**5. Missing Provider Response Validation**
- **Issue:** Video generation doesn't validate `resp.bytes` before upload
- **Fix:** Validate all provider responses before processing

**6. Client Errors Return 500**
- **Issue:** Unknown provider keys bubble to 500 status codes
- **Fix:** Add Zod validation with proper error mapping to 400

### ✅ COMPLETED SECURITY MEASURES

- [x] Firebase Auth token verification on all protected endpoints (Phase 14D)
- [x] Google Sign-In with allowlist-gated beta access (Phase 14A/B)
- [x] Server-side tenantId derived from verified token, not client headers (Phase 14D)
- [x] Automatic token refresh on 401 with single retry (Phase 14D)
- [x] Multi-tenant Firestore data model (all data scoped under `tenants/{tenantId}/`)
- [x] Tenant-scoped data access patterns in code
- [x] Firestore security rules (basic tenant isolation)
- [x] No secrets committed to repository
- [x] Separate credentials for Firebase vs Vertex AI
- [x] Tenant binding enforcement on body-based endpoints (Security Hardening Feb 2026)
- [x] Signed URL tenant scoping (Security Hardening Feb 2026)
- [x] SSRF protection on website analyzer (Security Hardening Feb 2026)
- [x] Per-tenant rate limiting on expensive endpoints (Security Hardening Feb 2026)

---

## Beta Access Control ✅ IMPLEMENTED (February 2026)

**Goal:** Restrict production access to approved beta testers only, managed via Firestore without redeployment.

### How It Works
- Reuses the existing `allowlist` Firestore collection from Phase 14B
- Document ID = lowercase email address (e.g., `sherry@example.com`)
- Document must have `approved: true` field to grant access
- `requireAuth` middleware checks allowlist after Firebase token verification
- 5-minute in-memory cache to avoid per-request Firestore reads
- Stale cache fallback on Firestore errors (fail-open for existing cache, fail-closed if no cache)
- **Production only** — allowlist check bypassed when `NODE_ENV !== 'production'`

### Managing Beta Testers
1. Go to Firebase Console → Firestore → `allowlist` collection
2. Add document with ID = email address (lowercase)
3. Set field: `approved: true`
4. User can access within 5 minutes (cache TTL)

### Removal
To remove access: set `approved: false` or delete the document from Firestore. Takes effect within 5 minutes.

### Error Response
Unapproved users receive HTTP 403:
```json
{ "ok": false, "error": "Beta access restricted. Contact support for access." }
```

### Files Modified
1. `runtime/infra/api/src/middleware/tenantAuth.ts` — Added `loadBetaWhitelist()` cache + check in `requireAuth`

### Single Collection for Frontend + Backend
- **Phase 14B** — Frontend checks `allowlist/{email}` during Google Sign-In (client-side gate)
- **Beta whitelist** — Backend checks same `allowlist` collection with `approved === true` in `requireAuth` middleware (server-side enforcement)
- Single source of truth: one collection, one set of documents

### Future
Remove this check when launching to production with a proper subscription/billing system.

---

## Phase 13: CSV Export for Social Media Platforms ✅ COMPLETED

**Goal:** Export scheduled content as CSV for bulk import to SocialPilot or Buffer.

**What Changed:**

### Research Findings
- SocialPilot has no public REST API (Zapier integration only)
- Buffer has well-documented REST API (OAuth2, 60 req/min)
- Decision: Implement CSV export that works with both platforms

### CSV Exporter Module (@agentarmy/core)
- `generateSocialPilotCSV()` - 6-column format (Caption, Images, DateTime, AccountID, Comment, Tags)
- `generateBufferCSV()` - 4-column format (Text, Image URL, Tags, Posting Time)
- `generateCSV()` - Unified function with format parameter
- `getExportFilename()` - Generates timestamped filenames

### Export Endpoint (@agentarmy/cloudrun-api)
- `GET /v1/tenants/:tenantId/business-profiles/:profileId/content/export`
- Query params: `format` (socialpilot|buffer), `status`, `startDate`, `endDate`
- Returns CSV file with Content-Disposition header for download
- Images included as 7-day signed URLs

### Frontend Components (@agentarmy/web)
- `ExportDialog` - Format selector, date range picker, download button
- `useExportContent` hook - Handles blob download in browser
- Export button added to Calendar tab header

**Files Created:**
1. `runtime/packages/core/src/export/csvExporter.ts` - CSV generation logic
2. `runtime/web/src/components/calendar/ExportDialog.tsx` - Export UI
3. `runtime/web/src/hooks/useExportContent.ts` - Export mutation hook

**Files Modified:**
1. `runtime/packages/core/src/index.ts` - Export barrel
2. `runtime/infra/api/src/server.ts` - Export endpoint
3. `runtime/web/src/pages/ProfileDetail.tsx` - Added export button

**Verification:**
```bash
# Backend test
curl "http://localhost:8080/v1/tenants/T123/business-profiles/BP123/content/export?format=socialpilot" \
  -H "x-tenant-id: T123" > export.csv

# Frontend test
# Navigate to Profile > Calendar tab
# Click "Export CSV" button
# Select format (SocialPilot or Buffer)
# Optionally set date range
# Click "Download CSV"
```

---

## Phase 14: Firebase Authentication & Multi-Tenancy ✅ COMPLETED

**Goal:** Replace insecure header-based tenant identification with full Firebase Authentication, closing the critical security gap that allowed any caller to impersonate any tenant.

### Phase 14A: Firebase Auth + Google Sign-In ✅

**What Changed:**
- Integrated Firebase SDK (`firebase` npm package) in frontend
- Created Firebase config with staging project (`outreachagentics-staging`)
- Login page with "Outreach Agentics" branding and Google Sign-In via popup
- `AuthContext` provides `{ user, tenantId, loading, signInWithGoogle, signOut }`
- `ProtectedRoute` component guards authenticated routes (spinner while loading, redirect to `/login`)
- User menu in TopNav with avatar, name, email, and sign-out dropdown
- Sidebar rebranded from "AgentArmy" to "Outreach Agentics"

**Files Created:**
1. `runtime/web/src/lib/firebase.ts` - Firebase app init, exports `auth`, `db`, `googleProvider`
2. `runtime/web/src/contexts/AuthContext.tsx` - Auth state management
3. `runtime/web/src/pages/Login.tsx` - Login page with Google Sign-In
4. `runtime/web/src/components/auth/ProtectedRoute.tsx` - Route guard

**Files Modified:**
1. `runtime/web/src/App.tsx` - AuthProvider wrapper, `/login` route, ProtectedRoute
2. `runtime/web/src/components/layout/TopNav.tsx` - User profile dropdown
3. `runtime/web/src/components/layout/Sidebar.tsx` - "Outreach Agentics" branding

### Phase 14B: Allowlist Check + User/Tenant Bootstrap ✅

**What Changed:**
- `allowlist/{email}` Firestore collection gates beta access
- Non-allowlisted emails rejected with user-friendly error message
- First login auto-creates:
  - `users/{uid}` doc with `{ tenantId: "t_{uid}", role: "owner", email, createdAt }`
  - `tenants/t_{uid}` doc with `{ name: "{email}'s Workspace", plan: "beta", createdAt }`
- Subsequent logins read existing `tenantId` from `users/{uid}` doc
- `tenantId` available via `useAuth().tenantId`

**Files Modified:**
1. `runtime/web/src/lib/firebase.ts` - Added `db` (Firestore) export
2. `runtime/web/src/contexts/AuthContext.tsx` - Allowlist check, user/tenant bootstrap, tenantId state

### Phase 14C: Dynamic Tenant ID ✅

**What Changed:**
- Removed hardcoded `VITE_TENANT_ID` environment variable
- API client uses mutable module-level ref pattern (`setTenantId`/`getTenantId`)
- Axios request interceptor adds `x-tenant-id` header dynamically
- `AuthContext` syncs `tenantId` to API module via `useEffect`
- All 18 endpoint functions in `endpoints.ts` use `getTenantId()`
- `useExportContent` and `CreateBucketDialog` updated to use dynamic tenant

**Files Modified:**
1. `runtime/web/src/api/client.ts` - `setTenantId()`/`getTenantId()` + interceptor
2. `runtime/web/src/api/endpoints.ts` - 18 replacements of hardcoded tenant ID
3. `runtime/web/src/contexts/AuthContext.tsx` - `useEffect` sync to API module
4. `runtime/web/src/hooks/useExportContent.ts` - Dynamic tenant ID
5. `runtime/web/src/components/buckets/CreateBucketDialog.tsx` - `useAuth().tenantId`
6. `runtime/web/.env.local` - Removed `VITE_TENANT_ID`
7. `runtime/web/.env.example` - Removed `VITE_TENANT_ID`

### Phase 14D: Backend Token Verification ✅

**What Changed:**
- New `verifyTokenAndGetTenant()` in `@agentarmy/firebase` package
  - Verifies Firebase ID token via `admin.auth().verifyIdToken()`
  - Reads `users/{uid}` from Firestore to get `tenantId`
  - Returns `{ uid, email, tenantId }` or throws
- `requireAuth` middleware replaces old `requireTenant`
  - Extracts `Authorization: Bearer <token>` from header
  - Calls `verifyTokenAndGetTenant()` for server-side verification
  - Sets `req.auth = { uid, email, tenantId }` on request
  - Returns 401 JSON if token missing, invalid, or user has no tenant
- All routes updated from `requireTenant` to `requireAuth`
- 4 previously unprotected endpoints now require auth:
  - `/v1/creative/image-asset`
  - `/v1/creative/video-asset`
  - `/v1/publish/postdraft`
  - `/v1/assets/signed-url`
- Frontend sends `Authorization: Bearer <token>` on every request
- 401 response triggers automatic token refresh + retry (once)
- Failed retry redirects to `/login`

**Files Created:**
1. `runtime/packages/firebase/src/auth.ts` - `verifyTokenAndGetTenant()` + `VerifiedUser` type

**Files Modified:**
1. `runtime/packages/firebase/src/index.ts` - Added `export * from "./auth.js"`
2. `runtime/infra/api/src/middleware/tenantAuth.ts` - Replaced `tenantAuth`/`requireTenant` with `requireAuth`
3. `runtime/infra/api/src/server.ts` - All routes use `requireAuth`, 4 open endpoints protected
4. `runtime/web/src/api/client.ts` - Bearer token header + 401 retry logic

### Infrastructure
- Firebase project: `outreachagentics-staging`
- Domain registered: `outreachagentics.com`
- Vertex AI enabled on staging project

### Security Model
- Google Sign-In only (no email/password)
- Allowlist controls beta access (`allowlist/{email}` collection)
- Firebase ID tokens verified server-side via Admin SDK
- `tenantId` derived from Firestore `users/{uid}` doc, NOT client headers
- Tokens auto-refresh on 401 responses (single retry)
- Public endpoints remain unauthenticated: `/health`, `/v1/echo`, `/v1/validate`, `/v1/firebase-status`

### Verification
```bash
# Build
cd runtime && npm run build --workspace=@agentarmy/firebase
cd runtime && npm run --workspaces typecheck
cd runtime/web && npm run build

# Manual testing
# 1. Sign in → all CRUD operations work
# 2. Network tab: requests have Authorization: Bearer <token>
# 3. curl http://localhost:8080/v1/tenants/t_x/business-profiles → 401
# 4. curl -H "x-tenant-id: t_x" http://localhost:8080/v1/tenants/t_x/business-profiles → 401 (header alone no longer works)
# 5. curl http://localhost:8080/health → 200 (public)
```

---

## Security Hardening (February 2026) ✅ COMPLETED

**Goal:** Close remaining security gaps on API endpoints before removing beta allowlist.

### 1. Tenant Binding Enforcement
- All body-based endpoints now validate `req.body.tenantId` matches `req.auth.tenantId`
- Param-based `/creatives/select` also patched (was missing the check present on `/creatives/generate`, `/creatives/expand`, `/content/generate`)
- Affected endpoints: `/v1/creative/image-asset`, `/v1/creative/video-asset`, `/v1/publish/postdraft`, `/creatives/select`
- Returns 403 on mismatch

### 2. Signed URL Tenant Scoping
- `GET /v1/assets/signed-url` validates requested GCS path starts with `tenants/{authTenantId}/`
- Prevents cross-tenant file access via signed URL minting
- Returns 403 for unauthorized paths

### 3. SSRF Protection
- `POST /v1/analyze-website` validates URLs before fetching
- Blocks: private IPs (`10.x`, `172.16-31.x`, `192.168.x`), localhost, cloud metadata endpoints (`169.254.169.254`, `metadata.google.internal`), non-HTTP(S) protocols
- `isPublicUrl()` utility function added to server.ts
- Returns 400 for blocked URLs

### 4. Rate Limiting
- In-memory per-tenant sliding window rate limiter (no new dependencies)
- 5-minute cleanup interval prevents memory leaks
- Limits applied to expensive AI endpoints:
  - `analyze-website`: 10/min
  - `creatives/generate`: 20/min
  - `creatives/expand`: 20/min
  - `content/generate`: 30/min
  - `image-asset`: 20/min
  - `video-asset`: 10/min
- Returns 429 when exceeded

**Files Modified:**
1. `runtime/infra/api/src/server.ts` — All 4 fixes in single file

**Verification:**
```bash
cd runtime/infra/api && npx tsc --noEmit  # passes clean
```

**Manual Tests:**
1. Tenant binding: `POST /v1/creative/image-asset` with mismatched `tenantId` → 403
2. Signed URL: `GET /v1/assets/signed-url?uri=gs://bucket/tenants/OTHER/img.png` → 403
3. SSRF: `POST /v1/analyze-website` with `{"url":"http://169.254.169.254/"}` → 400
4. Rate limit: 11th `POST /v1/analyze-website` in 60s → 429

---

## Outstanding Items

### High Priority
- [x] ~~Security: Tenant auth verification (Firebase Auth token validation)~~ ✅ Phase 14D
- [x] ~~Security: Protect `/creative/*` and `/publish/*` endpoints~~ ✅ Phase 14D
- [ ] Add timeouts to all external API calls
- [ ] Phase 14E: Onboarding Wizard - First-time user experience
- [ ] Phase 14F: Deployment - Cloud Run + Firebase Hosting + domain setup

### Medium Priority
- [ ] Phase 12: Dashboard Inbox Counts - Show counts across all profiles rather than per-profile
- [ ] Auto-trigger retest after 90 days (Cloud Scheduler)
- [ ] Edit/Delete for business profiles and campaigns
- [ ] Restrict CORS to known frontend origins

### Completed (Previously Outstanding)
- [x] UI for campaign management (Milestone 9)
- [x] LIST endpoint for business profiles
- [x] Save HTML reviews with timestamps
- [x] Calendar week view with drag-drop scheduling (Phase 10A)
- [x] Usage tracking per business profile (Phase 11)
- [x] A/B test inline flow (bucket creation + generation)
- [x] Image preview cropping fix
- [x] Color picker display fix
- [x] CSV export for SocialPilot/Buffer (Phase 13)
- [x] Firebase Authentication + Google Sign-In (Phase 14A)
- [x] Allowlist + User/Tenant Bootstrap (Phase 14B)
- [x] Dynamic Tenant ID (Phase 14C)
- [x] Backend Token Verification (Phase 14D)
- [x] Beta email whitelist — server-side enforcement via `allowlist` Firestore collection

### Deferred
- [ ] Direct SocialPilot API integration (no public API available)
- [ ] Buffer API integration (OAuth2 flow - CSV export works for now)
- [ ] A/B selection storage for learning
- [ ] Playwright-based website color extraction
