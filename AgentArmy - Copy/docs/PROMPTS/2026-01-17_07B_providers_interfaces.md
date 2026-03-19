# Milestone 7B — Providers package becomes real (interfaces + stubs + config)

You are working in the AgentArmy repo. Implement Milestone 7B with minimal scope and no provider API calls.

## Hard gates (must pass)
- Before and after changes: `cd runtime && npm run --workspaces typecheck`
- npm workspaces only; no pnpm/yarn/bun
- TypeScript strict, ESM, NodeNext
- Do not introduce `workspace:*` specs; internal deps remain "0.0.0"
- Do not restructure folders
- Keep changes small (single run), no refactors

## Goal
Make `@agentarmy/providers` non-empty with a clean adapter interface that supports infinite providers later.

## Deliverables
1) `ContentProvider` interface with capabilities and methods:
   - `generateText()`, `generateImage()`, `generateVideo()`
2) `ProviderRegistry` that:
   - registers providers
   - resolves providers by `providerKey`
   - can fall back to stub behavior when missing config
3) Two reserved provider keys:
   - `"google"`, `"openai"`
4) Stub mode philosophy:
   - If required env vars are missing, never crash.
   - Return deterministic stub outputs (clearly marked `stub: true`) instead of throwing.
5) Minimal config helper:
   - Detect whether provider is configured via env vars (do not call any external APIs).

## Constraints / Non-goals (explicit)
- NO real Google/OpenAI API calls in 7B
- NO GCS uploads
- NO Firestore writes
- Do not modify other packages unless required for typecheck/export wiring
- Prefer simple types + tiny error model; avoid overengineering

## Implementation details (what to build)
Create or update files under:
- `runtime/packages/providers/src/...`

### Types
Define:
- `ProviderKey` (string), but reserve constants for `"google"` and `"openai"`.
- `ProviderCapabilities` with booleans: `{ text: boolean; image: boolean; video: boolean }`
- Request/response types:
  - `GenerateTextRequest { prompt: string; model?: string; temperature?: number; maxOutputTokens?: number; metadata?: Record<string, unknown> }`
  - `GenerateTextResponse { providerKey: string; model: string; text: string; rawPrompt?: string; stub: boolean }`
  - `GenerateImageRequest { prompt: string; model?: string; size?: string; metadata?: Record<string, unknown> }`
  - `GenerateImageResponse { providerKey: string; model: string; asset: { kind: "image"; uri: string; mimeType?: string; width?: number; height?: number }; rawPrompt?: string; stub: boolean }`
  - `GenerateVideoRequest { prompt: string; model?: string; durationSec?: number; metadata?: Record<string, unknown> }`
  - `GenerateVideoResponse { providerKey: string; model: string; asset: { kind: "video"; uri: string; mimeType?: string; durationSec?: number }; rawPrompt?: string; stub: boolean }`

### ContentProvider
Interface:
- `providerKey: string`
- `capabilities: ProviderCapabilities`
- `isConfigured(): boolean`
- `generateText(req): Promise<GenerateTextResponse>`
- `generateImage(req): Promise<GenerateImageResponse>`
- `generateVideo(req): Promise<GenerateVideoResponse>`

### Stub providers
Implement two stub providers:
- `GoogleStubProvider` with `providerKey = "google"`
- `OpenAIStubProvider` with `providerKey = "openai"`

They should:
- Use simple env checks in `isConfigured()`:
  - Google: check ONE of these exists (pick a reasonable default): `GOOGLE_API_KEY` OR `GEMINI_API_KEY`
  - OpenAI: `OPENAI_API_KEY`
- If not configured, still return stub outputs (do not throw).
- Stub outputs should be deterministic for a given prompt (no randomness). A simple stable hash is fine (no dependencies).
- For image/video, return placeholder URIs like:
  - `stub://image/<hash>`
  - `stub://video/<hash>`

### ProviderRegistry
Implement:
- `register(provider: ContentProvider): void`
- `get(providerKey: string): ContentProvider | undefined`
- `require(providerKey: string): ContentProvider` (returns a stub provider if known key and missing, otherwise throw a typed error)
- `defaultRegistry()` that registers google + openai stubs by default

### Exports
Ensure `runtime/packages/providers/src/index.ts` exports:
- all public types
- providers
- registry

## Docs / audit trail
- Update `docs/STATUS.md` with a new section:
  `## Milestone 7B: Providers Interfaces + Registry (Stub Mode) ✅ COMPLETED`
  Include: what changed, files modified, how to verify (typecheck command).
- Add a prompt audit file:
  `docs/PROMPTS/2026-01-17_07B_providers_interfaces.md`
  Save the exact prompt (this prompt) for history.

## Execution format
1) Start with a short Plan (ordered)
2) List files to create/modify
3) Provide complete contents for each new/modified file
4) Show the verification command(s)

Do the smallest set of changes that satisfies 7B and keeps typecheck green.
