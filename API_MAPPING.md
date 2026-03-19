# API Mapping: Unified App Endpoints

Complete inventory of all API endpoints from both projects, organized by feature area, showing what exists, what's missing, and how they should integrate.

---

## 📊 Overview

| Project | Total Endpoints | Auth Method | Status |
|---------|-----------------|-------------|--------|
| **PageForge (FastAPI)** | 15 | Bearer token | Production-ready |
| **AgentArmy (Express)** | 35+ | Tenant header | In development |
| **Unified (needed)** | ~45-50 | TBD | Design phase |

---

## 🏗️ Feature Areas & Endpoints

### 1. HEALTH & MONITORING

#### Existing Endpoints

**PageForge:**
```
GET /health
  Response: { status, database, tables, version }
  Auth: None
  Purpose: Monitoring/load balancer health check

GET /
  Response: { service, version, docs, health, api_v1 }
  Auth: None
  Purpose: Service info and documentation
```

**AgentArmy:**
```
GET /health
  Response: { ok: true }
  Auth: None
  Purpose: Basic health check

GET /v1/firebase-status
  Response: { ok, working?, message?, error? }
  Auth: Tenant header
  Purpose: Firebase connectivity check
```

#### Unified Endpoint Needed
```
GET /health
  Response: {
    ok: boolean,
    services: {
      express: { ok, port },
      fastapi: { ok, port },
      firebase: { ok, message? },
      postgres: { ok, message? }
    },
    timestamp: ISO8601
  }
  Auth: None
  Purpose: Single health check for all services
```

---

### 2. LANDING PAGE GENERATION

#### Existing Endpoints (PageForge Only)

**PageForge:**
```
POST /api/v1/pages/generate
  Request: { external_id, business_name, trade, competitors[], callback_url? }
  Response: 202 { job_id, status: "queued", estimated_seconds }
  Auth: Bearer token
  Purpose: Start landing page generation job

GET /api/v1/pages/status/{job_id}
  Response: { job_id, status, stage, progress_pct, error_message?, slug? }
  Auth: Bearer token
  Purpose: Poll job progress

GET /api/v1/pages/{external_id}
  Response: { external_id, business_name, hero, services, seo, design, photo_urls, ... }
  Auth: Bearer token
  Purpose: Fetch generated page content

GET /pages/{slug}
  Response: HTML (Jinja2 rendered landing page)
  Auth: None
  Purpose: Public landing page rendering
```

#### New Bridge Endpoint Needed (Express)

```
POST /v1/tenants/:tenantId/pages/generate
  Request: { businessName, trade, competitors[] }
  Response: { ok, data: { jobId, status, externalId, estimatedSeconds } }
  Auth: Tenant header
  Purpose: Start page generation (Express → FastAPI)
  Calls: FastAPI POST /api/v1/pages/generate internally

GET /v1/tenants/:tenantId/pages/status/:jobId
  Response: { ok, data: { jobId, status, progress, error? } }
  Auth: Tenant header
  Purpose: Poll page generation status (Express → FastAPI)
  Calls: FastAPI GET /api/v1/pages/status/{job_id} internally

GET /v1/tenants/:tenantId/pages/:externalId
  Response: { ok, data: { ...page content } }
  Auth: Tenant header
  Purpose: Fetch page details (Express → FastAPI)
  Calls: FastAPI GET /api/v1/pages/{external_id} internally

GET /v1/tenants/:tenantId/pages/render/:pageId
  Response: HTML
  Auth: None (public)
  Purpose: Render landing page in iframe
  Calls: FastAPI GET /pages/{slug} internally
```

---

### 3. BUSINESS PROFILES

#### Existing Endpoints (AgentArmy Only)

**AgentArmy:**
```
POST /v1/tenants/:tenantId/business-profiles
  Request: { name, industry, description, brandVoice, targetAudiences, visualBrandGuidelines }
  Response: { ok, profile: BusinessProfile }
  Auth: Tenant header

GET /v1/tenants/:tenantId/business-profiles
  Response: { ok, profiles: BusinessProfile[] }
  Auth: Tenant header

GET /v1/tenants/:tenantId/business-profiles/:profileId
  Response: { ok, profile: BusinessProfile }
  Auth: Tenant header

PUT /v1/tenants/:tenantId/business-profiles/:profileId
  Request: { name?, industry?, description?, brandVoice?, ... }
  Response: { ok, profile: BusinessProfile }
  Auth: Tenant header

DELETE /v1/tenants/:tenantId/business-profiles/:profileId
  Response: { ok, deleted: true }
  Auth: Tenant header
```

#### New Endpoint Needed

```
POST /v1/tenants/:tenantId/business-profiles/import-from-website
  Request: { websiteUrl: string }
  Response: { ok, profile: BusinessProfile (auto-populated) }
  Auth: Tenant header
  Purpose: Auto-populate profile from website scraping
  Feature: Existing in AgentArmy (/v1/analyze-website), should be exposed to UI
```

---

### 4. CAMPAIGNS & BUCKET MANAGEMENT

#### Existing Endpoints (AgentArmy Only)

**AgentArmy:**
```
POST /v1/tenants/:tenantId/buckets
  Request: { name, objective, businessProfileId, status }
  Response: { ok, bucket: BucketData }
  Auth: Tenant header

GET /v1/tenants/:tenantId/buckets
  Response: { ok, buckets: BucketData[] }
  Auth: Tenant header

GET /v1/tenants/:tenantId/buckets/:bucketId
  Response: { ok, bucket: BucketData }
  Auth: Tenant header

PUT /v1/tenants/:tenantId/buckets/:bucketId
  Request: { name?, objective?, businessProfileId?, status? }
  Response: { ok, bucket: BucketData }
  Auth: Tenant header

DELETE /v1/tenants/:tenantId/buckets/:bucketId
  Response: { ok, deleted: true }
  Auth: Tenant header
```

#### New Endpoint Needed

```
POST /v1/tenants/:tenantId/campaigns/:campaignId/related-pages
  Request: { campaignId: string }
  Response: { ok, pages: { jobId, status, businessName, slug }[] }
  Auth: Tenant header
  Purpose: Show landing pages generated for this campaign
  Calls: FastAPI GET /api/v1/pages (filtered by external_id prefix)
```

---

### 5. A/B TESTING & CREATIVE GENERATION

#### Existing Endpoints (AgentArmy Only)

**AgentArmy:**
```
POST /v1/tenants/:tenantId/buckets/:bucketId/retests
  Request: { targetAudienceIndex, campaignObjective }
  Response: { ok, retest: RetestData }
  Auth: Tenant header

GET /v1/tenants/:tenantId/buckets/:bucketId/retests/:retestId
  Response: { ok, retest: RetestData }
  Auth: Tenant header

POST /v1/tenants/:tenantId/buckets/:bucketId/retests/:retestId/creatives/generate
  Request: { platformKey, inputPrompt, imagePrompt? }
  Response: { ok, variants: CreativeVariant[] }
  Auth: Tenant header

GET /v1/tenants/:tenantId/buckets/:bucketId/retests/:retestId/creatives
  Response: { ok, variants: CreativeVariant[] }
  Auth: Tenant header

POST /v1/tenants/:tenantId/buckets/:bucketId/retests/:retestId/creatives/expand
  Request: { winningOption, platforms[] }
  Response: { ok, variants: CreativeVariant[] }
  Auth: Tenant header

POST /v1/tenants/:tenantId/buckets/:bucketId/retests/:retestId/creatives/select
  Request: { option: "A"|"B" }
  Response: { ok, bucket: BucketData (with creativeModelLock) }
  Auth: Tenant header
```

#### Integration Endpoints

```
POST /v1/tenants/:tenantId/buckets/:bucketId/retests/:retestId/creatives/generate-with-landing-page
  Request: {
    platformKey,
    inputPrompt,
    imagePrompt?,
    generateLandingPageFor?: { businessName, trade, competitors[] }
  }
  Response: {
    ok,
    variants: CreativeVariant[],
    landingPageJob?: { jobId, status }
  }
  Auth: Tenant header
  Purpose: Generate both A/B creatives AND landing page in one workflow
  Calls: AgentArmy POST /creative/generate + FastAPI POST /api/v1/pages/generate
```

---

### 6. CONTENT GENERATION & PUBLISHING

#### Existing Endpoints (AgentArmy Only)

**AgentArmy:**
```
POST /v1/tenants/:tenantId/buckets/:bucketId/content/generate
  Request: { inputPrompt, imagePrompt?, targetAudienceIndex?, platforms? }
  Response: { ok, groupId, items: ContentItem[], lockedProvider }
  Auth: Tenant header

GET /v1/tenants/:tenantId/buckets/:bucketId/content/list
  Response: { ok, items: ContentItem[] }
  Auth: Tenant header

PATCH /v1/tenants/:tenantId/buckets/:bucketId/content/:itemId/status
  Request: { status: "generated|approved|rejected|exported" }
  Response: { ok, itemId, status, updatedAt }
  Auth: Tenant header

PATCH /v1/tenants/:tenantId/buckets/:bucketId/content/:itemId
  Request: { scheduledFor?: ISO8601, status?: string }
  Response: { ok, itemId, scheduledFor, updatedAt }
  Auth: Tenant header

GET /v1/tenants/:tenantId/content/summary
  Response: { ok, generated, approved, rejected, exported, total }
  Auth: Tenant header

POST /v1/publish/postdraft
  Request: { contentItemId, platform, socialMediaHandle? }
  Response: { ok, postId, platform, url?, status }
  Auth: Tenant header
```

#### New Endpoint Needed

```
GET /v1/tenants/:tenantId/content/:itemId/with-landing-page
  Response: {
    ok,
    item: ContentItem,
    relatedLandingPage?: {
      jobId, status, slug,
      preview: { hero, services, cta }
    }
  }
  Auth: Tenant header
  Purpose: Show content + related landing page context
```

---

### 7. ASSET MANAGEMENT

#### Existing Endpoints (AgentArmy Only)

**AgentArmy:**
```
POST /v1/creative/image-asset
  Request: { imagePrompt, businessProfileId }
  Response: { ok, asset: { id, kind: "image", uri, mimeType, width, height } }
  Auth: Tenant header

POST /v1/creative/video-asset
  Request: { videoPrompt, businessProfileId }
  Response: { ok, asset: { id, kind: "video", uri, mimeType } }
  Auth: Tenant header

GET /v1/assets/signed-url
  Query: uri (gs:// format)
  Response: { ok, url, expiresAt }
  Auth: Tenant header
```

#### No changes needed
All asset endpoints work as-is.

---

### 8. APPROVAL & GOVERNANCE

#### Existing Endpoints (AgentArmy Only)

**AgentArmy:**
```
POST /v1/tenants/:tenantId/approvals
  Request: { contentItemId, approvalType, notes? }
  Response: { ok, approval: ApprovalData }
  Auth: Tenant header

GET /v1/tenants/:tenantId/approvals/:approvalId
  Response: { ok, approval: ApprovalData }
  Auth: Tenant header
```

#### No changes needed
Approvals work for content items (which can reference landing pages).

---

### 9. PAGE MANAGEMENT & ADMIN

#### Existing Endpoints (PageForge Only - Admin)

**PageForge:**
```
GET /admin
  Query: key=<API_KEY>, status?
  Response: HTML admin dashboard
  Auth: Query parameter

GET /api/v1/pages
  Query: status?, limit?
  Response: [ PageDataResponse ]
  Auth: Bearer token

GET /api/v1/pages/summary
  Response: { total_pages, draft_count, ready_count, sent_count }
  Auth: Bearer token

PATCH /api/v1/pages/{external_id}
  Request: { status?, admin_notes? }
  Response: PageDataResponse
  Auth: Bearer token

DELETE /api/v1/pages/{external_id}
  Response: 204 No Content
  Auth: Bearer token

GET /admin/deleted/pages
  Query: limit?, offset?
  Response: { deleted_pages: [], total, limit, offset }
  Auth: Bearer token
```

#### New Bridge Endpoints (Express Admin)

```
GET /v1/admin/pages
  Query: status?, limit?, offset?
  Response: { ok, data: { pages: [], total, limit, offset } }
  Auth: Admin tenant
  Purpose: List all pages for tenant (Express → FastAPI)

GET /v1/admin/pages/summary
  Response: { ok, data: { total, draft, ready, sent, failed } }
  Auth: Admin tenant
  Purpose: Page statistics (Express → FastAPI)

PATCH /v1/admin/pages/:externalId
  Request: { status?, notes? }
  Response: { ok, page: PageData }
  Auth: Admin tenant
  Purpose: Update page status (Express → FastAPI)

DELETE /v1/admin/pages/:externalId
  Response: { ok, deleted: true }
  Auth: Admin tenant
  Purpose: Delete page (Express → FastAPI)
```

---

## 🔗 Integration Points

### Express → FastAPI Bridge Calls

| Express Endpoint | FastAPI Call | Purpose |
|------------------|-------------|---------|
| `POST /v1/tenants/:t/pages/generate` | `POST /api/v1/pages/generate` | Start generation |
| `GET /v1/tenants/:t/pages/status/:id` | `GET /api/v1/pages/status/{id}` | Poll status |
| `GET /v1/tenants/:t/pages/:id` | `GET /api/v1/pages/{id}` | Fetch page |
| `GET /v1/tenants/:t/pages/render/:id` | `GET /pages/{slug}` | Render HTML |
| `GET /v1/admin/pages` | `GET /api/v1/pages` | List pages |
| `PATCH /v1/admin/pages/:id` | `PATCH /api/v1/pages/{id}` | Update page |
| `DELETE /v1/admin/pages/:id` | `DELETE /api/v1/pages/{id}` | Delete page |

---

## ✅ Implementation Checklist

### Phase 1: Bridge Endpoints (Week 1)
- [ ] Add FastAPI client to Express (`fastapi-client.ts`)
- [ ] Create bridge endpoints for page generation
- [ ] Create bridge endpoints for page listing/management
- [ ] Add tenant validation to all bridge endpoints
- [ ] Test locally with docker-compose

### Phase 2: React UI Integration (Week 2)
- [ ] Add hooks for page generation (`usePageGeneration.ts`)
- [ ] Add page status polling component
- [ ] Add page gallery/list component
- [ ] Display landing pages in campaign context
- [ ] Add landing page preview modal

### Phase 3: Advanced Features (Week 3+)
- [ ] Combine A/B creative generation with landing page generation
- [ ] Show landing page previews alongside content variants
- [ ] Export campaign with landing page + content
- [ ] Analytics dashboard combining metrics from both systems

### Phase 4: Admin Tools (Week 4+)
- [ ] Admin endpoint to manage all pages
- [ ] Admin endpoint for page statistics
- [ ] Admin endpoint to update page status/notes
- [ ] Admin dashboard UI for PageForge management

---

## 🎯 Quick Implementation Priority

### Must Have (MVP)
1. ✅ Page generation bridge endpoint
2. ✅ Page status polling bridge endpoint
3. ✅ Page details bridge endpoint
4. ✅ React hooks for above
5. ✅ Display generated pages in campaigns

### Should Have (v1.1)
6. Page listing/filtering
7. Page preview in modal
8. Update page status/notes
9. Delete page
10. Analytics dashboard

### Nice to Have (v2.0+)
11. Combined A/B generation (creative + landing page)
12. Export campaign with all artifacts
13. A/B test metrics dashboard
14. Admin tools for page management

---

## 📝 Example: Complete User Flow

**User generates campaign with landing page:**

```
1. React: User creates campaign in AgentArmy dashboard
   POST /v1/tenants/t1/buckets
   ← { bucket }

2. React: User triggers landing page generation
   POST /v1/tenants/t1/pages/generate
   → Express validates tenant
   → Express calls FastAPI
      POST /api/v1/pages/generate
      ← { job_id }

3. Express → React: Returns job tracking info
   ← { jobId, status: "queued", estimatedSeconds: 120 }

4. React: Polls for status every 10 seconds
   GET /v1/tenants/t1/pages/status/{jobId}
   → Express calls FastAPI
      GET /api/v1/pages/status/{jobId}
   ← { status, progress, slug }

5. Once complete (status: "completed"):
   React: Fetches page details
   GET /v1/tenants/t1/pages/{externalId}
   → Express calls FastAPI
      GET /api/v1/pages/{externalId}
   ← { hero, services, cta, design, seo, images }

6. React: Displays landing page preview
   - Shows in modal/iframe
   - Links from campaign
   - Can edit/delete

7. User generates A/B content variants (AgentArmy feature)
   POST /v1/tenants/t1/buckets/{cId}/retests/{rId}/creatives/generate
   ← { variants: [{option: "A", postText, images}] }

8. Unified view: Campaign page shows
   - Landing page preview + stats
   - A/B content variants
   - Publishing options
```

---

**Last Updated**: 2026-03-19
**Status**: API mapping complete, ready for implementation
**Next Step**: Start Phase 1 bridge endpoints
