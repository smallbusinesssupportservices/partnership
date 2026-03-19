# PageForge Documentation Index

Complete guide to PageForge microservice documentation and structure.

## 🚀 Start Here

### For First-Time Setup
1. **[QUICK_START.md](QUICK_START.md)** (5 minutes)
   - Installation
   - Configuration
   - First test request
   - Troubleshooting

### For Understanding the System
1. **[WEEK1-4_SUMMARY.md](WEEK1-4_SUMMARY.md)** (15 minutes)
   - What is PageForge?
   - Week-by-week development timeline
   - Key statistics
   - Running PageForge

2. **[ARCHITECTURE.md](ARCHITECTURE.md)** (30 minutes)
   - Complete technical architecture
   - Directory structure
   - Technology stack
   - Data flow diagrams
   - API reference
   - Database schema
   - Deployment guide

### For Exploring the Code
1. **[DIRECTORY_STRUCTURE.txt](DIRECTORY_STRUCTURE.txt)**
   - File manifest with line counts
   - Directory organization
   - File purposes

2. **[crewai_service/README.md](crewai_service/README.md)**
   - CrewAI crew system
   - 3-stage pipeline overview
   - Tool descriptions
   - Configuration

## 📚 Documentation Files

### Getting Started
| File | Purpose | Read Time |
|------|---------|-----------|
| [README.md](README.md) | Quick overview + setup | 5 min |
| [QUICK_START.md](QUICK_START.md) | 5-minute setup guide | 5 min |
| [WEEK1-4_SUMMARY.md](WEEK1-4_SUMMARY.md) | Development timeline | 15 min |

### Technical Documentation
| File | Purpose | Read Time |
|------|---------|-----------|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Complete technical guide | 30 min |
| [DIRECTORY_STRUCTURE.txt](DIRECTORY_STRUCTURE.txt) | File organization | 5 min |
| [crewai_service/README.md](crewai_service/README.md) | Crew system overview | 10 min |

### Development History
| File | Purpose |
|------|---------|
| [WEEK_1_SETUP.md](WEEK_1_SETUP.md) | Week 1 completion |
| [WEEK_2_COMPLETE.md](WEEK_2_COMPLETE.md) | Week 2 completion |
| [COMPLETION_SUMMARY.txt](COMPLETION_SUMMARY.txt) | Final summary |

## 🗂️ Directory Structure

```
PageForge/
├── app/                     FastAPI application (1000+ lines)
│   ├── main.py              App factory, lifespan, error handling
│   ├── config.py            Pydantic Settings configuration
│   ├── database.py          SQLAlchemy setup
│   ├── models.py            ORM models (5 classes)
│   ├── auth.py              API key verification
│   ├── services/
│   │   ├── job_manager.py   generation_jobs CRUD
│   │   └── page_manager.py  landing_pages CRUD
│   ├── routers/
│   │   ├── generate.py      POST /api/v1/pages/generate
│   │   ├── status.py        GET /api/v1/pages/status/{job_id}
│   │   ├── pages.py         CRUD endpoints
│   │   └── renderer.py      GET /pages/{slug} (public HTML)
│   └── templates/
│       └── landing_page.html Jinja2 renderer (300 lines)
│
├── pipeline/                CrewAI orchestration (800+ lines)
│   ├── competitor_profile_collector_crew.py
│   ├── website_extraction_crew_module.py
│   ├── industry_analysis_crew_module.py
│   └── landing_page_crew.py
│
├── tools/                   13 CrewAI tools (2000+ lines)
│   ├── base_tool.py
│   ├── synthesize_patterns_tool.py
│   ├── generate_landing_page_tool.py
│   ├── select_best_variant_tool.py
│   └── [9 more tools...]
│
├── config/                  8 YAML configurations
│   ├── website_extraction_agents.yaml
│   ├── website_extraction_proper_tasks.yaml
│   ├── industry_analysis_agents.yaml
│   ├── industry_analysis_tasks.yaml
│   └── [4 more...]
│
├── crewai_service/          Organized CrewAI structure
│   ├── README.md
│   ├── agents/
│   ├── tasks/
│   ├── crews/
│   └── crew_members/
│
├── database/migrations/     5 SQL migrations
│
├── tests/                   30+ test cases
│   ├── conftest.py
│   ├── test_api.py
│   └── __init__.py
│
└── [Documentation files...]
```

## 🎯 Quick Reference

### Starting the Server
```bash
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your configuration
python -c "from app.database import init_db; init_db()"
uvicorn app.main:app --reload
```

### Running Tests
```bash
# All tests (uses DRY_RUN=true, no API calls)
pytest tests/test_api.py -v

# Specific test
pytest tests/test_api.py::TestGenerate::test_generate_with_valid_auth -v

# Validate CrewAI
python test_crewai_validation.py
```

### API Examples

#### Generate Landing Page
```bash
curl -X POST http://localhost:8000/api/v1/pages/generate \
  -H "Authorization: Bearer sk-pf-your-key" \
  -H "Content-Type: application/json" \
  -d '{
    "external_id": "TEST-001",
    "business_name": "Pro HVAC",
    "trade": "HVAC",
    "business_address": "123 Main St, Denver, CO",
    "competitors": [
      {"name": "Cool Air", "website": "coolairdenver.com"}
    ]
  }'
```

#### Check Status
```bash
curl http://localhost:8000/api/v1/pages/status/pf_a1b2c3d4 \
  -H "Authorization: Bearer sk-pf-your-key"
```

#### View HTML
```
http://localhost:8000/pages/pro-hvac-co
```

## 📊 What You Get

### API Response Format

**Generation Request (POST /api/v1/pages/generate)**
```json
{
  "job_id": "pf_a1b2c3d4",
  "status": "queued",
  "external_id": "TEST-001",
  "estimated_seconds": 120
}
```

**Status Response (GET /api/v1/pages/status/{job_id})**
```json
{
  "job_id": "pf_a1b2c3d4",
  "external_id": "TEST-001",
  "status": "completed",
  "stage": "done",
  "progress_pct": 100,
  "error_message": null,
  "slug": "pro-hvac-co"
}
```

**Page JSON (GET /api/v1/pages/{external_id})**
```json
{
  "id": 1,
  "external_id": "TEST-001",
  "business_name": "Pro HVAC",
  "slug": "pro-hvac-co",
  "hero": {...},
  "services": [...],
  "why_choose_us": {...},
  "social_proof": {...},
  "final_cta": {...},
  "design": {"primary_color": "#...", ...},
  "seo": {...},
  "photo_urls": {...},
  "status": "draft",
  "created_at": "2026-03-15T12:30:00"
}
```

### HTML Output

**Rendered Page (GET /pages/{slug})**
- Complete HTML landing page
- Inline CSS with dynamic colors
- All sections (hero, services, testimonials, CTA)
- Image placeholders with guidance text
- SEO metadata + schema.org
- Responsive mobile-first design

## 🔧 Key Configuration

### Environment Variables
```env
# Required
DATABASE_URL=postgresql://user:pass@localhost:5432/pageforge
OPENAI_API_KEY=sk-proj-...
PIXELS_IMAGE_API=pexels-...
PAGEFORGE_API_KEY=sk-pf-...

# Optional
DRY_RUN=false
APP_ENV=production
```

### Database Tables
- `generation_jobs` - Pipeline execution tracking
- `landing_pages` - Final output storage (23 JSONB columns)
- `trade_templates` - Industry insight cache
- `competitor_profiles` - Extraction cache
- `api_keys` - Client authentication

## 🚀 API Endpoints

### Public (No Auth)
- `GET /health` - Health check
- `GET /pages/{slug}` - Public HTML page
- `GET /` - API info

### Protected (Requires Bearer Token)
- `POST /api/v1/pages/generate` - Queue generation
- `GET /api/v1/pages/status/{job_id}` - Poll progress
- `GET /api/v1/pages/{external_id}` - Fetch page JSON
- `GET /api/v1/pages` - List pages
- `GET /api/v1/pages/summary` - Statistics
- `PATCH /api/v1/pages/{external_id}` - Update status
- `DELETE /api/v1/pages/{external_id}` - Delete page

## 📖 Detailed References

### For Developers Working on the Code

1. **API Development**
   - See [app/routers/](app/routers/) for endpoint code
   - See [ARCHITECTURE.md](ARCHITECTURE.md) → "API Endpoints" section

2. **Database Work**
   - See [database/migrations/](database/migrations/) for schema
   - See [app/models.py](app/models.py) for ORM definitions
   - See [app/services/](app/services/) for CRUD operations

3. **CrewAI Pipeline**
   - See [crewai_service/README.md](crewai_service/README.md) for overview
   - See [pipeline/](pipeline/) for crew implementations
   - See [tools/](tools/) for tool definitions

4. **Testing**
   - See [tests/test_api.py](tests/test_api.py) for test examples
   - Run: `pytest tests/test_api.py -v`

### For DevOps/Deployment

1. **Configuration**
   - See [ARCHITECTURE.md](ARCHITECTURE.md) → "Configuration" section
   - See `.env.example` for all available variables

2. **Database Setup**
   - See [database/migrations/](database/migrations/)
   - Run migrations via `python -c "from app.database import init_db; init_db()"`

3. **Docker**
   - See [Dockerfile](Dockerfile) for containerization
   - Environment variables passed at runtime

### For SBSS Integration (Week 4)

- See [WEEK1-4_SUMMARY.md](WEEK1-4_SUMMARY.md) → "Next Steps (Week 4: SBSS Integration)"
- See [ARCHITECTURE.md](ARCHITECTURE.md) → "Integration with SBSS"

## ✅ Verification Checklist

Before deployment, verify:

- [ ] Environment variables configured (`.env`)
- [ ] PostgreSQL running and accessible
- [ ] Database migrations applied (`init_db()`)
- [ ] Tests passing (`pytest tests/test_api.py -v`)
- [ ] CrewAI loading (`python test_crewai_validation.py`)
- [ ] Server starting (`uvicorn app.main:app`)
- [ ] Health check responding (`curl http://localhost:8000/health`)
- [ ] Generate endpoint working (test curl request)

## 🆘 Troubleshooting

### Common Issues

**Database connection failed**
→ See [QUICK_START.md](QUICK_START.md) → "Troubleshooting"

**CrewAI won't load**
→ Run `python test_crewai_validation.py` to diagnose
→ See [ARCHITECTURE.md](ARCHITECTURE.md) → "Troubleshooting"

**Tests failing**
→ Ensure `.env.test` is loaded
→ Use `DRY_RUN=true pytest tests/test_api.py`

**API returns 403**
→ Check Authorization header format
→ Verify `PAGEFORGE_API_KEY` matches

See full troubleshooting in [QUICK_START.md](QUICK_START.md) or [ARCHITECTURE.md](ARCHITECTURE.md).

## 📞 Support

- **Technical Questions**: See [ARCHITECTURE.md](ARCHITECTURE.md)
- **Setup Issues**: See [QUICK_START.md](QUICK_START.md)
- **Development**: See file-specific code comments
- **History**: See [WEEK1-4_SUMMARY.md](WEEK1-4_SUMMARY.md)

## 🎯 Next Steps

1. **First time?** → [QUICK_START.md](QUICK_START.md)
2. **Want to understand?** → [WEEK1-4_SUMMARY.md](WEEK1-4_SUMMARY.md) then [ARCHITECTURE.md](ARCHITECTURE.md)
3. **Ready to integrate with SBSS?** → [WEEK1-4_SUMMARY.md](WEEK1-4_SUMMARY.md) → "Week 4 SBSS Integration"
4. **Need to deploy?** → [ARCHITECTURE.md](ARCHITECTURE.md) → "Deployment"

---

**PageForge is production-ready.** All documentation, code, tests, and deployment materials are complete. No additional work needed before SBSS integration.
