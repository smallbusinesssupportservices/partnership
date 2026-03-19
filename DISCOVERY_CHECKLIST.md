# Discovery Phase Checklist

Comprehensive list of topics Josh and William should evaluate before starting integration development.

---

## ✅ What We've Already Covered

- [x] API endpoints mapping (both projects)
- [x] Hosting/deployment options
- [x] Integration strategy (REST API bridge)
- [x] Local development setup (docker-compose)
- [x] Code style standards
- [x] Team coordination workflow
- [x] Git workflow & branching

---

## 🔴 CRITICAL: Must Decide Before Starting Code

### 1. Authentication & Authorization

**Current State:**
- PageForge: Bearer token (API key)
- AgentArmy: Firebase Auth + Tenant header
- No unified auth system

**Questions to Answer:**
- [ ] Will you unify on Firebase Auth or keep separate?
- [ ] How should Express validate FastAPI requests? (shared secret, API key, mTLS?)
- [ ] How should React authenticate with Express? (Firebase token or custom?)
- [ ] What happens if Firebase is down? (fallback?)
- [ ] How to handle API key rotation?
- [ ] Need role-based access control (RBAC) or just tenant isolation?
- [ ] Admin vs regular user permissions?

**Action Item:**
Create `AUTH_STRATEGY.md` documenting the unified auth approach

---

### 2. Data Model & Tenant Isolation

**Current State:**
- PageForge: Single-tenant (uses `external_id` field)
- AgentArmy: Multi-tenant (Firestore path: `tenants/{t}/...`)
- Different databases (PostgreSQL vs Firestore)

**Questions to Answer:**
- [ ] Is the unified app multi-tenant or single-tenant?
- [ ] How should PageForge pages relate to AgentArmy campaigns?
  - Is each page tied to one campaign?
  - Can multiple campaigns share a page?
  - Can one campaign generate multiple pages?
- [ ] What's the relationship model?
  ```
  Campaign 1:N Pages (one campaign, many pages)?
  Campaign 1:1 Page (one campaign, one landing page)?
  Campaign M:N Pages (many campaigns can share pages)?
  ```
- [ ] How to prevent tenant A from seeing tenant B's pages?
- [ ] Should you migrate data to single database or keep dual storage?

**Action Item:**
Create ER diagram showing unified data model (Campaign ↔ Page relationship)

---

### 3. Database Strategy

**Current State:**
- PageForge: PostgreSQL
- AgentArmy: Firestore (NoSQL)
- No shared database

**Questions to Answer:**
- [ ] Keep dual databases or migrate to one?
- [ ] If keeping both:
  - Which data goes where?
  - How to sync if data is duplicated?
  - How to handle consistency (eventual consistency vs strong)?
- [ ] If migrating:
  - Migrate Firestore to PostgreSQL? (complex)
  - Migrate PostgreSQL to Firestore? (breaks PageForge)
  - Migrate both to Cloud Firestore as source of truth?
- [ ] Do you need ACID transactions? (PostgreSQL advantage)
- [ ] Do you need flexible schema? (Firestore advantage)
- [ ] Backup strategy for each?

**Action Item:**
Create `DATABASE_STRATEGY.md` with decision (keep both? migrate? sync how?)

---

### 4. API Contract & Error Handling

**Current State:**
- PageForge: Returns `{ success, data, error, timestamp }`
- AgentArmy: Returns `{ ok, data?, error? }`
- Different response formats

**Questions to Answer:**
- [ ] Should you standardize API response format?
  ```json
  Option A (PageForge style):
  { "success": true, "data": {...}, "error": null, "timestamp": "..." }

  Option B (AgentArmy style):
  { "ok": true, "data": {...} }

  Option C (New standard):
  { "ok": true, "data": {...}, "error": null, "meta": {...} }
  ```
- [ ] How should Express handle FastAPI errors?
  - Convert error formats?
  - Pass through as-is?
  - Add logging/monitoring?
- [ ] What HTTP status codes to use?
  - 400 for client errors?
  - 401 for auth errors?
  - 500 for server errors?
- [ ] Should errors be user-friendly or technical?
- [ ] Rate limiting on Express → FastAPI calls?

**Action Item:**
Create unified API response specification

---

### 5. Monitoring & Logging

**Current State:**
- PageForge: JSON logging with emoji indicators
- AgentArmy: Browser console + Firestore logs
- No unified observability

**Questions to Answer:**
- [ ] Where should logs go?
  - Stdout (Docker logs)?
  - File system?
  - Cloud Logging (Google Cloud)?
  - Third-party (Datadog, Sentry)?
- [ ] What should you log?
  - API requests/responses?
  - Errors and exceptions?
  - Performance metrics?
  - User actions?
- [ ] How to trace requests across services?
  - Request ID in headers?
  - Correlation ID?
- [ ] Performance monitoring:
  - Response times?
  - Database query times?
  - API call latencies?
- [ ] Error tracking:
  - All errors logged?
  - Alerts for critical errors?
- [ ] Cost of logging solution?

**Action Item:**
Create `OBSERVABILITY_STRATEGY.md` (logging, monitoring, alerting)

---

### 6. File Storage & CDN Strategy

**Current State:**
- PageForge: Stores landing page HTML in PostgreSQL + renders dynamically
- AgentArmy: Stores images in Google Cloud Storage (GCS)
- No unified storage

**Questions to Answer:**
- [ ] Where should landing page templates be stored?
  - Database (current PageForge way)?
  - File system?
  - Cloud Storage?
  - CDN?
- [ ] How should generated images be served?
  - Current: GCS signed URLs (AgentArmy)
  - Proposed: Same for both services?
- [ ] Do you need a CDN for static assets?
  - React static files?
  - Generated images?
  - Landing page HTML?
- [ ] Who manages credentials for storage?
  - Express has GCS access?
  - FastAPI has S3 access?
- [ ] Cost of storage + bandwidth?

**Action Item:**
Create file storage architecture diagram

---

## 🟡 IMPORTANT: Should Decide Soon

### 7. Testing Strategy Across Services

**Current State:**
- PageForge: 30+ pytest tests with `DRY_RUN=true` mode
- AgentArmy: No tests (marked TODO)
- No integration tests between services

**Questions to Answer:**
- [ ] How to test Express → FastAPI calls?
  - Mock FastAPI in Express tests?
  - Spin up both services in test environment?
  - Integration test suite?
- [ ] What about testing Firestore access?
  - Firebase emulator for testing?
  - Real Firestore in test project?
- [ ] E2E tests:
  - React → Express → FastAPI → Firestore?
  - How to avoid API costs in testing?
- [ ] Test data management:
  - How to seed test database?
  - Reset between test runs?
- [ ] CI/CD testing:
  - What tests must pass before merge?
  - Coverage requirements (80%+)?

**Action Item:**
Create `TESTING_STRATEGY.md` with test pyramid (unit/integration/E2E)

---

### 8. Performance & Scalability

**Current State:**
- PageForge: Single instance (no scaling strategy)
- AgentArmy: Firestore auto-scales
- No load testing done

**Questions to Answer:**
- [ ] What are your traffic expectations?
  - 100 users/day?
  - 1000 users/day?
  - 10000+ users/day?
- [ ] What's the bottleneck?
  - Database queries?
  - API response times?
  - File uploads/downloads?
  - AI generation (naturally slow)?
- [ ] How should each service scale?
  - Express: Auto-scale containers?
  - FastAPI: Auto-scale containers?
  - Database: Vertical scale or read replicas?
- [ ] Performance targets:
  - Page generation: Should be ~2 minutes (current)
  - API response: Should be <200ms?
  - Page load time: Should be <3 seconds?
- [ ] Load testing:
  - Have you tested with realistic load?
  - Stress tested the AI generation?
- [ ] Caching strategy:
  - Cache generated pages?
  - Cache Firestore queries?
  - Cache Express responses?

**Action Item:**
Create `PERFORMANCE_STRATEGY.md` with load testing plan

---

### 9. Security Audit

**Current State:**
- PageForge: Seems secure (auth, validation)
- AgentArmy: Known gaps (tenant auth doesn't verify tokens, no timeouts)
- No security assessment done

**Critical Issues to Address:**
- [ ] **AgentArmy tenant auth bug**: Fix before production!
  - Current: Reads `x-tenant-id` header without verification
  - Fix: Validate Firebase Auth token
- [ ] API key management:
  - How to store API keys securely?
  - Rotation strategy?
  - Revocation if leaked?
- [ ] Secrets in code:
  - No hardcoded secrets?
  - Using environment variables?
  - Secrets manager (GCP Secret Manager, etc.)?
- [ ] Input validation:
  - Validating all user inputs?
  - Preventing SQL injection, XSS?
  - Rate limiting to prevent abuse?
- [ ] Data privacy:
  - GDPR compliance if EU users?
  - Data retention policy?
  - User data deletion?
- [ ] Network security:
  - HTTPS everywhere?
  - CORS configured correctly?
  - Inter-service communication encrypted?
- [ ] OAuth/SSO:
  - Google sign-in?
  - Azure AD?
  - Other providers?

**Action Item:**
Create security audit checklist and fix critical issues before going live

---

### 10. Backup & Disaster Recovery

**Current State:**
- PageForge: No backup strategy documented
- AgentArmy: Firestore auto-backed-up by Google
- No DR plan

**Questions to Answer:**
- [ ] Backup frequency:
  - Daily? Hourly? Real-time?
- [ ] Backup location:
  - Same region as primary (bad if region fails)?
  - Different region?
  - Off-site?
- [ ] Recovery time objective (RTO):
  - How long to recover if data lost?
  - 1 hour? 1 day?
- [ ] Recovery point objective (RPO):
  - How much data loss acceptable?
  - Last 1 minute? 1 hour?
- [ ] Disaster scenarios:
  - Data center outage?
  - Database corruption?
  - Ransomware attack?
  - Accidental data deletion?
- [ ] Testing:
  - Have you tested recovery process?
  - How often to test?

**Action Item:**
Create `BACKUP_DISASTER_RECOVERY.md` plan

---

## 🟢 NICE TO HAVE: Plan But Not Critical

### 11. Documentation

**Current State:**
- PageForge: Excellent documentation (16+ guides)
- AgentArmy: Some documentation (CLAUDE.md, STATUS.md)
- Partnership docs: Created in this discovery phase

**Should Plan:**
- [ ] API documentation (OpenAPI/Swagger?)
- [ ] Architecture documentation (diagrams?)
- [ ] Runbooks for common tasks
- [ ] Troubleshooting guides
- [ ] Migration guides (if changing DB later)
- [ ] User documentation (for clients)

---

### 12. CI/CD Pipeline

**Current State:**
- No CI/CD set up yet
- GitHub repo exists

**Questions to Answer:**
- [ ] Where should you run tests?
  - GitHub Actions (free)?
  - CircleCI?
  - GitLab CI?
- [ ] What should trigger builds?
  - Every commit?
  - Only on PR?
  - Manual deployment?
- [ ] Deployment strategy:
  - Automatic on merge to main?
  - Manual approval required?
  - Blue-green deployment?
- [ ] Rollback strategy:
  - How to roll back bad deployment?
  - Manual or automatic?

**Action Item:**
Create GitHub Actions workflow for CI/CD

---

### 13. Analytics & Metrics

**Current State:**
- No analytics set up
- No metrics collection

**Questions to Answer:**
- [ ] What metrics matter?
  - Page generation success rate?
  - A/B test performance?
  - User engagement?
  - Revenue impact?
- [ ] Where to collect data?
  - Google Analytics?
  - Mixpanel?
  - Custom dashboard?
- [ ] Privacy:
  - Can you track without GDPR issues?
  - Anonymization needed?

---

### 14. Compliance & Legal

**Questions to Answer:**
- [ ] Terms of Service:
  - Do you have one?
  - Covers both projects?
- [ ] Privacy Policy:
  - GDPR compliant?
  - CCPA compliant?
- [ ] Data retention:
  - How long keep user data?
- [ ] Third-party APIs:
  - OpenAI terms compliance?
  - Google Cloud terms?
  - Facebook/LinkedIn API terms?

---

### 15. Communication & Notifications

**Current State:**
- Email integration: None documented
- SMS: None documented
- Webhooks: PageForge supports callbacks

**Questions to Answer:**
- [ ] How to notify users?
  - Landing page generation complete?
  - Content approved for publishing?
  - Error notifications?
- [ ] Email:
  - Transactional emails?
  - Marketing emails?
  - Email provider (SendGrid, AWS SES)?
- [ ] Webhooks:
  - Callback URLs for events?
  - Retry logic if webhook fails?
  - Event signature verification?
- [ ] In-app notifications:
  - Toast messages?
  - Email notifications?
  - Browser push notifications?

---

## 📋 Quick Decision Matrix

| Topic | Priority | Complexity | Time | Decision Needed |
|-------|----------|-----------|------|-----------------|
| Authentication | 🔴 CRITICAL | High | 4h | Week 1 |
| Data Model | 🔴 CRITICAL | High | 3h | Week 1 |
| Database Strategy | 🔴 CRITICAL | Medium | 2h | Week 1 |
| API Contract | 🟡 IMPORTANT | Low | 1h | Week 1 |
| Monitoring | 🟡 IMPORTANT | Medium | 2h | Week 2 |
| Testing | 🟡 IMPORTANT | Medium | 2h | Week 2 |
| Performance | 🟡 IMPORTANT | High | 3h | Week 2 |
| Security | 🔴 CRITICAL | Medium | 4h | Week 1 |
| Backup/DR | 🟢 NICE | Low | 1h | Week 3 |
| Documentation | 🟢 NICE | Low | 1h | Week 3 |
| CI/CD | 🟢 NICE | Medium | 2h | Week 2 |
| Analytics | 🟢 NICE | Low | 1h | Week 4 |
| Compliance | 🟢 NICE | Medium | 2h | Week 4 |
| Notifications | 🟢 NICE | Medium | 2h | Week 3 |

---

## 🗺️ Discovery Phase Timeline

### Week 1 (This Week): CRITICAL Decisions
- [ ] Finalize authentication strategy
- [ ] Define unified data model
- [ ] Choose database strategy
- [ ] Security audit & fixes
- [ ] API contract specification

### Week 2: IMPORTANT Decisions
- [ ] Monitoring & logging setup
- [ ] Testing strategy & frameworks
- [ ] Performance targets
- [ ] CI/CD pipeline
- [ ] Rough timeline for dev

### Week 3-4: NICE TO HAVE
- [ ] Documentation templates
- [ ] Backup & DR procedures
- [ ] Notifications system
- [ ] Analytics setup
- [ ] Compliance checklist

---

## 📝 Discovery Deliverables (Create These)

By end of Week 1, create:

1. **AUTH_STRATEGY.md**
   - How unified authentication works
   - Tenant isolation approach
   - Firebase vs custom auth decision

2. **DATA_MODEL.md**
   - ER diagram (Campaign ↔ Page relationship)
   - Tenant scoping rules
   - Data ownership model

3. **DATABASE_STRATEGY.md**
   - Keep dual DB or migrate?
   - How to sync if dual?
   - Backup strategy

4. **API_SPECIFICATION.md**
   - Unified response format
   - Error handling approach
   - HTTP status codes

5. **SECURITY_FIXES.md**
   - AgentArmy auth bug fix
   - API key management
   - Secrets strategy

By end of Week 2, add:

6. **OBSERVABILITY_STRATEGY.md**
   - Logging, monitoring, alerting
   - Request tracing
   - Performance targets

7. **TESTING_PLAN.md**
   - Unit test approach
   - Integration test approach
   - E2E test approach
   - Coverage targets

8. **PERFORMANCE_PLAN.md**
   - Load testing scenarios
   - Caching strategy
   - Scaling approach

9. **CI_CD_PIPELINE.md**
   - GitHub Actions workflow
   - Deployment strategy
   - Rollback procedures

---

## ✅ Final Checklist: Ready to Code?

Before starting Phase 1 (bridge endpoints), verify:

- [ ] Week 1 deliverables complete
- [ ] All 🔴 CRITICAL decisions made
- [ ] Team aligned on approach
- [ ] Security fixes queued for implementation
- [ ] Database strategy documented
- [ ] Auth strategy documented
- [ ] API contract documented
- [ ] Testing plan ready
- [ ] Monitoring plan ready
- [ ] WORKING.md shows who's doing what
- [ ] Docker compose verified working locally
- [ ] Team has access to repositories

---

**Last Updated**: 2026-03-19
**Status**: Discovery phase framework
**Next Action**: Josh & William review this checklist and start Week 1 decisions
