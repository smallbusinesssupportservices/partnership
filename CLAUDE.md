# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 🎯 Project Overview

**partnership** is a monorepo integrating two AI-powered systems:

1. **PageForge** (`PageForge/`) - Python FastAPI backend for AI-driven landing page generation using CrewAI
2. **AgentArmy** (`AgentArmy - Copy/`) - TypeScript full-stack platform for AI marketing content generation and multi-platform publishing

**Status**: Discovery & standardization phase. Integration decisions documented in [UNIFIED_STYLE_DECISIONS.md](./UNIFIED_STYLE_DECISIONS.md).

---

## 📚 Key Documentation

**Read these first:**
- [README.md](./README.md) - Git workflow, team coordination, branching strategy
- [WORKING.md](./WORKING.md) - Current work assignments (Josh, William)
- [UNIFIED_STYLE_DECISIONS.md](./UNIFIED_STYLE_DECISIONS.md) - 10 critical decisions needed for integration
- [STYLE_GUIDE.md](./STYLE_GUIDE.md) - Coding standards (if finalized)

**Per-project CLAUDE.md files:**
- [PageForge/CLAUDE.md](./PageForge/CLAUDE.md) - FastAPI development, testing, deployment
- [AgentArmy - Copy/CLAUDE.md](./AgentArmy - Copy/CLAUDE.md) - React dashboard, multi-tenant system, API client

---

## 🔴 Current Integration Status

### What's Decided
- ✅ 2-person team (Josh, William)
- ✅ Branch naming convention (`feat/`, `fix/`, `chore/`)
- ✅ Team sync via [WORKING.md](./WORKING.md)

### What's Pending (Must Decide Before Integration)
See [UNIFIED_STYLE_DECISIONS.md](./UNIFIED_STYLE_DECISIONS.md) for checklist:

| Priority | Decision | Options |
|----------|----------|---------|
| 🔴 CRITICAL | Backend architecture | Keep FastAPI + Express or consolidate? |
| 🔴 CRITICAL | Frontend approach | Use AgentArmy React + update for both services? |
| 🟡 IMPORTANT | JS indentation | 2 spaces (AgentArmy) or 4 spaces (consistency)? |
| 🟡 IMPORTANT | Testing strategy | Add tests to AgentArmy? Target 80%+ coverage? |
| 🟡 IMPORTANT | API response format | Hybrid (FastAPI + Express different)? |
| 🟢 MINOR | Project structure | Consolidate into `frontend/`, `services/`? |
| 🟢 MINOR | Config management | Centralized `.env` or per-service? |
| 🟢 MINOR | Containerization | Docker + docker-compose? |

---

## 🏗️ Architecture (Current State)

### PageForge (Python FastAPI)
```
API Request → Router (validation) → Service (DB) → Pipeline (CrewAI)
     ↓
Background job execution with job status polling
     ↓
PostgreSQL storage + Jinja2 HTML rendering
```

**Key concepts:**
- **DRY_RUN mode**: Set `DRY_RUN=true` to mock external APIs (no costs)
- **Async background jobs**: FastAPI BackgroundTasks (no Redis)
- **Tool base class**: All CrewAI tools inherit from `BaseTool` for consistency
- **YAML-based config**: Agents/tasks defined in YAML, paths must be absolute

**Common commands:**
```bash
cd PageForge
DRY_RUN=true pytest tests/test_api.py -v           # Run tests
uvicorn app.main:app --reload --port 8000          # Dev server
docker-compose up -d && docker-compose logs -f     # Docker
```

### AgentArmy (TypeScript Full Stack)
```
React Dashboard → Axios Client → Express API → Firestore
       ↓
Provider Registry (OpenAI/Google gated by env vars)
       ↓
Social connectors (Facebook, LinkedIn)
```

**Key concepts:**
- **Multi-tenant Firestore**: All data under `tenants/{tenantId}/`
- **TanStack Query**: Data fetching with automatic caching
- **Provider registry**: Environment-gated (fallback to stubs if missing API keys)
- **CRITICAL GAP**: Tenant auth reads header without Firebase verification
- **YAML specs only**: MDAS multi-agent system (A01-A20) is specs, not runtime

**Common commands:**
```bash
cd AgentArmy\ -\ Copy/runtime
npm run build --workspace=@agentarmy/shared        # Build shared types
npm run dev --workspace=@agentarmy/infra/api       # API server (port 3000)
npm run dev --workspace=web                        # React (Vite, port 5173)
```

---

## 🎯 Working with This Monorepo

### Before Starting Work
1. **Check [WORKING.md](./WORKING.md)** to see what Josh & William are working on
2. **Coordinate on [UNIFIED_STYLE_DECISIONS.md](./UNIFIED_STYLE_DECISIONS.md)** - clarify pending decisions
3. **Use branch naming**: `feat/`, `fix/`, `chore/`, `docs/`

### When Making Changes

**Python (PageForge):**
- Follow [PageForge/CLAUDE.md](./PageForge/CLAUDE.md) for FastAPI conventions
- Use `DRY_RUN=true` mode for testing (no external API costs)
- All tests live in `tests/` with fixtures in `conftest.py`

**TypeScript (AgentArmy):**
- Follow [AgentArmy - Copy/CLAUDE.md](./AgentArmy - Copy/CLAUDE.md) for React/Express conventions
- Build packages before running: `npm run build --workspace=@agentarmy/shared` etc.
- API in `runtime/infra/api/src/server.ts`; React in `runtime/web/src/`

**Both:**
- No hardcoded secrets (use `.env`)
- Immutable patterns (create new objects, don't mutate)
- Error handling at system boundaries (user input, external APIs)
- Comprehensive error messages (user-friendly in UI, detailed on server)

### Git Workflow

```bash
# Start new work
git checkout -b chore/your-task-name
git add .
git commit -m "chore: description of change"
git push -u origin chore/your-task-name

# Before merging to main
git pull origin main           # Get latest
git merge chore/your-task-name
git push origin main
git branch -d chore/your-task-name
git push origin --delete chore/your-task-name
```

**Instant rollback:** `git revert <commit>` or `git checkout main`

---

## 🔌 Integration Points (When Ready)

Once decisions are made, integration will involve:

1. **Service-to-service communication**
   - Express gateway calls FastAPI for AI features?
   - REST or GraphQL or message queue?

2. **Database coordination**
   - PageForge: PostgreSQL
   - AgentArmy: Firestore
   - Single source of truth or dual storage?

3. **Authentication**
   - PageForge: Bearer token (API key)
   - AgentArmy: Firebase Auth
   - Unify on Firebase or implement bridge?

4. **Project structure consolidation**
   - Move `PageForge/` and `AgentArmy - Copy/` into `frontend/`, `services/`?

See [UNIFIED_STYLE_DECISIONS.md](./UNIFIED_STYLE_DECISIONS.md#next-steps) for post-decision tasks.

---

## 📋 Development Checklist

When writing code in this monorepo:

### Python (PageForge)
- [ ] Follow 4-space indentation (already configured)
- [ ] Use double quotes for strings
- [ ] Run `pytest` with `DRY_RUN=true` to avoid API costs
- [ ] Add type hints (mypy enforced)
- [ ] Use black/flake8 for linting
- [ ] All CrewAI tools inherit from `BaseTool`

### TypeScript (AgentArmy)
- [ ] Follow 2-space indentation (configured in tsconfig)
- [ ] Use single quotes for imports
- [ ] camelCase variables, PascalCase components
- [ ] No `any` types without comment
- [ ] ESLint checked (TODO: add tests)
- [ ] Validate tenant identity on all auth endpoints

### Both
- [ ] No hardcoded secrets
- [ ] Comprehensive error handling
- [ ] Immutable data patterns
- [ ] Clear variable/function names
- [ ] Log external API calls for debugging

---

## 🚨 Known Issues & Gaps

### PageForge
- ✅ Stable (30+ tests, production-ready)
- Working integration with SBSS legacy system via PHP client

### AgentArmy
- 🔴 **CRITICAL**: Tenant auth doesn't verify Firebase tokens (reads header only)
- 🔴 No timeouts on external API calls
- 🟡 No tests (marked TODO in package.json)
- 🟡 MDAS multi-agent system is specs only, not runtime
- Planned: Social Pilot integration for multi-platform publishing

---

## 📞 When in Doubt

1. **Read the per-project CLAUDE.md files** - they're comprehensive
2. **Check [WORKING.md](./WORKING.md)** - coordinate with team
3. **Review [UNIFIED_STYLE_DECISIONS.md](./UNIFIED_STYLE_DECISIONS.md)** - understand pending decisions
4. **Look at existing code** - follow established patterns
5. **Communicate with Josh & William** - update WORKING.md with blockers

---

## 🎓 Architecture Reference

### Design Patterns in Use

**PageForge:**
- Request → Service → Pipeline (layered architecture)
- YAML-based configuration (agents, tasks, crews)
- Base classes for common behavior (BaseTool for CrewAI)
- DRY_RUN mode for cost-effective testing

**AgentArmy:**
- TanStack Query for server state (data fetching)
- React hooks for component state
- Firestore for multi-tenant isolation
- Provider registry pattern (environment-gated)

### Immutability Principle
Both projects follow immutable data patterns (user's global rules):
- Create new objects, never mutate existing ones
- Prevents hidden side effects
- Enables safe concurrency

### Error Handling Philosophy
- Validate at boundaries (user input, external APIs)
- Handle errors explicitly at every level
- User-friendly messages in UI, detailed logs on server
- Never silently swallow errors

---

**Last Updated**: 2026-03-19
**Integration Status**: Discovery phase
**Next Step**: Make decisions on [UNIFIED_STYLE_DECISIONS.md](./UNIFIED_STYLE_DECISIONS.md) checklist
