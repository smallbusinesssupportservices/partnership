# Integration Strategy: Minimal Changes Approach

This document outlines how to connect PageForge (Python/FastAPI) and AgentArmy (TypeScript/React) with **minimal code changes** and **maximum compatibility**.

---

## 🎯 Goal

Enable AgentArmy's React frontend to call BOTH services:
- Keep Express API gateway for user-facing endpoints
- Call FastAPI (PageForge) for AI-heavy operations
- No forced refactoring or architectural changes

**Timeline**: Quick integration without major rewrites

---

## 📡 Communication Pattern: Service-to-Service REST API

### Simplest Approach: HTTP Bridge (No Message Queue)

```
┌─────────────────────────────────────────────────────────────┐
│ React Dashboard (AgentArmy Frontend)                         │
└──────────────────┬──────────────────────────────────────────┘
                   │ API calls
                   ▼
┌─────────────────────────────────────────────────────────────┐
│ Express API Gateway (localhost:3000)                         │
│ - User auth, tenant validation                              │
│ - Serves existing AgentArmy endpoints                        │
│ - Routes AI work to FastAPI                                 │
└──────────────────┬──────────────────────────────────────────┘
                   │ service-to-service calls
                   ▼
┌─────────────────────────────────────────────────────────────┐
│ FastAPI (PageForge) (localhost:8000)                         │
│ - Landing page generation                                   │
│ - CrewAI orchestration                                      │
│ - Heavy AI lifting                                          │
└─────────────────────────────────────────────────────────────┘
```

**Why this works:**
- ✅ No breaking changes to existing APIs
- ✅ Express can call FastAPI like any external service
- ✅ Each project stays independent
- ✅ Can scale services separately
- ✅ Easy to debug (HTTP traffic visible)

---

## 🔧 Implementation: Step by Step

### Phase 1: Add FastAPI Client to Express (30 minutes)

**File: `AgentArmy - Copy/runtime/infra/api/src/fastapi-client.ts`**

```typescript
import axios from 'axios';

const fastApiClient = axios.create({
  baseURL: process.env.FASTAPI_URL || 'http://localhost:8000',
  timeout: 120000, // 2 minutes for long-running operations
  headers: {
    'Authorization': `Bearer ${process.env.PAGEFORGE_API_KEY}`,
  },
});

// Utility to call FastAPI endpoints
export async function callFastApi<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  data?: unknown,
): Promise<T> {
  try {
    const response = await fastApiClient({
      method,
      url: path,
      data,
    });
    return response.data;
  } catch (error) {
    console.error(`FastAPI call failed: ${method} ${path}`, error);
    throw error;
  }
}

// Example: Generate landing page (calls PageForge backend)
export async function generateLandingPage(brief: {
  external_id: string;
  business_name: string;
  trade: string;
  competitors: string[];
  callback_url?: string;
}) {
  return callFastApi('POST', '/api/v1/pages/generate', brief);
}

// Example: Check job status
export async function checkPageGenerationStatus(jobId: string) {
  return callFastApi('GET', `/api/v1/pages/status/${jobId}`);
}
```

**Update: `.env`**
```bash
# Existing
EXPRESS_PORT=3000

# New - add FastAPI connection
FASTAPI_URL=http://localhost:8000
PAGEFORGE_API_KEY=your-api-key-here
```

---

### Phase 2: Add Express Endpoints That Bridge to FastAPI (30 minutes)

**File: `AgentArmy - Copy/runtime/infra/api/src/server.ts`**

Add these routes alongside existing AgentArmy routes:

```typescript
// Bridge endpoint: Frontend → Express → FastAPI
app.post('/v1/tenants/:tenantId/pages/generate', async (req, res) => {
  try {
    const { tenantId } = req.params;
    const { businessName, trade, competitors } = req.body;

    // Validate tenant (existing middleware)
    const tenant = await validateTenant(tenantId, req);
    if (!tenant) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Generate unique external_id for PageForge
    const externalId = `${tenantId}_${Date.now()}`;

    // Call FastAPI with tenant context
    const result = await callFastApi('POST', '/api/v1/pages/generate', {
      external_id: externalId,
      business_name: businessName,
      trade,
      competitors,
      // Optional: callback URL for FastAPI to notify Express when done
      callback_url: `${process.env.EXPRESS_URL}/v1/tenants/${tenantId}/pages/callback`,
    });

    res.status(202).json({
      ok: true,
      data: {
        jobId: result.job_id,
        status: 'queued',
        externalId,
      },
    });
  } catch (error) {
    console.error('Page generation error:', error);
    res.status(500).json({ ok: false, error: 'Failed to start page generation' });
  }
});

// Bridge endpoint: Check job status
app.get('/v1/tenants/:tenantId/pages/status/:jobId', async (req, res) => {
  try {
    const { tenantId, jobId } = req.params;

    // Validate tenant
    const tenant = await validateTenant(tenantId, req);
    if (!tenant) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Call FastAPI
    const status = await callFastApi('GET', `/api/v1/pages/status/${jobId}`);

    res.json({ ok: true, data: status });
  } catch (error) {
    console.error('Status check error:', error);
    res.status(500).json({ ok: false, error: 'Failed to check status' });
  }
});

// Webhook endpoint: FastAPI calls this when job completes
app.post('/v1/tenants/:tenantId/pages/callback', async (req, res) => {
  try {
    const { tenantId } = req.params;
    const { job_id, status, external_id } = req.body;

    console.log(`Page generation complete: ${job_id} - ${status}`);

    // Store result in Firestore if needed
    // or trigger frontend notification

    res.json({ ok: true });
  } catch (error) {
    console.error('Callback error:', error);
    res.status(500).json({ ok: false, error: 'Callback failed' });
  }
});
```

---

### Phase 3: Add React Component to Use New Endpoints (30 minutes)

**File: `AgentArmy - Copy/runtime/web/src/hooks/usePageGeneration.ts`**

```typescript
import { useMutation } from '@tanstack/react-query';
import { apiClient } from '@/api/client';

interface GeneratePageRequest {
  businessName: string;
  trade: string;
  competitors: string[];
}

export function useGenerateePage(tenantId: string) {
  return useMutation({
    mutationFn: async (data: GeneratePageRequest) => {
      const response = await apiClient.post(
        `/v1/tenants/${tenantId}/pages/generate`,
        data,
      );
      return response.data;
    },
    onError: (error: Error) => {
      console.error('Page generation failed:', error.message);
    },
  });
}

export function useCheckPageStatus(tenantId: string, jobId: string) {
  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.get(
        `/v1/tenants/${tenantId}/pages/status/${jobId}`,
      );
      return response.data;
    },
  });
}
```

**Usage in Component:**

```typescript
const { mutate: generatePage, status } = useGeneratePage(tenantId);

const handleGeneratePage = async () => {
  generatePage({
    businessName: 'Acme Corp',
    trade: 'plumbing',
    competitors: ['CompanyA', 'CompanyB'],
  });
};
```

---

## 🔐 Security: Minimal Setup

### API Key Management

**Option 1: Simple (Development)**
```bash
# .env
PAGEFORGE_API_KEY=sk_test_123456789
FASTAPI_URL=http://localhost:8000
```

**Option 2: Production Ready**
```bash
# .env
# FastAPI runs behind internal network (not exposed to internet)
FASTAPI_URL=http://pageforge-service:8000
# API key stored in secret manager (GCP Secret Manager, AWS Secrets, etc.)
PAGEFORGE_API_KEY=${SECRET_MANAGER_KEY}
```

### Tenant Isolation

**Express adds tenant context to FastAPI calls:**

```typescript
// Before calling FastAPI, add tenant ID to payload
const payload = {
  external_id: `${tenantId}_${timestamp}`,
  ...userRequest,
  // This links FastAPI data back to AgentArmy tenant
};
```

**FastAPI stores results with tenant context:**
- `external_id` field includes tenant ID
- Express retrieves by `external_id` (scoped to tenant)
- No cross-tenant data leakage

---

## 🚀 Running Locally (Docker Compose)

**File: `docker-compose.yml`** (root level)

```yaml
version: '3.8'

services:
  # React Frontend
  web:
    build:
      context: ./AgentArmy\ -\ Copy/runtime/web
      dockerfile: Dockerfile
    ports:
      - "5173:5173"
    environment:
      VITE_API_URL: http://localhost:3000
    depends_on:
      - api

  # Express Gateway
  api:
    build:
      context: ./AgentArmy\ -\ Copy/runtime/infra/api
      dockerfile: Dockerfile
    ports:
      - "3000:3000"
    environment:
      EXPRESS_PORT: 3000
      FASTAPI_URL: http://pageforge:8000
      PAGEFORGE_API_KEY: sk_test_123456789
      # ... other Express env vars
    depends_on:
      - pageforge
      - postgres

  # FastAPI Backend (PageForge)
  pageforge:
    build:
      context: ./PageForge
      dockerfile: Dockerfile
    ports:
      - "8000:8000"
    environment:
      DATABASE_URL: postgresql://user:pass@postgres:5432/pageforge
      PAGEFORGE_API_KEY: sk_test_123456789
      DRY_RUN: "false"
      # ... other FastAPI env vars
    depends_on:
      - postgres

  # PostgreSQL (shared by PageForge)
  postgres:
    image: postgres:15
    environment:
      POSTGRES_DB: pageforge
      POSTGRES_USER: user
      POSTGRES_PASSWORD: pass
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

volumes:
  postgres_data:
```

**Run everything:**
```bash
docker-compose up -d
docker-compose logs -f
```

---

## 📋 Integration Checklist

- [ ] **Express**: Add `fastapi-client.ts` to call FastAPI
- [ ] **Express**: Add `.env` variables for FastAPI connection
- [ ] **Express**: Add bridge endpoints (`/v1/tenants/:id/pages/*`)
- [ ] **Express**: Add middleware to validate tenant on bridge endpoints
- [ ] **React**: Add hook `usePageGeneration.ts` for new endpoints
- [ ] **React**: Add component to trigger page generation (optional UI)
- [ ] **docker-compose.yml**: Create file with all 3 services + postgres
- [ ] **Test**: Run `docker-compose up` and test end-to-end
- [ ] **.env files**: Update with FastAPI connection details
- [ ] **Documentation**: Update WORKING.md with new workflow

---

## ⚡ Zero Breaking Changes Guarantee

**What stays the same:**
- ✅ All existing AgentArmy endpoints unchanged
- ✅ Express API signature same
- ✅ React components still work
- ✅ Firestore data model unchanged
- ✅ FastAPI endpoints unchanged (already working)

**What's new:**
- ✅ Bridge endpoints in Express (new routes, no changes to existing)
- ✅ React hook for page generation (new, optional)
- ✅ FastAPI client in Express (new utility, no changes to Express structure)

**Rollback**: Delete bridge endpoints and fastapi-client.ts. Everything else works.

---

## 🔄 Data Flow Example

**User generates landing page:**

```
1. React Component
   ↓ POST /v1/tenants/tenant123/pages/generate
   │ { businessName, trade, competitors }
   ↓
2. Express Gateway (tenantAuth middleware)
   ├─ Validates tenant token
   ├─ Generates externalId = "tenant123_1234567890"
   ↓ POST /api/v1/pages/generate
   │ { external_id, business_name, trade, competitors }
   ↓
3. FastAPI Backend
   ├─ Creates generation_jobs record
   ├─ Starts background task (CrewAI pipeline)
   ↓ Returns { job_id: "pf_abc123", status: "queued" }
   ↓
4. Express → React
   ← { jobId: "pf_abc123", status: "queued" }

5. [Later] Frontend polls for status
   ↓ GET /v1/tenants/tenant123/pages/status/pf_abc123
   ↓ (Express calls FastAPI)
   ↓ GET /api/v1/pages/status/pf_abc123
   ←  { status: "completed", html: "...", ... }
```

---

## 📚 Reference

- **Express HTTP calls**: Use axios (already imported)
- **Error handling**: Catch and map FastAPI errors to Express HTTP status codes
- **Timeouts**: Set 120s for long operations (landing page generation takes time)
- **Logging**: Log service-to-service calls for debugging

---

## 🚦 Next Steps

1. **Decide**: Is this the integration approach you want?
2. **Assign**: Who implements Phase 1? Phase 2? Phase 3?
3. **Test**: Run locally with docker-compose
4. **Deploy**: Push to production (separate Docker images)

---

**Last Updated**: 2026-03-19
**Status**: Ready for implementation
**Complexity**: Low (mostly HTTP calls between existing services)
