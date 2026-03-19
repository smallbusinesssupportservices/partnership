# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Quick Reference Commands

### Development
```bash
# Start development server (with auto-reload)
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Run all tests with dry-run mode (no API calls)
DRY_RUN=true pytest tests/test_api.py -v

# Run a specific test
DRY_RUN=true pytest tests/test_api.py::test_health -v

# Run tests with coverage
DRY_RUN=true pytest tests/ --cov=app --cov=pipeline

# Install dependencies
pip install -r requirements.txt

# Validate CrewAI configuration
python test_crewai_validation.py
```

### Database
```bash
# Initialize or migrate database tables
python -c "from app.database import init_db; init_db()"

# Connect to test database (useful for debugging)
psql postgresql://test:test@localhost:5432/pageforge_test
```

### Docker
```bash
# Build image
docker build -t pageforge:latest .

# Run with docker-compose (includes PostgreSQL)
docker-compose up -d
docker-compose logs -f
docker-compose down
```

## High-Level Architecture

PageForge is a **FastAPI microservice** that generates professional landing pages using a 3-stage AI pipeline.

### Core Flow
```
API Request (/api/v1/pages/generate)
  ↓
Background Job (run_pipeline)
  ├─ Stage 1: Competitor Extraction (parallel crew + tools)
  ├─ Stage 2: Industry Analysis (CrewAI with structured outputs)
  └─ Stage 3: Landing Page Generation (multi-variant + selection)
  ↓
Store in PostgreSQL + Render HTML
```

### Technology Stack
- **Framework**: FastAPI 0.115 (async Python web)
- **Database**: PostgreSQL 13+ with SQLAlchemy ORM
- **AI Pipeline**: CrewAI 1.10 for multi-agent orchestration
- **LLM**: OpenAI GPT-4o-mini
- **HTML Rendering**: Jinja2 templates
- **Auth**: Bearer token (API key) authentication
- **Testing**: pytest with DRY_RUN mode to mock external APIs

## Directory Structure Overview

```
PageForge/
├── app/                           # FastAPI application (request handling)
│   ├── main.py                   # App factory, lifespan hooks
│   ├── config.py                 # Pydantic Settings
│   ├── database.py               # SQLAlchemy setup
│   ├── models.py                 # ORM models (GenerationJob, LandingPage, etc)
│   ├── auth.py                   # API key verification
│   ├── services/                 # Database layer
│   │   ├── job_manager.py        # generation_jobs CRUD
│   │   └── page_manager.py       # landing_pages CRUD
│   ├── routers/                  # API endpoints (route → service → pipeline)
│   │   ├── generate.py           # POST /api/v1/pages/generate
│   │   ├── status.py             # GET /api/v1/pages/status/{job_id}
│   │   ├── pages.py              # CRUD /api/v1/pages/*
│   │   ├── renderer.py           # GET /pages/{slug} (public HTML)
│   │   └── admin.py              # Admin endpoints
│   └── templates/                # Jinja2 HTML templates
│
├── pipeline/                      # CrewAI pipeline orchestration
│   ├── competitor_profile_collector_crew.py
│   ├── website_extraction_crew_module.py
│   ├── industry_analysis_crew_module.py
│   └── landing_page_crew.py      # Main orchestrator
│
├── crewai_service/               # CrewAI configuration
│   ├── agents/                   # Agent YAML definitions
│   ├── tasks/                    # Task YAML definitions
│   ├── crews/                    # Crew composition
│   └── crew_members/             # Crew implementations
│
├── tools/                        # CrewAI tools (13 files)
│   ├── base_tool.py              # Abstract base with dry-run support
│   ├── crewai_tools.py           # HTTP fetching + DOM parsing
│   ├── dom_section_extractor.py  # Extract page sections
│   ├── css_parser.py             # CSS analysis
│   ├── pexels_photo_tool.py      # Stock photo search
│   ├── generate_landing_page_tool.py  # Main page generator
│   └── ... (7 more specialized tools)
│
├── config/                       # YAML configs for agents/tasks
│   ├── website_extraction_agents.yaml
│   ├── website_extraction_proper_tasks.yaml
│   ├── industry_analysis_agents.yaml
│   └── industry_analysis_tasks.yaml
│
├── database/migrations/          # Sequential SQL migrations
│   ├── 001_create_generation_jobs.sql
│   ├── 002_create_landing_pages.sql
│   ├── 003_create_trade_templates.sql
│   ├── 004_create_competitor_profiles.sql
│   └── 005_create_api_keys.sql
│
├── tests/                        # Test suite (30+ tests)
│   ├── conftest.py               # pytest fixtures
│   └── test_api.py               # API endpoint tests (all use DRY_RUN=true)
│
├── integration/                  # SBSS integration layer
│   ├── PageForgeClient.php       # PHP REST client
│   ├── generate-flagged-pages.php # Batch cron job
│   ├── pageforge-callback.php    # Webhook handler
│   └── SBSS_INTEGRATION_GUIDE.md
│
├── docs/                         # User documentation (16 guides)
├── .env.example                  # Configuration template
├── requirements.txt              # Python dependencies
├── Dockerfile                    # Container image
└── README.md                     # Quick start guide
```

## Key Design Patterns

### 1. Request → Service → Pipeline
- **Router** (e.g., `app/routers/generate.py`): Validates Pydantic models, handles auth
- **Service** (e.g., `app/services/job_manager.py`): Database operations (CRUD)
- **Pipeline** (e.g., `pipeline/landing_page_crew.py`): AI orchestration via CrewAI

Example: `POST /api/v1/pages/generate`
```
generate.py (validate) → job_manager.py (create DB row) → run_pipeline (async)
```

### 2. Async Background Jobs
Uses FastAPI `BackgroundTasks` (no Redis):
```python
background_tasks.add_task(run_pipeline, job_id=..., external_id=..., brief=...)
```
Job status tracked in `generation_jobs` table; client polls `GET /api/v1/pages/status/{job_id}`.

### 3. Tool Base Class
All CrewAI tools inherit from `BaseTool` for:
- **DRY_RUN mode**: Set `DRY_RUN=true` to skip external API calls and return mock data
- **Error handling**: Consistent validation and logging
- **Cost tracking**: Optional cost logging for API calls

### 4. Database Abstraction
SQLAlchemy ORM (no raw SQL):
- Models in `app/models.py` define schema
- Services in `app/services/` handle queries
- Migrations in `database/migrations/` are sequential (001, 002, ...)

### 5. CrewAI Orchestration
YAML-based configuration:
- **Agents**: Defined in `crewai_service/agents/*.yaml` (tools, role, backstory)
- **Tasks**: Defined in `crewai_service/tasks/*.yaml` (description, expected_output)
- **Crews**: Orchestrate agents + tasks (e.g., `pipeline/landing_page_crew.py`)

**Important**: YAML file paths must be absolute (`/full/path/to/agents.yaml`), not relative.

## Testing Strategy

### Running Tests
All tests use `DRY_RUN=true` to mock external APIs:
```bash
DRY_RUN=true pytest tests/test_api.py -v          # All tests
DRY_RUN=true pytest tests/test_api.py::test_generate -v  # Single test
DRY_RUN=true pytest tests/ --cov=app --cov=pipeline   # With coverage
```

### Test Database
Tests use a separate database (configured in `.env.test`):
```env
DATABASE_URL=postgresql://test:test@localhost:5432/pageforge_test
```

### Test Fixtures (conftest.py)
- `client`: TestClient instance for FastAPI
- `db_session`: SQLAlchemy session for test database
- `test_brief`: Sample BusinessBrief payload
- `test_api_key`: Valid API key for Authorization header

## Database Schema (Key Tables)

### generation_jobs
Tracks pipeline execution:
- `job_id` (VARCHAR 20): Unique job identifier (e.g., "pf_a1b2c3d4")
- `external_id` (VARCHAR 100): SBSS record ID
- `status` (VARCHAR 20): queued, running, completed, failed
- `stage` (VARCHAR 50): competitor_extraction, industry_analysis, generation
- `progress_pct` (SMALLINT): 0-100
- `callback_url` (TEXT): Webhook URL (optional)
- `error_message` (TEXT): Failure reason
- `created_at`, `started_at`, `completed_at`: Timestamps

### landing_pages
Final generated pages:
- `external_id` (VARCHAR 100): SBSS record ID (unique)
- `business_name`, `slug` (VARCHAR 255): Page identifiers
- `hero`, `services`, `social_proof`, `final_cta`: JSONB content sections
- `design`: JSONB with primary_color, fonts, etc.
- `photo_urls`: JSONB with Pexels image URLs
- `seo`: JSONB with meta_title, meta_description, schema
- `status`: draft, ready, sent
- `generated_at`, `created_at`, `updated_at`: Timestamps

## API Endpoints

All `/api/v1/*` endpoints require `Authorization: Bearer {PAGEFORGE_API_KEY}` header.

### Generation Pipeline
```
POST /api/v1/pages/generate
├─ Input: BusinessBrief (external_id, business_name, trade, competitors, callback_url)
├─ Response: 202 Accepted with job_id and estimated_seconds
└─ Background: 3-stage pipeline runs asynchronously
```

### Job Status & Management
```
GET /api/v1/pages/status/{job_id}          # Poll job progress
GET /api/v1/pages/{external_id}            # Fetch page JSON
PATCH /api/v1/pages/{external_id}          # Update status/notes
DELETE /api/v1/pages/{external_id}         # Delete page
GET /api/v1/pages                          # List all pages
GET /api/v1/pages/summary                  # Statistics
```

### Public (No Auth Required)
```
GET /pages/{slug}                          # Public HTML rendering
GET /health                                # Health check
GET /                                      # API info
```

## Configuration & Environment

### Required Environment Variables
- `DATABASE_URL`: PostgreSQL connection (e.g., `postgresql://user:pass@localhost/pageforge`)
- `PAGEFORGE_API_KEY`: Bearer token for API authentication
- `OPENAI_API_KEY`: OpenAI API key (GPT-4o-mini)

### Optional
- `PIXELS_IMAGE_API`: Pexels API key for stock photos
- `GOOGLE_PLACES_API`: Google Places API (fallback)
- `DRY_RUN`: Set to `true` to skip external API calls (mocks all responses)
- `APP_ENV`: `production` or `development`

### Development Setup
```bash
cp .env.example .env
# Edit .env with local PostgreSQL URL
python -c "from app.database import init_db; init_db()"
uvicorn app.main:app --reload
```

## Performance Expectations

**Total pipeline time**: 120-150 seconds end-to-end
- Stage 1 (Competitor Extraction): 30s parallel
- Stage 2 (Industry Analysis): 20s
- Stage 3 (Landing Page Generation): 40s
- Overhead: 10-30s

**Jobs are async**: Client receives 202 immediately, background process runs in the background.

## Common Development Tasks

### Adding a New API Endpoint
1. Create router in `app/routers/` (e.g., `my_feature.py`)
2. Define Pydantic models for request/response
3. Add `@app.get()` or `@app.post()` handler
4. Validate auth if needed (use `verify_api_key` from `app.auth`)
5. Interact with database via services (e.g., `JobManager`)
6. Add tests in `tests/test_api.py`

### Modifying the Landing Page Pipeline
1. Edit `pipeline/landing_page_crew.py` (main orchestrator)
2. Update CrewAI YAMLs in `config/` if changing agents/tasks
3. If adding a new tool: create in `tools/` and inherit from `BaseTool`
4. Test with `DRY_RUN=true pytest tests/test_api.py::test_generate -v`

### Working with CrewAI Tools
- All tools in `tools/` inherit from `BaseTool` (see `tools/base_tool.py`)
- Tools must support `DRY_RUN=true`: return mock data without external calls
- Register tools in crew YAML or Python crew class
- **YAML paths must be absolute** (use `os.path.abspath()` if dynamically constructing)

### Debugging Database Issues
1. Check connection: `python -c "from app.database import get_db; print(next(get_db()))"`
2. View schema: `psql postgresql://user:pass@localhost/pageforge -c "\dt"`
3. Run migrations: `python -c "from app.database import init_db; init_db()"`
4. Check test DB: `psql postgresql://test:test@localhost:5432/pageforge_test`

## SBSS Integration

PageForge is designed as a standalone service consumed by SBSS (Small Business Solutions Service).

### Integration Points
- **PHP Client**: `integration/PageForgeClient.php` wraps REST API
- **Batch Job**: `integration/generate-flagged-pages.php` (cron job for bulk processing)
- **Webhook Handler**: `integration/pageforge-callback.php` (receives completion notifications)

### Feature-Flagged Deployment
SBSS can enable PageForge gradually via config:
```php
if (Config::get('PAGEFORGE_URL')) {
    // Use PageForge
} else {
    // Use legacy system (for rollback)
}
```

See `integration/SBSS_INTEGRATION_GUIDE.md` for detailed setup.

## Production Deployment

### Docker Compose (Recommended)
```bash
docker-compose up -d              # Start app + PostgreSQL
docker-compose logs -f            # View logs
docker-compose down               # Shutdown
```

### Cloud Platforms
- **AWS**: EC2 for app, RDS for database (see `docs/DEPLOYMENT.md`)
- **Heroku**: Buildpack-based deployment
- **Google Cloud Run**: Container-based serverless
- **Docker Swarm**: Multi-container orchestration

### Health Checks
- `GET /health`: Returns app status + table row counts
- Use this endpoint for load balancer health probes

## Important Notes

- **No Redis**: Uses FastAPI `BackgroundTasks` for job queueing (good for single-server deployments)
- **Stateless**: Each API instance is independent; scale horizontally with load balancer
- **JSONB Database**: PostgreSQL JSONB columns allow schema flexibility
- **CrewAI YAMLs**: Must use absolute file paths (bug in CrewAI with relative paths)
- **Logging**: JSON-formatted for production; see `app/main.py` for configuration
