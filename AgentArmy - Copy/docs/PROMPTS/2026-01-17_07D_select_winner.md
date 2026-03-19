# Milestone 7D — Selection endpoint + winner lock + 90-day schedule

You are working in the AgentArmy repo. Implement Milestone 7D with minimal scope.

## Hard gates (must pass)
- Before and after changes: `cd runtime && npm run --workspaces typecheck`
- npm workspaces only; no pnpm/yarn/bun
- TypeScript strict, ESM, NodeNext (use `.js` in internal imports)
- Internal workspace deps remain "0.0.0" (no `workspace:*`)
- Keep repo buildable at all times
- Do NOT add real provider API calls or GCS uploads in 7D

## Goal
Close the A/B loop:
1) User selects option A or B for a given retest
2) Campaign is updated to "lock in" the selected creative model/provider (winner)
3) Campaign scheduling + retest state are updated:
   - `nextRetestAt = now + 90 days`
   - `creativeRetestState.status = "idle"`
4) Emit RunEvent `creative.selected` (only if `runId` provided, consistent with 6D runEventDocPath)

## Important repo reality (current state)
- Creative variants are stored at retest-scoped paths from 7A:
  `tenants/{tenantId}/campaigns/{campaignId}/retests/{retestId}/creatives/{variantId}`
  where variantId is deterministic from 7C: `var_A` / `var_B`
- Run events are stored at 6D paths (require runId):
  `tenants/{tenantId}/campaigns/{campaignId}/runs/{runId}/events/{eventId}`

## API Endpoint (minimal)
Add a new endpoint in `runtime/infra/api/src/server.ts`:

POST `/v1/tenants/:tenantId/campaigns/:campaignId/retests/:retestId/creatives/select`

Request body (Zod validate):
```json
{
  "option": "A" | "B",
  "runId": "optional string"
}
```

Response:
- 200 with `{ ok: true, selectedOption: "A"|"B" }` plus minimal lock details if convenient.
- 4xx for validation problems / missing docs.

## Core logic (prefer to keep server thin)
Create a core function that the API calls:

`runtime/packages/core/src/creative/selectCreativeWinner.ts`

```typescript
export async function selectCreativeWinner(params: {
  tenantId: string;
  campaignId: string;
  retestId: string;
  option: "A" | "B";
  runId?: string;
}): Promise<{ selectedOption: "A" | "B" }>;
```

Export it from `runtime/packages/core/src/index.ts`.

## Function behavior
1. Initialize Firebase via @agentarmy/firebase `initFirebase()` (never-crash philosophy)
2. If Firebase is unavailable: throw a typed error suitable for API to return 503 (same pattern you already use elsewhere)
   (Unlike generation, selection must persist; it's okay to require Firestore here.)
3. Resolve selected variant doc id:
   - if option "A" => variantId = "var_A"
   - if option "B" => variantId = "var_B"
4. Read the selected CreativeVariant doc:
   - path using helper `creativeVariantDocPath(tenantId, campaignId, retestId, variantId)`
   - validate with `validateCreativeVariant()` and fail fast if invalid/missing
5. Update the campaign doc:
   - Locate the existing campaign doc path helper (from prior milestones) in @agentarmy/firebase/paths.ts
   - Update (no schema migrations; use existing fields/names)
   - Required updates:
     - set the campaign's "winner lock" fields based on the selected variant (providerKey + model at minimum)
     - set `nextRetestAt = now + 90 days`
     - set `creativeRetestState.status = "idle"`
   - Notes:
     - Use the existing campaign schema fields already present in @agentarmy/shared (from Milestone 6B/6C).
     - If there is an existing "creative model lock" shape/name (e.g. `creativeModelLock` or `creative_model_policy`), use what exists.
     - Store at least: `{ providerKey, model, platformKey?, selectedAt }` (keep it minimal but useful).
6. Emit RunEvent `creative.selected` ONLY when `runId` provided:
   - use `runEventDocPath(tenantId, campaignId, runId, eventId)`
   - eventId: `evt_${crypto.randomUUID()}`
   - payload minimal: `{ retestId, option, variantId, providerKey, model, platformKey }`

## Zod validation
In the API handler, validate body with zod (inline or shared schema).
Ensure option only allows "A" | "B".

## Files to create/modify
- NEW: `runtime/packages/core/src/creative/selectCreativeWinner.ts`
- MOD: `runtime/packages/core/src/index.ts` (export)
- MOD: `runtime/infra/api/src/server.ts` (add endpoint)
- MOD: `docs/STATUS.md` add:
  `## Milestone 7D: Selection + Winner Lock + 90-Day Retest ✅ COMPLETED`
  Include: what changed, files, verification.
- NEW: `docs/PROMPTS/2026-01-17_07D_select_winner.md` (audit trail)

## Non-goals
- No new provider work
- No posting connectors
- No schema migrations beyond adding a small request-body schema if needed
- No GCS uploads
- No UI

## Execution format
1) Start with a short Plan (ordered)
2) List files to create/modify
3) Provide complete contents for each new/modified file
4) Show verification command(s)

Finally run:
`cd runtime && npm run --workspaces typecheck`
