# Unified Style Guide: Decisions Needed

This document compares the two projects (**PageForge** - Python backend, **AgentArmy** - TypeScript frontend) and identifies decisions needed for the final merged project.

---

## Current State Analysis

### Project Structure
- **PageForge**: Python FastAPI backend with CrewAI orchestration
- **AgentArmy**: TypeScript/React frontend with Express backend

### Key Differences Requiring Decisions

---

## 🔴 CRITICAL DECISIONS

### 1. Backend Architecture: FastAPI vs Express
**Current State:**
- PageForge uses **FastAPI** (Python) for API
- AgentArmy has **Express** (Node.js) backend

**Decision Needed:**
- [ ] Keep both backends and integrate them?
- [ ] Consolidate to single backend (FastAPI or Express)?
- [ ] Keep PageForge as AI orchestration service, Express as main API gateway?

**Recommendation**: Keep FastAPI for AI/CrewAI work (PageForge specialization), Express as API gateway. Use inter-service communication (HTTP calls or message queues).

---

### 2. Frontend: React (AgentArmy) Only or Keep Both?
**Current State:**
- AgentArmy has full React frontend
- PageForge has no frontend

**Decision Needed:**
- [ ] Use AgentArmy's React frontend as the unified UI?
- [ ] Build new unified frontend that works with both services?

**Recommendation**: Use AgentArmy's React frontend. Update it to call both services (Express gateway + FastAPI for AI features).

---

## 🟡 IMPORTANT DECISIONS

### 3. JavaScript/TypeScript Standards (Frontend)
**Current State:**
- AgentArmy uses **2-space indentation**, **single quotes**, **camelCase/PascalCase**
- Has ESLint but **NO tests** (marked as TODO)
- Uses TanStack Query + React hooks + Firebase

**Decision Needed:**

#### Indentation
- [ ] 2 spaces (AgentArmy standard)
- [ ] 4 spaces (consistency with PageForge Python)

**Recommendation**: **2 spaces** - Industry standard for JavaScript/TypeScript, already set up in AgentArmy

#### Quote Style
- [ ] Single quotes (AgentArmy current)
- [ ] Double quotes (consistency with Python/PageForge)

**Recommendation**: **Single quotes** - JavaScript convention, already configured in AgentArmy imports

#### Naming Conventions
- [ ] Keep AgentArmy style: `camelCase` variables, `PascalCase` components
- [ ] Enforce stricter naming?

**Recommendation**: **Keep AgentArmy style** - Already idiomatic JavaScript/React

---

### 4. Python Standards (Backend)
**Current State:**
- PageForge uses **4-space indentation**, **double quotes**
- Uses **black**, **flake8**, **mypy**
- Well-tested with pytest (30+ tests)

**Decision Needed:**
- [ ] Keep PageForge Python standards as-is
- [ ] Apply/enforce stricter type hints across all Python code?

**Recommendation**: **Keep PageForge standards** - Already well-established with linting tools

---

### 5. Testing Strategy
**Current State:**
- PageForge: 30+ pytest tests, uses `DRY_RUN=true` for mocking
- AgentArmy: NO tests (TODO in package.json)

**Decision Needed:**
- [ ] Implement tests for AgentArmy frontend (Vitest + React Testing Library)?
- [ ] Implement tests for Express backend?
- [ ] Target 80% coverage for both?

**Recommendation**: **YES - Implement tests**
- Frontend: Vitest + React Testing Library
- Backend (Express): Jest or Supertest
- Target: 80%+ coverage
- See [README.md](./README.md#testing-requirements)

---

### 6. API Response Format Standardization
**Current State:**
- PageForge: FastAPI with Pydantic models, returns JSON with optional `error` field
- AgentArmy: Uses envelope pattern: `{ ok: boolean; data?: T; error?: string }`

**Decision Needed:**

#### Standard API Response Format
Choose one:

**Option A: FastAPI/Pydantic style** (backward compatible with PageForge)
```json
{
  "success": true,
  "data": { ... },
  "error": null,
  "timestamp": "2026-03-19T10:30:00Z"
}
```

**Option B: AgentArmy envelope style** (simplest)
```json
{
  "ok": true,
  "data": { ... }
}
// or
{
  "ok": false,
  "error": "User not found"
}
```

**Decision**:
- [ ] Option A (Pydantic compatibility)
- [ ] Option B (AgentArmy simplicity)
- [ ] Hybrid (use Option A for FastAPI, keep Option B for Express)

**Recommendation**: **Hybrid approach**
- FastAPI endpoints keep current format (Pydantic models)
- Express endpoints use AgentArmy envelope pattern
- Frontend client handles both response types transparently

---

### 7. Error Handling & Logging Strategy
**Current State:**
- PageForge: Structured logging with emoji indicators (🚀 ✅ ❌ 🛑), logger-based at service level
- AgentArmy: Try/catch with state management, user-facing error messages

**Decision Needed:**
- [ ] Unify on structured logging?
- [ ] Use emoji indicators across both backends?
- [ ] Implement Winston/Pino for Node.js backend?

**Recommendation**: **Unified structured logging**
- PageForge: Keep emoji logger (working well)
- Express backend: Implement similar structured logging with Winston
- Both log to stdout/stderr for containerization
- Frontend: Keep error state management for UI feedback

---

## 🟢 MINOR DECISIONS

### 8. File Organization: Merged Project Structure
**Current State:**
- PageForge: `/app/`, `/pipeline/`, `/services/`, `/routers/`, `/tests/`
- AgentArmy: `/web/`, `/infra/api/`, `/packages/` (monorepo)

**Proposed Unified Structure:**
```
partnership/
├── frontend/              # React app (from AgentArmy/runtime/web)
│   ├── src/
│   ├── public/
│   └── package.json
├── services/
│   ├── api/              # Express API gateway
│   │   ├── src/
│   │   └── package.json
│   └── ai-orchestration/ # FastAPI (PageForge)
│       ├── app/
│       ├── pipeline/
│       ├── tests/
│       └── requirements.txt
├── shared/               # Shared types/schemas (if needed)
├── docs/
└── README.md
```

**Decision**:
- [ ] Accept proposed structure above?
- [ ] Keep both as separate directories (`PageForge/`, `AgentArmy/`)?
- [ ] Different organization?

**Recommendation**: **Proposed structure** - Clear separation of concerns, easier to coordinate

---

### 9. Environment Variables & Configuration
**Current State:**
- PageForge: Uses `.env` file, loaded via `settings.py`
- AgentArmy: Uses Firebase config, Vite env vars

**Decision Needed:**
- [ ] Centralize all config in root `.env`?
- [ ] Use `.env.example` to document required vars?
- [ ] Keep separate `.env` files per service?

**Recommendation**: **Centralized root `.env`** with service-specific prefixes
```bash
# API Gateway
VITE_API_URL=http://localhost:3000
EXPRESS_PORT=3000

# AI Service
FASTAPI_PORT=8000
FASTAPI_DEBUG=true
PAGEFORGE_LOG_LEVEL=INFO

# Firebase
FIREBASE_PROJECT_ID=...

# Database
DATABASE_URL=postgresql://...
PAGEFORGE_DB_NAME=pageforge
```

---

### 10. Dependency Management
**Current State:**
- PageForge: `requirements.txt` (Python)
- AgentArmy: npm workspaces with monorepo structure

**Decision Needed:**
- [ ] Keep npm workspaces for frontend/Express?
- [ ] Keep pip for Python?
- [ ] Use Docker to isolate dependencies?

**Recommendation**: **YES - Use Docker**
- Frontend service: Docker with Node.js
- API Gateway: Docker with Node.js
- AI Service: Docker with Python
- `docker-compose.yml` to run all services locally

---

## 📋 DECISION CHECKLIST

Print this and use it as a checklist for you and William:

### Architecture Decisions
- [ ] 1. Backend consolidation: FastAPI + Express (service architecture)?
- [ ] 2. Frontend: Use AgentArmy React + update to call both services?

### Code Standards
- [ ] 3. Frontend indentation: **2 spaces** (recommended)
- [ ] 3b. Frontend quotes: **Single quotes** (recommended)
- [ ] 4. Python standards: Keep PageForge as-is (recommended)

### Testing & Quality
- [ ] 5. Add tests to AgentArmy frontend (Vitest + RTL)?
- [ ] 5b. Add tests to Express backend (Jest)?
- [ ] 5c. Target 80%+ coverage?

### API Standards
- [ ] 6. API response format: **Hybrid approach** (recommended)
- [ ] 7. Unified error logging with Winston on Express?

### Project Structure
- [ ] 8. Accept proposed unified directory structure?
- [ ] 9. Centralized root `.env` file?
- [ ] 10. Use Docker for service isolation?

---

## Next Steps

1. **Review this document together** with William (WORKING.md update)
2. **Make decisions** on the 🔴 and 🟡 sections (critical & important)
3. **Document decisions** in a new `ARCHITECTURE_DECISIONS.md` file
4. **Update STYLE_GUIDE.md** with the final unified standards
5. **Create Docker setup** if Docker approach is chosen
6. **Begin integration** with decided standards

---

## Questions to Discuss

1. **How should the two services communicate?**
   - REST API calls? GraphQL? Message queue (RabbitMQ/Redis)?

2. **Database strategy:**
   - PageForge uses PostgreSQL
   - AgentArmy uses Firestore
   - Keep both? Migrate to single source of truth?

3. **Authentication & Authorization:**
   - PageForge: Any existing auth?
   - AgentArmy: Uses Firebase auth
   - Unify on Firebase or implement new system?

4. **Deployment:**
   - Docker + Kubernetes?
   - Vercel for frontend, separate servers for backends?
   - Monorepo deployment or separate CI/CD pipelines?

---

**Last Updated**: 2026-03-19
**Authors**: [Josh, William]
**Status**: Awaiting decisions
