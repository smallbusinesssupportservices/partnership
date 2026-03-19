# Milestone 7C — A/B generation orchestration (WRITE variants + assets metadata, minimal UX)

You are working in the AgentArmy repo. Implement Milestone 7C with minimal scope.

## Hard gates (must pass)
- Before and after changes: `cd runtime && npm run --workspaces typecheck`
- npm workspaces only; no pnpm/yarn/bun
- TypeScript strict, ESM, NodeNext (use `.js` in internal imports)
- Internal workspace deps remain "0.0.0" (no `workspace:*`)
- Keep repo buildable at all times (no broken intermediate states)
- Do NOT add real provider API calls in 7C (use @agentarmy/providers stub providers only)

## Goal
Add minimal orchestration in `@agentarmy/core` that:
- builds a creative brief from input
- generates Variant A and Variant B (text always; optional placeholder media assets)
- persists CreativeVariant docs (A + B) under the existing retest-scoped paths (Milestone 7A)
- writes RunEvents for each stage

This is the first real "generate_ab side effect" milestone: we WRITE docs.

## Inputs / Outputs
### New core function
Create `generateCreativeAB()` in `runtime/packages/core/src/creative/generateCreativeAB.ts` (new folder/file is fine), and export from core.

Signature (keep simple):
```ts
export async function generateCreativeAB(params: {
  tenantId: string;
  campaignId: string;
  retestId: string;
  platformKey: string; // e.g. "linkedin"
  providerKeyA: string; // e.g. "google"
  providerKeyB: string; // e.g. "openai"
  modelA?: string;
  modelB?: string;
  inputPrompt: string; // user intent / seed
}): Promise<{
  variantA: unknown; // use CreativeVariant type once available via @agentarmy/shared
  variantB: unknown;
}>;
```

## Persistence requirements
Use Firebase admin via @agentarmy/firebase's initFirebase() (same never-crash philosophy).

If Firebase is not configured/available, DO NOT throw; instead:
- still return in-memory variants
- and write a RunEvent only if Firestore is available

Store CreativeVariant docs using the 7A helper:
- `creativeVariantDocPath(tenantId, campaignId, retestId, variantId)`

For 7C, create IDs deterministically:
- variantIdA = "var_A"
- variantIdB = "var_B"
(keep it simple; we can switch to ulids later)

## CreativeVariant shaping
Use the existing CreativeVariantSchema (from 7A) and ensure:
- id, tenantId, campaignId, retestId, option ("A"/"B"), providerKey, model, platformKey, inputPrompt, postText, assets, createdAt, updatedAt
- createdAt/updatedAt should be ISO strings (new Date().toISOString()).
- assets: for 7C, keep empty array by default.

OPTIONAL: If you want to prove asset wiring, add one placeholder asset ref per variant with uri using the provider stub output (e.g. stub://image/<hash>) and kind image/video. But do NOT introduce storage uploads.

## Provider usage
Use @agentarmy/providers:
- `defaultRegistry()` then `require(providerKeyX)`
- call `generateText({ prompt, model })`
- Use `GenerateTextResponse.text` as postText.

Always pass through the raw prompt for traceability:
- set inputPrompt from params, and also store model and providerKey.

Even if provider is "configured", still OK; stubs return stub: true and deterministic outputs in 7B.

## Run events
Write minimal RunEvents for these stages (names exact):
- `creative.briefed`
- `creative.variant.generated`
- `creative.assets.stored` (even if assets empty, still emit after persistence step)

Where to write run events:
- If you already have a run-events persistence helper from Milestone 6D, reuse it.
- Otherwise create the smallest helper in @agentarmy/firebase OR @agentarmy/core to append an event doc under a sensible path consistent with 6D (do not invent a new hierarchy if one already exists).

Payloads:
- include tenantId, campaignId, retestId
- include variantId and option for variant events
- include providerKey/model used
- include stub boolean from provider response

Keep payload small.

## Non-goals (explicit)
- No API endpoints in 7C
- No campaign model-lock updates
- No selection/winner logic
- No GCS uploads, no signed URLs
- No real Google/OpenAI calls
- No changes to 7A schemas except exports if needed

## Files to create/modify
- `runtime/packages/core/src/creative/generateCreativeAB.ts` (new)
- `runtime/packages/core/src/index.ts` (export the function)
- Possibly a tiny helper file if needed for RunEvents reuse (ONLY if 6D doesn't already expose what you need)

Update docs/STATUS.md with:
## Milestone 7C: A/B Creative Generation Orchestration ✅ COMPLETED
Include: what changed, files modified, verification.

Add audit prompt:
docs/PROMPTS/2026-01-17_07C_generate_creative_ab.md

## Execution format
1) Start with a short Plan (ordered)
2) List files to create/modify
3) Provide complete contents for each new/modified file
4) Show verification command(s)

Keep scope minimal and ensure typecheck passes.
