# Milestone 7A: Creative Variant Domain + Firestore Paths

**Date:** 2026-01-17
**Milestone:** 7A

## Prompt Given

You are implementing Milestone 7A

Repo constraints:
- npm workspaces live under /runtime
- strict TS, ESM, NodeNext
- internal deps pinned to "0.0.0"
- do not modify /mdas

Hard gate: `cd runtime && npm run --workspaces typecheck` must pass.

Goal (7A): Add tenant/campaign/retest-scoped creative storage contracts that support:
- A/B variants (Option A vs Option B)
- providerKey/model metadata (e.g. google/openai, but extensible)
- platformKey (facebook/linkedin now, but extensible)
- text + image + video support via metadata + URI (NO bytes in Firestore)

Implement:

1) @agentarmy/shared - new domain schema file
   Create: runtime/packages/shared/src/domain/creativeVariant.ts

   Required exports:
   - CreativeOptionSchema: z.enum(["A","B"])
   - ProviderKeySchema: z.string().min(1)
   - PlatformKeySchema: z.string().min(1)
   - MediaKindSchema: z.enum(["image","video"])
   - CreativeAssetRefSchema: metadata + uri only
   - CreativeVariantSchema: entity stored under campaign + retest
   - validateCreativeVariant(input): returns { ok: true; data } | { ok: false; error }

2) @agentarmy/shared barrel exports
   Update: runtime/packages/shared/src/index.ts
   - export * from "./domain/creativeVariant.js";

3) @agentarmy/firebase - path helpers for storing variants under a retest
   Update: runtime/packages/firebase/src/paths.ts
   Add functions:
   - retestCreativesColPath(tenantId, campaignId, retestId)
   - creativeVariantDocPath(tenantId, campaignId, retestId, variantId)
   - creativeVariantAssetsColPath(tenantId, campaignId, retestId, variantId)
   - creativeVariantAssetDocPath(tenantId, campaignId, retestId, variantId, assetId)

4) Docs: update STATUS.md with 7A section

5) Claude audit trail: create this file

## Completion Summary

### Files Created
1. `runtime/packages/shared/src/domain/creativeVariant.ts` - New domain schema file with:
   - `CreativeOptionSchema` - z.enum(["A", "B"])
   - `ProviderKeySchema` - z.string().min(1)
   - `PlatformKeySchema` - z.string().min(1)
   - `MediaKindSchema` - z.enum(["image", "video"])
   - `CreativeAssetRefSchema` - asset metadata + URI reference
   - `CreativeVariantSchema` - full entity with tenant/campaign/retest scope
   - `validateCreativeVariant()` - safeParse validator

2. `docs/PROMPTS/2026-01-17_07A_creative_domain.md` - This audit trail file

### Files Modified
1. `runtime/packages/shared/src/index.ts` - Added barrel export for creativeVariant
2. `runtime/packages/firebase/src/paths.ts` - Added 4 path helpers with composition:
   - `retestCreativesColPath`
   - `creativeVariantDocPath` (composes retestCreativesColPath)
   - `creativeVariantAssetsColPath` (composes creativeVariantDocPath)
   - `creativeVariantAssetDocPath` (composes creativeVariantAssetsColPath)
3. `docs/STATUS.md` - Added Milestone 7A section

### Design Decisions
- Path helpers use composition to avoid duplicate validateId checks
- Assets stored as embedded array on CreativeVariant doc (not subcollection) for 7A
- `/assets` subcollection paths reserved for future normalization if needed
- `EntityMetaSchema` merged, so `createdAt`/`updatedAt` are required fields

### Verification
```bash
cd runtime && npm run --workspaces typecheck
```
