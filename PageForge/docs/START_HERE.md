# PageForge — Start Here

Welcome to PageForge! This file guides you through the complete setup and usage of the standalone landing page generation service.

## What is PageForge?

PageForge is a **standalone FastAPI service** that generates AI-powered landing pages for small businesses. It:
- Analyzes competitor websites
- Extracts industry patterns and best practices
- Generates multiple landing page variants with CrewAI
- Selects the best variant based on competitive positioning
- Renders beautiful HTML pages with trade-specific colors and stock photos

**Status**: Production-ready ✅ (Week 1-4 complete, all 30+ tests passing)

---

## Getting Started: Choose Your Path

### 🚀 I Want to Move PageForge Out of SBSS

**Follow this guide**: [MOVE_AND_SETUP_GUIDE.md](MOVE_AND_SETUP_GUIDE.md)

This is the comprehensive guide that covers:
1. Moving PageForge from SBSS to standalone directory
2. Git initialization
3. Python virtual environment setup
4. PostgreSQL database creation
5. Environment configuration
6. API testing with curl examples
7. Full test suite execution
8. Docker setup

**Time**: ~30 minutes

---

### 💻 I Have Already Moved PageForge to Standalone

**Quick setup**: [QUICK_START.md](QUICK_START.md)

5-minute guide with:
- Python environment setup
- Database initialization
- Starting the server
- Testing one API endpoint

**Time**: ~5 minutes

---

### 🏗️ I Need to Deploy PageForge to Production

**Full deployment guide**: [DEPLOYMENT.md](DEPLOYMENT.md)

Covers all deployment options:
- Local development with Systemd
- Docker with Docker Compose
- AWS EC2 + RDS
- Heroku
- Google Cloud Run
- Nginx reverse proxy
- SSL/TLS setup
- Monitoring and logging
- Performance scaling

**Pick your deployment**: ~1 hour depending on platform

---

### 📚 I Want to Understand the Architecture

**Technical deep dive**: [ARCHITECTURE.md](ARCHITECTURE.md)

Covers:
- System design and data flow
- Database schema (generation_jobs, landing_pages, trade_templates, etc.)
- API endpoints (full reference)
- CrewAI pipeline (3 stages)
- Authentication and authorization
- Error handling
- Production considerations

**Time**: 30-45 minutes to read through

---

### 📊 What's Been Built (Status Summary)

**Week-by-week breakdown**: [WEEK1-4_SUMMARY.md](WEEK1-4_SUMMARY.md)

Detailed summary:
- Week 1: Core infrastructure (config, database, models, auth)
- Week 2: FastAPI app + routers + database CRUD
- Week 3: Page retrieval, HTML renderer, full pipeline
- Week 4: SBSS integration (PHP client, batch cron, webhook handler)
- Statistics: 15 Python files, 5 PHP files, 30+ test cases, 1300+ lines of documentation

---

### 🔗 I Need to Integrate PageForge with SBSS

**Integration guide**: [integration/SBSS_INTEGRATION_GUIDE.md](integration/SBSS_INTEGRATION_GUIDE.md)

Covers:
- Installing PageForgeClient.php in SBSS
- Feature-flagged switch in business-offering.php
- Batch processing with cron job
- Webhook callback handler
- Database migration for SBSS
- Week 4 deployment checklist

**Time**: ~2 hours including testing

---

### 🧪 I Want to Run Tests

**Test API endpoints**:

```bash
# Health check
curl http://localhost:8000/health

# Generate a page (requires authentication)
curl -X POST http://localhost:8000/api/v1/pages/generate \
  -H "Authorization: Bearer sk-pf-your-key" \
  -H "Content-Type: application/json" \
  -d '{
    "external_id": "BLDG-2024-001",
    "business_name": "Pro HVAC",
    "trade": "HVAC",
    "business_address": "123 Main St, Denver, CO",
    "gmb_rating": 4.8,
    "gmb_review_count": 47,
    "competitors": [{"name": "Cool Air", "website": "coolairdenver.com"}]
  }'

# Check status
curl http://localhost:8000/api/v1/pages/status/{job_id}

# Get page
curl http://localhost:8000/api/v1/pages/{external_id}

# View rendered HTML
open http://localhost:8000/pages/{slug}
```

**Run full test suite**:

```bash
# Activate venv
source venv/bin/activate

# Run all tests (30+ test cases)
pytest tests/ -v

# Run specific test
pytest tests/test_api.py::test_health -v

# Run with coverage
pytest tests/ --cov=app --cov=pipeline --cov=tools
```

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                         FastAPI App                          │
│  (app/main.py, app/routers/)                                │
│  ├─ POST /api/v1/pages/generate      Queue pipeline job      │
│  ├─ GET /api/v1/pages/status/{id}    Poll progress           │
│  ├─ GET /api/v1/pages/{external_id}  Fetch JSON result       │
│  ├─ PATCH /api/v1/pages/{id}         Update page             │
│  ├─ DELETE /api/v1/pages/{id}        Delete page             │
│  └─ GET /pages/{slug}                 Public HTML (no auth)   │
└─────────────────────────────────────────────────────────────┘
                              │
                    ┌─────────┴──────────┐
                    │                    │
          ┌─────────▼──────────┐   ┌────▼──────────────────┐
          │   PostgreSQL DB    │   │ CrewAI Pipeline       │
          │                    │   │ (pipeline/*.py)       │
          │ generation_jobs    │   │                       │
          │ landing_pages      │   │ Stage 1: Competitor   │
          │ trade_templates    │   │   extraction          │
          │ competitor_profiles│   │                       │
          │ api_keys           │   │ Stage 2: Industry     │
          │                    │   │   analysis            │
          │                    │   │                       │
          │                    │   │ Stage 3: Landing      │
          │                    │   │   page generation     │
          └────────────────────┘   └───────────────────────┘
                                            │
                                  ┌─────────▴──────────┐
                                  │                    │
                            ┌──────▼────────┐   ┌────▼──────────┐
                            │ CrewAI Tools  │   │ OpenAI API    │
                            │ (tools/*.py)  │   │               │
                            │               │   │ GPT-4 models  │
                            │ DOM parser    │   │ for content   │
                            │ Sitemap       │   │ generation    │
                            │ CSS analyzer  │   │               │
                            │ Pexels API    │   │ Vision for    │
                            │               │   │ image analysis│
                            └───────────────┘   └───────────────┘
```

---

## Key Concepts

### Business Brief
Input JSON sent to PageForge to start page generation:
```json
{
  "external_id": "BLDG-2024-001",
  "business_name": "Pro HVAC",
  "trade": "HVAC",
  "business_address": "123 Main St, Denver, CO",
  "gmb_rating": 4.8,
  "gmb_review_count": 47,
  "competitors": [
    {"name": "Cool Air", "website": "coolairdenver.com"}
  ],
  "callback_url": "https://sbss.example.com/api/pageforge/callback"
}
```

### Generation Job
Tracks pipeline execution with status: `queued` → `running` → `completed`|`failed`

```
job_id: pf_a1b2c3d4
external_id: BLDG-2024-001
status: running
stage: generating_variants
progress_pct: 75
```

### Landing Page Result
Final output: JSON with all content, plus rendered HTML

```
{
  "id": 1,
  "external_id": "BLDG-2024-001",
  "business_name": "Pro HVAC",
  "slug": "pro-hvac-co",
  "hero": { "headline": "...", "subheading": "..." },
  "services": [{ "name": "...", "description": "..." }],
  "design": { "primary_color": "#0066cc", "secondary_color": "#ff6600", ... },
  "seo": { "title": "...", "description": "..." },
  "photo_urls": ["https://...", ...],
  ...
}
```

---

## Common Tasks

### Generate a Page Manually
```bash
curl -X POST http://localhost:8000/api/v1/pages/generate \
  -H "Authorization: Bearer sk-pf-your-key" \
  -H "Content-Type: application/json" \
  -d '{...brief JSON...}'

# Returns: {"job_id": "pf_a1b2c3d4"}
```

### Poll Job Status
```bash
curl http://localhost:8000/api/v1/pages/status/pf_a1b2c3d4

# Returns progress, stage, status
```

### Integrate with SBSS
1. Copy `integration/PageForgeClient.php` to SBSS `_lib/Services/`
2. Add `PAGEFORGE_URL` and `PAGEFORGE_API_KEY` to SBSS `.env`
3. Update `api/admin/business-offering.php` to use PageForgeClient
4. Test end-to-end

See [integration/SBSS_INTEGRATION_GUIDE.md](integration/SBSS_INTEGRATION_GUIDE.md) for complete steps.

### Deploy to Production
Follow [DEPLOYMENT.md](DEPLOYMENT.md) for your platform (AWS, Heroku, Google Cloud, Docker, etc.)

---

## File Reference

| File/Directory | Purpose | When to Use |
|---|---|---|
| [README.md](README.md) | Overview and quick start | First time setup |
| [MOVE_AND_SETUP_GUIDE.md](MOVE_AND_SETUP_GUIDE.md) | Moving PageForge to standalone | Initial setup |
| [QUICK_START.md](QUICK_START.md) | 5-minute quick setup | After moving to standalone |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System design reference | Understanding design |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Production deployment | Going to production |
| [DOCKER_BASICS.md](DOCKER_BASICS.md) | Docker beginner's guide | Learning Docker from scratch |
| [WEEK1-4_SUMMARY.md](WEEK1-4_SUMMARY.md) | Development status | Understanding what's built |
| [integration/SBSS_INTEGRATION_GUIDE.md](integration/SBSS_INTEGRATION_GUIDE.md) | SBSS integration | Connecting SBSS to PageForge |
| [integration/README.md](integration/README.md) | Integration overview | Integration reference |
| `.env.example` | Environment template | Configuration |
| `requirements.txt` | Python dependencies | Python setup |
| `Dockerfile` | Container image | Docker deployment |
| `docker-compose.yml` | Container orchestration | Local Docker setup |

---

## Support & Resources

### Check These First
1. **Is the server running?** `curl http://localhost:8000/health`
2. **Is the database connected?** Check logs: `tail -f logs/*.log`
3. **Is the API key valid?** `curl -H "Authorization: Bearer your-key" http://localhost:8000/health`
4. **Did you activate the venv?** `source venv/bin/activate`

### Troubleshooting
- **Import errors**: Run `pip install -r requirements.txt` again
- **Database connection failed**: Check DATABASE_URL in .env
- **API returns 401**: Verify API key header: `Authorization: Bearer sk-pf-...`
- **CrewAI errors**: Run `python test_crewai_validation.py` to debug crews

### Documentation
- Technical architecture: [ARCHITECTURE.md](ARCHITECTURE.md)
- API reference: See `app/routers/*.py` for endpoint details
- Database schema: See `database/migrations/*.sql`
- Testing: `pytest tests/ -v` runs full suite

### Contact
- Email: support@pageforge.io
- GitHub Issues: https://github.com/your-org/pageforge/issues
- Slack: #pageforge channel

---

## Next Steps

1. **Choose your setup path** (move, quick start, or deploy)
2. **Follow the relevant guide**
3. **Run the tests** to verify everything works
4. **Integrate with SBSS** if needed
5. **Deploy to production** when ready

**Good luck!** PageForge is production-ready and waiting for you. 🚀
