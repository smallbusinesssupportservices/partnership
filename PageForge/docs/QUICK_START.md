# PageForge Quick Start Guide

Get the PageForge landing page generation service running in 5 minutes.

## Prerequisites

- Python 3.10+
- PostgreSQL 13+
- OpenAI API key
- Pexels API key

## Installation

### 1. Clone & Install Dependencies
```bash
cd /path/to/PageForge
pip install -r requirements.txt
```

### 2. Configure Environment
```bash
# Copy template
cp .env.example .env

# Edit .env with your values:
# DATABASE_URL=postgresql://user:password@localhost:5432/pageforge
# OPENAI_API_KEY=sk-proj-...
# PIXELS_IMAGE_API=pexels-...
# PAGEFORGE_API_KEY=sk-pf-...
```

### 3. Initialize Database
```bash
python -c "from app.database import init_db; init_db()"
# Creates all 5 tables: generation_jobs, landing_pages, trade_templates, competitor_profiles, api_keys
```

### 4. Run Server
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Server starts at `http://localhost:8000`

## Quick Test

### Health Check
```bash
curl http://localhost:8000/health
```

### Generate Landing Page
```bash
API_KEY="sk-pf-your-key"

curl -X POST http://localhost:8000/api/v1/pages/generate \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "external_id": "TEST-001",
    "business_name": "Pro HVAC",
    "trade": "HVAC",
    "business_address": "123 Main St, Denver, CO",
    "gmb_rating": 4.8,
    "gmb_review_count": 47,
    "competitors": [
      {"name": "Cool Air", "website": "coolairdenver.com"}
    ]
  }'
```

Response (202 Accepted):
```json
{
  "job_id": "pf_a1b2c3d4",
  "status": "queued",
  "external_id": "TEST-001",
  "estimated_seconds": 120
}
```

### Check Status
```bash
JOB_ID="pf_a1b2c3d4"

curl http://localhost:8000/api/v1/pages/status/$JOB_ID \
  -H "Authorization: Bearer $API_KEY"
```

Poll every 5 seconds until `"status": "completed"`

### Get Generated Page
```bash
curl http://localhost:8000/api/v1/pages/TEST-001 \
  -H "Authorization: Bearer $API_KEY" | jq
```

### View HTML Page
Once completed, view the rendered page:
```
http://localhost:8000/pages/pro-hvac-co
```
(slug is auto-generated from business name)

## Run Tests

### All tests (DRY_RUN=true, no API calls)
```bash
pytest tests/test_api.py -v
```

### Specific test
```bash
pytest tests/test_api.py::TestGenerate::test_generate_with_valid_auth -v
```

### CrewAI Validation
```bash
python test_crewai_validation.py
```

## Key Endpoints

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | /api/v1/pages/generate | ✅ | Queue page generation |
| GET | /api/v1/pages/status/{job_id} | ✅ | Poll job progress |
| GET | /api/v1/pages/{external_id} | ✅ | Get page JSON |
| PATCH | /api/v1/pages/{external_id} | ✅ | Update status/notes |
| DELETE | /api/v1/pages/{external_id} | ✅ | Delete page |
| GET | /api/v1/pages | ✅ | List pages |
| GET | /api/v1/pages/summary | ✅ | Statistics |
| GET | /pages/{slug} | ❌ | Public HTML page |
| GET | /health | ❌ | Health check |

## Environment Variables

```env
# Database (Required)
DATABASE_URL=postgresql://user:pass@localhost:5432/pageforge

# API Keys (Required for production)
PAGEFORGE_API_KEY=sk-pf-...              # For SBSS auth
OPENAI_API_KEY=sk-proj-...               # GPT-4o-mini
PIXELS_IMAGE_API=pexels-...              # Stock photos

# Optional
GOOGLE_PLACES_API=...                    # For competitor fallback
DRY_RUN=false                            # Set true to skip API calls
APP_ENV=production                       # production|development
```

## Troubleshooting

### Database Connection Failed
```
Error: could not connect to server: No such file or directory

Solutions:
1. Check PostgreSQL is running: psql -U user dbname
2. Verify DATABASE_URL in .env
3. Create database if missing: createdb pageforge
```

### CrewAI Won't Load
```
Error: ModuleNotFoundError

Solutions:
1. Verify all imports use from app.config, from pipeline
2. Check YAML paths are absolute (Path(__file__).parent)
3. Run test_crewai_validation.py to diagnose
```

### Tests Failing
```
Error: table doesn't exist

Solutions:
1. Run: python -c "from app.database import init_db; init_db()"
2. Use .env.test not .env
3. Use DRY_RUN=true to skip API calls
```

### API Returns 403
```
Error: Unauthorized

Solutions:
1. Check Authorization header: Bearer {PAGEFORGE_API_KEY}
2. Verify key matches env var
3. Public endpoints (GET /pages/{slug}, GET /health) don't need auth
```

## Architecture Overview

```
Request → FastAPI Router → Service Layer → Database
            ↓
        BackgroundTask Pipeline
            ↓
        Stage 1: CompetitorProfileCollectorCrew
        Stage 2: IndustryAnalysisCrew
        Stage 3: LandingPageCrewMember
            ↓
        Persist to landing_pages table
            ↓
        Webhook POST callback (optional)
```

## What Gets Generated

For each business, PageForge creates a complete landing page with:

✅ **Dynamic Sections**
- Hero (headline, CTA, subheading)
- Trust strip (credentials, ratings)
- Services (3-5 offerings)
- Why choose us (3-4 differentiators)
- Social proof (testimonials, ratings)
- Final CTA (urgency, booking)

✅ **Design Elements**
- Trade-specific color palette (from competitor analysis)
- Responsive layout (mobile-first)
- Inline CSS (no external stylesheets)
- Image placeholders with guidance

✅ **SEO & Metadata**
- Meta title, description
- Schema.org LocalBusiness
- H1 reinforcement
- Focus keywords

✅ **Data Files**
- JSON API response (for programmatic use)
- HTML page (for public viewing)
- All stored in PostgreSQL

## Next: SBSS Integration

PageForge is standalone and ready. To integrate with SBSS, you'll add:

1. **PageForgeClient.php** - HTTP wrapper for PageForge API
2. **Feature flag** - Toggle between PageForge (new) and legacy system
3. **Webhook endpoint** - Receive job completion callbacks
4. **Database migration** - Add pageforge_job_id to business_audits

See `WEEK1-4_SUMMARY.md` for full integration details.

## Support

**Documentation**:
- `ARCHITECTURE.md` - Complete technical guide
- `crewai_service/README.md` - CrewAI crew system
- `WEEK1-4_SUMMARY.md` - Development timeline & decisions

**Debugging**:
- `app/main.py` - Logging configuration
- `tests/test_api.py` - Example requests
- `test_crewai_validation.py` - Crew validation

**Monitoring**:
- `/health` endpoint - System status
- Database tables - Job tracking + page storage
- Logs - Application events with correlation IDs
