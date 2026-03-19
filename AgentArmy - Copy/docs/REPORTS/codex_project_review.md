# Codex Project Review

## Architecture map (packages + responsibilities)
| Package/Area | Responsibility | Notes |
| --- | --- | --- |
| runtime/packages/shared | Zod domain schemas, types, validators | Central source of runtime data shapes (tenant, campaign, run, approval, retest, creative variant, run event). |
| runtime/packages/core | Business logic + orchestration | Validation wrappers, retest planning, creative A/B generation. |
| runtime/packages/firebase | Firebase admin init + Firestore access + path helpers | Centralized admin instance, tenant-scoped path builders. |
| runtime/packages/providers | Provider interfaces + registry + stub adapters | Stub-only providers (google/openai) with deterministic outputs. |
| runtime/packages/connectors | External channel connectors | Placeholder only; no implementations yet. |
| runtime/infra/api (@agentarmy/cloudrun-api) | Express HTTP API for tenants/campaigns/runs/approvals/retests | Uses header-based tenant auth, Firestore persistence, run event listing. |
| docs + mdas | Operating rules and spec pack | CONTRACT/SECURITY currently empty; STATUS tracks milestones. |

## Data model & Firestore paths summary

### Core entities (from @agentarmy/shared)
- Tenant: `id`, `name`, optional `slug`, `status`, `createdAt`, `updatedAt`.
- Campaign: `tenantId`, `id`, `name`, `status`, optional `objective`, `nextRetestAt`, `creativeRetestState`, optional `creativeModelLock`, `createdAt`, `updatedAt`.
- Run: `tenantId`, `campaignId`, `id`, `status`, optional `startedAt`/`endedAt`, `createdAt`, `updatedAt`.
- RunEvent: `id`, `tenantId`, `campaignId`, `runId`, `type`, `at`, optional `data`.
- Approval: `tenantId`, `id`, `campaignId`, optional `runId`, `status`, `requestedBy`, optional `decidedBy`/`decidedAt`, optional `note`, `createdAt`, `updatedAt`.
- Retest: `tenantId`, `campaignId`, `id`, `status`, `createdAt`, `updatedAt`.
- CreativeVariant: `tenantId`, `campaignId`, `retestId`, `id`, `option`, `providerKey`, `model`, `platformKey`, `inputPrompt`, optional `postText`, `assets[]`, `createdAt`, `updatedAt`.
- CreativeAssetRef: `id`, `kind`, `uri`, optional `mimeType/width/height/durationSec/sizeBytes/sha256`.

### Firestore paths (from @agentarmy/firebase)
- Tenants: `tenants/{tenantId}`
- Campaigns: `tenants/{tenantId}/campaigns/{campaignId}`
- Runs: `tenants/{tenantId}/campaigns/{campaignId}/runs/{runId}`
- Run events: `tenants/{tenantId}/campaigns/{campaignId}/runs/{runId}/events/{eventId}`
- Approvals: `tenants/{tenantId}/approvals/{approvalId}`
- Retests: `tenants/{tenantId}/campaigns/{campaignId}/retests/{retestId}`
- Creative variants (per retest): `tenants/{tenantId}/campaigns/{campaignId}/retests/{retestId}/creatives/{variantId}`
- Creative assets (reserved): `.../creatives/{variantId}/assets/{assetId}`

## Milestones 7A–7C correctness check

### 7A (Creative variant schema + Firestore paths)
- Implemented CreativeVariant schema, asset references, and retest-scoped creative paths.
- Correctly enforces tenant/campaign/retest scoping in both schema and paths.
- Gap: assets are stored inline on the creative variant, but subcollection paths are defined and unused; decide one storage approach.

### 7B (Providers interfaces + stubs)
- Provider interface, registry, and stub providers are complete; stubs are deterministic and marked `stub: true`.
- Reserved provider keys align with Gemini/OpenAI requirements.
- Gap: no real providers, no timeouts/retries yet; acceptable for stub milestone but must be addressed before production.

### 7C (A/B orchestration + event logging)
- Orchestrates A/B text generation, writes variants to Firestore, emits run events when `runId` supplied.
- Uses registry stubs and safe failure modes; continues even if Firestore is unavailable.
- Gaps: fixed variant IDs overwrite prior variants for the same retest; `creative.assets.stored` event fires even if persistence fails; inputs are not validated against schema before writes.

## Risks & bugs (top 10)
1. **Header-only tenant auth** (`runtime/infra/api/src/middleware/tenantAuth.ts`) - Why: any caller can impersonate any tenant by setting `x-tenant-id`. Repro: send requests with arbitrary `x-tenant-id` to read/write another tenant. Fix: verify Firebase Auth ID token, map user to tenant membership, and reject mismatches server-side.
2. **Client-controlled IDs and timestamps** (`runtime/infra/api/src/server.ts`) - Why: clients can overwrite existing docs or backdate records. Repro: POST campaign/approval/retest with an existing ID to overwrite data. Fix: use server-generated IDs (`doc().id`) and timestamps, or `create()` with existence checks.
3. **Run creation trusts client timestamps** (`runtime/infra/api/src/server.ts`) - Why: `processRunCreate()` requires client-provided `createdAt/updatedAt`; inconsistent with `/runs/start` which uses server timestamps. Repro: POST run with forged times. Fix: generate timestamps server-side and accept only minimal client input.
4. **Unvalidated run event payloads** (`runtime/infra/api/src/server.ts`) - Why: `req.body.input` is stored without schema/size checks, risking Firestore limits and abuse. Repro: send large JSON to `/runs/start`. Fix: validate with Zod and enforce payload size limits.
5. **Event emitted on failed persistence** (`runtime/packages/core/src/creative/generateCreativeAB.ts`) - Why: `creative.assets.stored` fires even when batch commit fails. Repro: deny Firestore permissions and call `generateCreativeAB()` with `runId`. Fix: emit stored event only after successful write or include `stored:false` status.
6. **Creative variant ID collisions** (`runtime/packages/core/src/creative/generateCreativeAB.ts`) - Why: `var_A`/`var_B` overwrites previous variants for the same `retestId`. Repro: call generate twice for same retest. Fix: use unique IDs (e.g., include `runId` or UUID) and keep `option` as a field.
7. **Spec mismatch for creative model lock** (`runtime/packages/shared/src/domain/campaign.ts`) - Why: schema uses `creativeModelLock` with `provider/model/choice/chosenAt`, but CLAUDE requirements call for `creative_model_policy.provider_key`, `model`, `policy_version`. Repro: attempt to store required spec fields; schema rejects or drops. Fix: align schema to the locked spec and include `policy_version`.
8. **Firestore accessibility probe is shallow** (`runtime/packages/firebase/src/index.ts`) - Why: `testFirestoreAccess()` only instantiates Firestore; it does not confirm read/write permissions. Repro: use credentials without Firestore access; `/firebase-status` may still report accessible. Fix: perform a lightweight read (or list collections) with timeout and capture permission errors.
9. **Approval state can be forged** (`runtime/infra/api/src/server.ts`) - Why: clients can POST approvals directly in `approved` state with arbitrary `decidedBy`. Repro: send approval with `status:"approved"` and set `decidedBy`. Fix: split create vs. decision endpoints and enforce server-side transitions.
10. **Connectors package is empty** (`runtime/packages/connectors/src/index.ts`) - Why: no connector stubs or Tool Router integration, which blocks approval-gated publishing paths. Repro: attempt to call any connector; nothing exported. Fix: add stub connectors with Tool Router enforcement before 7D.

## Security/compliance notes
- Current tenant auth is header-only; no Firebase Auth or authorization boundary enforcement.
- No Tool Router implementation in runtime; irreversible actions are not yet gated in code.
- Firestore path helpers enforce tenant scoping, but there are no server-side role checks or Firestore rules visible in repo.
- Secrets are referenced only via env checks in provider stubs; no Secret Manager integration or config policy documented.
- Audit/event logging exists for runs and creative A/B, but approvals and retests lack audit trails.

## Build/quality gates
- Present: `npm run --workspaces typecheck` at `runtime/package.json`.
- Placeholder: `lint`, `test`, and `format` scripts echo TODO across all workspaces.
- Missing: automated CI checks, unit tests for schemas/orchestrations, and mdas prompt compilation gate.
- Build remains ESM/NodeNext with `.js` internal imports and workspace deps pinned to `0.0.0`.

## Recommendations prioritized

### Must do before 7D
- Implement real auth (Firebase ID token verification) and tenant membership checks across API endpoints.
- Align campaign creative lock schema to the locked spec (provider_key, model, policy_version) and update any dependent code.
- Enforce server-generated IDs/timestamps and add state-transition guards for approvals/retests/runs.
- Fix creative variant overwrite behavior and ensure event logging reflects persistence success.

### Should do soon
- Add validation + size limits for event payloads and request bodies across endpoints.
- Add Firestore access probes that verify read/write permissions with clear error reporting.
- Introduce basic Tool Router stub and connector stubs that honor approval gates.

### Nice to have
- Fill in `docs/RUNTIME_CONTRACT.md` and `docs/SECURITY.md` with locked decisions and security posture.
- Add initial unit tests for schema validators, path helpers, and creative orchestration flows.
- Add CI scripts to enforce typecheck/lint/test and mdas prompt compilation.
