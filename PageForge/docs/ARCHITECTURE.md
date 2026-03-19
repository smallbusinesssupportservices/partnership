# PageForge Architecture

Complete technical architecture and organization guide.

## Overview

PageForge is a **standalone FastAPI microservice** that transforms business data into professional landing pages using a CrewAI-powered three-stage pipeline.

**Core Flow**:
```
SBSS (POST business brief)
  → PageForge API (/api/v1/pages/generate)
  → Background job pipeline
    → Stage 1: Competitor Extraction (parallel)
    → Stage 2: Industry Analysis
    → Stage 3: Landing Page Generation
  → Store in PostgreSQL
  → Webhook callback to SBSS (optional)
```

## Directory Structure

```
PageForge/
├── app/
│   ├── main.py              # FastAPI app factory, lifespan hooks
│   ├── config.py            # Pydantic Settings (PostgreSQL, API keys)
│   ├── database.py          # SQLAlchemy setup, session factory
│   ├── models.py            # ORM: GenerationJob, LandingPage, etc.
│   ├── auth.py              # API key verification
│   ├── templates/
│   │   └── landing_page.html # Jinja2 HTML renderer (public pages)
│   ├── services/
│   │   ├── job_manager.py    # generation_jobs table CRUD
│   │   └── page_manager.py   # landing_pages table CRUD
│   └── routers/
│       ├── generate.py       # POST /api/v1/pages/generate
│       ├── status.py         # GET /api/v1/pages/status/{job_id}
│       ├── pages.py          # CRUD /api/v1/pages/{external_id}
│       └── renderer.py       # GET /pages/{slug} (HTML)
│
├── pipeline/
│   ├── competitor_profile_collector_crew.py
│   ├── website_extraction_crew_module.py
│   ├── industry_analysis_crew_module.py
│   └── landing_page_crew.py
│
├── crewai_service/
│   ├── README.md
│   ├── agents/              # Agent YAML definitions
│   ├── tasks/               # Task YAML definitions
│   ├── crews/               # Crew composition YAMLs
│   └── crew_members/        # Crew member implementations
│
├── tools/                   # CrewAI tools (13 files)
│   ├── base_tool.py         # Abstract base with dry-run support
│   ├── crewai_tools.py      # HTTP fetch, DOM parsing
│   ├── dom_section_extractor.py
│   ├── sitemap_service_extractor.py
│   ├── css_parser.py
│   ├── css_downloader.py
│   ├── hero_visual_analyzer.py
│   ├── layout_density_analyzer.py
│   ├── trust_signal_extractor.py
│   ├── synthesize_patterns_tool.py
│   ├── generate_landing_page_tool.py
│   ├── select_best_variant_tool.py
│   └── pexels_photo_tool.py
│
├── config/                  # CrewAI YAML configurations
│   ├── website_extraction_agents.yaml
│   ├── website_extraction_proper_tasks.yaml
│   ├── industry_analysis_agents.yaml
│   └── industry_analysis_tasks.yaml
│
├── database/migrations/     # Sequential SQL migrations
│   ├── 001_create_generation_jobs.sql
│   ├── 002_create_landing_pages.sql
│   ├── 003_create_trade_templates.sql
│   ├── 004_create_competitor_profiles.sql
│   └── 005_create_api_keys.sql
│
├── tests/
│   ├── conftest.py          # pytest configuration, fixtures
│   ├── test_api.py          # 30+ test cases with DRY_RUN=true
│   └── __init__.py
│
├── .env.example             # Configuration template
├── .env.test                # Test database config
├── requirements.txt         # Python dependencies
├── Dockerfile               # Container image
├── README.md                # Quick start
└── ARCHITECTURE.md          # This file
```

## Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Framework** | FastAPI 0.95+ | Async Python web framework |
| **Database** | PostgreSQL 13+ | JSONB columns for flexible schema |
| **ORM** | SQLAlchemy 2.0 | Database abstraction |
| **AI Pipeline** | CrewAI | Multi-agent orchestration |
| **LLM** | OpenAI GPT-4o-mini | Structured content generation |
| **Templates** | Jinja2 | HTML rendering |
| **Auth** | Bearer tokens | API key authentication |
| **Async Jobs** | FastAPI BackgroundTasks | Job queueing (no Redis) |
| **Testing** | pytest + TestClient | Test suite with mocks |

## API Endpoints

### Authentication
All `/api/v1/*` endpoints require `Authorization: Bearer {PAGEFORGE_API_KEY}` header.

### Generation Pipeline
```
POST /api/v1/pages/generate
├─ Input: BusinessBrief (external_id, business_name, trade, competitors)
├─ Response: 202 Accepted with job_id
└─ Background: runs 3-stage pipeline
```

### Job Status Polling
```
GET /api/v1/pages/status/{job_id}
├─ Response: JobStatusResponse (status, stage, progress_pct, error_message)
└─ Poll until status == "completed" or "failed"
```

### Page Management
```
GET    /api/v1/pages/{external_id}        # Fetch page JSON
PATCH  /api/v1/pages/{external_id}        # Update status/notes
DELETE /api/v1/pages/{external_id}        # Delete page
GET    /api/v1/pages                      # List pages (optional status filter)
GET    /api/v1/pages/summary              # Get statistics
```

### Public Rendering
```
GET /pages/{slug}                          # Public HTML (no auth required)
```

### Health & Info
```
GET /health                                # Health check
GET /                                      # API info
```

## Data Flow

### 1. Request Arrives at /api/v1/pages/generate

```python
# Request
{
    "external_id": "SBSS-record-123",
    "business_name": "Pro HVAC Co",
    "trade": "HVAC",
    "business_address": "123 Main St, Denver, CO",
    "gmb_rating": 4.8,
    "gmb_review_count": 47,
    "competitors": [
        {"name": "Cool Air", "website": "coolairdenver.com"}
    ],
    "callback_url": "https://sbss.example.com/callback"
}

# Fast response (202)
{
    "job_id": "pf_a1b2c3d4",
    "status": "queued",
    "external_id": "SBSS-record-123",
    "estimated_seconds": 120
}
```

### 2. Background Job Execution (run_pipeline)

**Stage 1: Competitor Extraction** (10s initial + 20s parallel)
```python
collector = CompetitorProfileCollectorCrew()
profiles = collector.collect_profiles(
    competitors=["coolairdenver.com"],
    trade="HVAC"
)
# Returns: [{"domain": "coolairdenver.com", "hero": {...}, "services": [...], ...}]

# Progress update
JobManager.update_job_status(job_id, "running", "competitor_extraction", 10)
```

**Stage 2: Industry Analysis** (20s)
```python
analyzer = IndustryAnalysisCrew()
industry_insights = analyzer.analyze_industry(
    profiles=profiles,
    trade="HVAC",
    business_name="Pro HVAC Co"
)
# Returns: {"patterns": {...}, "gaps": [...], "color_palette": {...}, ...}

# Progress update
JobManager.update_job_status(job_id, "running", "industry_analysis", 40)
```

**Stage 3: Landing Page Generation** (30-40s)
```python
crew = LandingPageCrewMember()
result = crew.generate_landing_page(
    job_id=job_id,
    external_id="SBSS-record-123",
    brief=business_brief,
    industry_insights=industry_insights
)
# Returns: full landing page with 3 variants, selected best, photos, SEO

# Store in database
page = LandingPage(
    external_id="SBSS-record-123",
    business_name="Pro HVAC Co",
    slug="pro-hvac-co",
    hero={...},
    services=[...],
    design={"primary_color": "#1e40af", ...},
    photo_urls={"hero": "https://...", ...},
    seo={...},
    status="draft"
)
db.add(page)
db.commit()

# Mark job complete
JobManager.mark_completed(job_id)
```

### 3. SBSS Polls Status

```
GET /api/v1/pages/status/pf_a1b2c3d4
→ {"status": "completed", "progress_pct": 100, "slug": "pro-hvac-co"}

GET /api/v1/pages/SBSS-record-123
→ Full page JSON with all sections + design colors + SEO
```

### 4. Public Landing Page Rendering

```
GET /pages/pro-hvac-co
→ Renders HTML from Jinja2 template with:
   - Dynamic colors (design.primary_color, etc.)
   - All sections (hero, services, testimonials, CTA)
   - Image placeholders if no Pexels photos
   - SEO metadata
```

## Database Schema

### generation_jobs
Tracks pipeline execution state per job.
```sql
CREATE TABLE generation_jobs (
    id SERIAL PRIMARY KEY,
    job_id VARCHAR(20) UNIQUE NOT NULL,        -- "pf_a1b2c3d4"
    external_id VARCHAR(100) NOT NULL,         -- SBSS record_number
    status VARCHAR(20) NOT NULL,               -- queued|running|completed|failed
    stage VARCHAR(50),                         -- competitor_extraction|industry_analysis|generation
    progress_pct SMALLINT DEFAULT 0,           -- 0-100
    callback_url TEXT,                         -- webhook for completion
    error_message TEXT,                        -- if failed
    created_at TIMESTAMP DEFAULT NOW(),
    started_at TIMESTAMP,
    completed_at TIMESTAMP
);
```

### landing_pages
Final output pages ready for rendering.
```sql
CREATE TABLE landing_pages (
    id SERIAL PRIMARY KEY,
    external_id VARCHAR(100) UNIQUE NOT NULL,  -- SBSS record_number
    business_name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,         -- "pro-hvac-co"

    -- Content sections (JSONB)
    hero JSONB,
    trust_strip JSONB,
    services JSONB,
    why_choose_us JSONB,
    social_proof JSONB,
    final_cta JSONB,

    -- Design & metadata
    design JSONB,                              -- {"primary_color": "#...", ...}
    image_guidance JSONB,                      -- Suggested image types
    seo JSONB,                                 -- meta_title, meta_description, schema
    photo_urls JSONB,                          -- Actual Pexels URLs

    -- Status & notes
    status VARCHAR(20) DEFAULT 'draft',        -- draft|ready|sent
    admin_notes TEXT,

    -- Timestamps
    generated_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
```

## Configuration

### Environment Variables

```env
# Database (PostgreSQL)
DATABASE_URL=postgresql://user:password@localhost:5432/pageforge

# API Keys
PAGEFORGE_API_KEY=sk-pf-...                    # For SBSS to authenticate
OPENAI_API_KEY=sk-proj-...                     # GPT-4o-mini
PIXELS_IMAGE_API=pexels-...                    # Stock photos
GOOGLE_PLACES_API=...                          # (optional, for fallback competitor discovery)

# Development
DRY_RUN=false                                  # Set true to skip API calls
APP_ENV=production                             # production|development
```

## Testing

### Quick Validation
```bash
python test_crewai_validation.py
```

### Full Test Suite (30+ tests)
```bash
DRY_RUN=true pytest tests/test_api.py -v
```

### Test Database
Uses `.env.test` with separate PostgreSQL database:
```env
DATABASE_URL=postgresql://test:test@localhost:5432/pageforge_test
```

All tests run with `DRY_RUN=true` (no OpenAI/Pexels API calls).

## Deployment

### Local Development
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Docker
```bash
docker build -t pageforge .
docker run -e DATABASE_URL=... -e OPENAI_API_KEY=... pageforge
```

### Production (AWS/GCP)
- PostgreSQL database (managed RDS/Cloud SQL)
- FastAPI container (ECS/Cloud Run)
- Environment variables via secrets manager
- Health checks on `/health` endpoint

## Design Patterns

### 1. Service Layer
Database operations isolated in `app/services/`:
- `JobManager` - generation_jobs CRUD
- `PageManager` - landing_pages CRUD

### 2. Router Organization
API routes grouped by feature in `app/routers/`:
- `generate.py` - pipeline initiation
- `status.py` - job polling
- `pages.py` - page management
- `renderer.py` - public HTML

### 3. Async Background Tasks
FastAPI `BackgroundTasks` for pipeline (no Redis needed):
```python
background_tasks.add_task(run_pipeline, job_id=..., external_id=..., brief=...)
```

### 4. Tool Base Class
All CrewAI tools inherit from `BaseTool` for:
- Dry-run support (mock responses)
- Consistent validation
- Cost tracking

### 5. Database Abstraction
SQLAlchemy ORM avoids raw SQL:
```python
page = db.query(LandingPage).filter(LandingPage.slug == slug).first()
```

## Integration with SBSS

### Week 4 Changes in SBSS

**New file**: `_lib/Services/PageForgeClient.php`
```php
$client = new PageForgeClient();
$jobId = $client->generatePage($brief);
$status = $client->getStatus($jobId);
$page = $client->getPage($externalId);
```

**Modified**: `api/admin/business-offering.php`
```php
if (Config::get('PAGEFORGE_URL')) {
    // New path: call PageForge API
    $client = new PageForgeClient();
    $jobId = $client->generatePage($brief);
} else {
    // Old path: legacy (still available for rollback)
}
```

**New endpoint**: `api/internal/pageforge-callback.php`
Receives webhook from PageForge on job completion.

**New migration**: Add `pageforge_job_id` to `business_audits` table.

## Performance

### Expected Timeline
- **Total**: 120-150 seconds end-to-end
- Stage 1 (Competitor Extraction): 30s (parallel)
- Stage 2 (Industry Analysis): 20s
- Stage 3 (Landing Page Generation): 40s
- Overhead: 10-30s

### Optimization Opportunities (Future)
- Trade template caching (7-day cache per trade)
- Competitor profile caching (reduce extraction time)
- Redis queue for higher throughput
- Batch processing for multiple requests

## Security

- **API Key Authentication**: Bearer tokens (sha-256 hashed in DB)
- **Database**: Read-only user for Python, full permissions for API
- **HTTPS**: Required in production (CORS checks)
- **Rate Limiting**: Can be added per SBSS client
- **Input Validation**: Pydantic models on all endpoints
- **JSONB Safety**: No raw SQL injection possible

## Monitoring

### Logging
- Application logs to stdout (JSON formatted in production)
- Correlation IDs for end-to-end tracing
- Error logs include job_id and stage for debugging

### Metrics
- `/health` endpoint with table row counts
- Job completion time (started_at → completed_at)
- API call costs tracked in tool execution
- Error rates per stage

### Alerts
- Job failures logged and webhook notified
- Database connection errors trigger health check failure
- CrewAI parse errors caught and reported

## Future Enhancements

1. **Trade Templates**: 7-day cache of industry insights per trade
2. **Variant Persistence**: Store all 3 variants, not just selected one
3. **A/B Testing**: Track which variant performs best over time
4. **Custom Prompts**: Admin UI to tweak generation prompts
5. **Multi-Language**: Generate pages in Spanish, Portuguese, etc.
6. **Advanced SEO**: Schema.org structured data auto-generation
7. **Analytics**: Track page performance (views, conversions)
