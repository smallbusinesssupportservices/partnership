# PageForge — Standalone Landing Page Generation Service

## Overview

PageForge is a standalone FastAPI service that generates AI-powered landing pages for small businesses. It takes a business brief (name, trade, competitors) and produces a complete landing page with:
- 6 content sections (hero, trust signals, services, why choose us, social proof, final CTA)
- Professional design (colors derived from industry analysis)
- Stock photos from Pexels
- SEO metadata and schema.org JSON-LD

**Status**: Week 1 setup complete ✅ — Core infrastructure, database models, and API authentication ready.

---

## Quick Start

### 1. Install Dependencies
```bash
cd /Users/workcomputer/Projects/SBSS/PageForge
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

### 2. Set Up PostgreSQL Database
```bash
# Create database
createdb pageforge

# Create database user
psql -c "CREATE USER pageforge_user WITH PASSWORD 'your_secure_password';"
psql -c "GRANT ALL PRIVILEGES ON DATABASE pageforge TO pageforge_user;"
```

### 3. Configure Environment
```bash
# Copy example config
cp .env.example .env

# Edit .env with your credentials
# Required:
#   DATABASE_URL=postgresql://pageforge_user:your_password@localhost:5432/pageforge
#   PAGEFORGE_API_KEY=sk-pf-your-key
#   OPENAI_API_KEY=sk-proj-...
#   PIXELS_IMAGE_API=your_pexels_key (optional)
```

### 4. Initialize Database
```bash
# Run migrations manually (for now)
psql -d pageforge < migrations/001_create_generation_jobs.sql
psql -d pageforge < migrations/002_create_landing_pages.sql
psql -d pageforge < migrations/003_create_trade_templates.sql
psql -d pageforge < migrations/004_create_competitor_profiles.sql
psql -d pageforge < migrations/005_create_api_keys.sql

# Or use Python to create tables
python -c "from app.database import init_db; init_db()"
```

### 5. Start the Server
```bash
# Must be run from PageForge root for YAML configs to resolve
uvicorn app.main:app --reload
```

The server starts at `http://localhost:8000`.

---

## Directory Structure

```
PageForge/
├── app/
│   ├── config.py              # PostgreSQL settings (pydantic-settings)
│   ├── database.py            # SQLAlchemy init, table creation
│   ├── models.py              # ORM models (GenerationJob, LandingPage, etc.)
│   ├── auth.py                # API key authentication middleware
│   ├── main.py                # FastAPI app factory (Week 2)
│   ├── routers/               # API endpoints (Week 2-3)
│   │   ├── generate.py        # POST /api/v1/pages/generate
│   │   ├── status.py          # GET /api/v1/pages/status/{job_id}
│   │   └── ...
│   ├── services/              # Business logic (Week 2-3)
│   │   ├── job_manager.py     # generation_jobs CRUD
│   │   ├── page_manager.py    # landing_pages CRUD
│   │   └── ...
│   └── templates/
│       └── landing_page.html  # Jinja2 renderer (Week 3)
│
├── pipeline/                  # Core AI pipeline
│   ├── competitor_collector.py
│   ├── industry_analysis_crew_module.py
│   ├── website_extraction_crew_module.py
│   ├── trade_template_service.py (to be adapted)
│   └── landing_page_crew.py   (to be adapted)
│
├── tools/                     # CrewAI tools (mostly copied as-is)
│   ├── base_tool.py
│   ├── crewai_tools.py
│   ├── dom_section_extractor.py
│   ├── generate_landing_page_tool.py
│   ├── pexels_photo_tool.py
│   └── ...
│
├── config/                    # CrewAI agent/task YAMLs
│   ├── industry_analysis_agents.yaml
│   ├── industry_analysis_tasks.yaml
│   ├── website_extraction_agents.yaml
│   └── website_extraction_proper_tasks.yaml
│
├── migrations/                # PostgreSQL schemas
│   ├── 001_create_generation_jobs.sql
│   ├── 002_create_landing_pages.sql
│   └── ...
│
├── tests/                     # Test suite (to be written)
├── .env.example               # Configuration template
├── requirements.txt           # Python dependencies
└── README.md                  # This file
```

---

## Week 1 Completion Checklist ✅

- [x] Repository structure initialized
- [x] PostgreSQL ORM models (5 tables)
- [x] Database migrations (5 SQL files)
- [x] pydantic-settings configuration (PostgreSQL-only, no SBSS deps)
- [x] API authentication (Bearer token)
- [x] Core pipeline files copied
- [x] CrewAI tools copied (crewai_tools.py, generate_landing_page_tool.py, etc.)
- [x] CrewAI YAML configs copied
- [x] requirements.txt prepared
- [ ] Fix import paths in pipeline files (crewai_service → tools/pipeline)
- [ ] Fix YAML relative paths in website_extraction_crew_module.py
- [ ] Clean up Atlanta hardcoding in generate_landing_page_tool.py
- [ ] Update User-Agent in pexels_photo_tool.py
- [ ] Test all files import correctly

---

## Known Issues (From Deep Audit)

See `/docs/PageForge/PAGEFORGE_PLAN.md` — Gotchas section for 9 issues to fix:

1. **HTTP Callback Removal** — Replace with direct DB writes to `generation_jobs`
2. **Subprocess Path Bug** — Replace with `BackgroundTasks`
3. **YAML Relative Paths** — Fix to absolute paths using `__file__`
4. **crewai_service Import Prefix** — Update to new package structure
5. **PIXELS_IMAGE_API Typo** — Keep as-is for compatibility
6. **Atlanta Hardcoding** — Clean up mock responses
7. **User-Agent String** — Update to "PageForge/1.0"
8. **Env Vars Outside Settings** — Add to pydantic Settings
9. **DATABASE_URL Required** — No defaults

---

## Week 1-2 Tasks

### This Week (Setup)
- [ ] Fix import paths (all `crewai_service.` imports)
- [ ] Fix YAML resolution (absolute paths)
- [ ] Clean Atlanta references
- [ ] Update User-Agent
- [ ] Run `pytest` to verify all imports work
- [ ] Test `app.database.init_db()` creates tables

### Next Week (FastAPI App)
- [ ] Write `app/main.py` (FastAPI factory + lifespan)
- [ ] Implement `POST /api/v1/pages/generate` + `BackgroundTasks`
- [ ] Implement `GET /api/v1/pages/status/{job_id}`
- [ ] Adapt `async_landing_page_service.py` for new input/output
- [ ] Test with `dry_run=True`

---

## API Overview (Weeks 2-3)

### POST /api/v1/pages/generate
Request:
```json
{
  "external_id": "BLDG-2024-001234",
  "business_name": "Atlanta Pro HVAC LLC",
  "trade": "HVAC",
  "business_address": "123 Peachtree St, Atlanta, GA 30309",
  "gmb_rating": 4.7,
  "gmb_review_count": 83,
  "competitors": [
    {"name": "Cool Air Atlanta", "website": "coolairatlanta.com"}
  ],
  "callback_url": "https://sbss.example.com/api/internal/pageforge-callback"
}
```

Response (202 Accepted):
```json
{
  "job_id": "pf_8a3f2c1d",
  "status": "queued",
  "external_id": "BLDG-2024-001234",
  "estimated_seconds": 60
}
```

### GET /api/v1/pages/status/{job_id}
Returns current pipeline progress (stage, progress_pct, status).

### GET /pages/{slug}
Public HTML renderer for completed pages.

---

## Configuration

See `.env.example` for all options. Key settings:

| Setting | Required | Default | Purpose |
|---------|----------|---------|---------|
| `DATABASE_URL` | ✅ Yes | None | PostgreSQL connection string |
| `PAGEFORGE_API_KEY` | ✅ Yes | None | API authentication |
| `OPENAI_API_KEY` | ✅ Yes | None | gpt-4o-mini for generation |
| `PIXELS_IMAGE_API` | ❌ No | None | Pexels photos (optional) |
| `DRY_RUN` | ❌ No | `true` | Set to `false` for production |

---

## Testing

```bash
# Run tests (dry-run mode, no API costs)
pytest tests/ -v

# Test database connection
python -c "from app.config import test_db_connection; test_db_connection()"

# Test table creation
python -c "from app.database import init_db; init_db()"

# Check table row counts
python -c "from app.database import get_table_row_count; print(get_table_row_count('generation_jobs'))"
```

---

## Deployment

See [deployment guide](docs/DEPLOYMENT.md) (Week 5).

For now, local development:
```bash
source venv/bin/activate
uvicorn app.main:app --reload
```

---

## SBSS Integration

SBSS will integrate via:
1. New `PageForgeClient.php` class in `_lib/Services/`
2. Feature-flagged switch in `api/admin/business-offering.php`
3. New env var: `PAGEFORGE_URL` (empty = use old path, set = use PageForge API)

See `/docs/PageForge/PAGEFORGE_PLAN.md` for full integration details.

---

## Support

For issues, see:
- Gotchas: `/docs/PageForge/PAGEFORGE_PLAN.md`
- Full plan: `/docs/PageForge/PAGEFORGE_PLAN.md`
- SBSS CLAUDE.md: `/CLAUDE.md`
