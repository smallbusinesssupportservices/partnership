# PageForge

AI-powered landing page generation service for small businesses.

**Status**: ✅ Production-ready (Week 1-4 complete, 30+ tests passing)

---

## Quick Links

- **👉 Start Here**: [docs/START_HERE.md](docs/START_HERE.md) — Choose your path
- **📖 Documentation**: [docs/](docs/) — All guides and references
- **🐳 Docker Guide**: [docs/DOCKER_BASICS.md](docs/DOCKER_BASICS.md) — Learn Docker
- **🚀 Deployment**: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Go to production
- **🔗 SBSS Integration**: [integration/SBSS_INTEGRATION_GUIDE.md](integration/SBSS_INTEGRATION_GUIDE.md)

---

## What is PageForge?

PageForge is a standalone FastAPI service that generates professional landing pages using AI:

1. **Competitor Analysis** — Extract website content and best practices
2. **Industry Insights** — Analyze competitive patterns
3. **Page Generation** — Create multiple variants with different tones
4. **Smart Selection** — Pick the best variant based on data
5. **HTML Rendering** — Serve beautiful, SEO-optimized pages

**Tech Stack**: FastAPI • Python 3.11 • PostgreSQL • CrewAI • OpenAI GPT-4

---

## Getting Started

### Option 1: Beginner (Never used Docker)
```bash
# 1. Read the intro
cat docs/START_HERE.md

# 2. Follow setup guide
cat docs/DOCKER_BASICS.md

# 3. Setup locally
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

### Option 2: Quick Setup (Already moved to standalone)
```bash
cd ~/Projects/PageForge
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### Option 3: Production Docker
```bash
# Build and run with Docker
docker build -t pageforge:latest .
docker run -p 8000:8000 pageforge:latest

# Or use Docker Compose
docker-compose up -d
```

---

## Documentation

All documentation is organized in the `docs/` directory:

| File | Purpose |
|------|---------|
| [docs/START_HERE.md](docs/START_HERE.md) | **Entry point** — Choose your setup path |
| [docs/DOCKER_BASICS.md](docs/DOCKER_BASICS.md) | Docker fundamentals + production setup |
| [docs/MOVE_AND_SETUP_GUIDE.md](docs/MOVE_AND_SETUP_GUIDE.md) | Moving from SBSS to standalone |
| [docs/QUICK_START.md](docs/QUICK_START.md) | 5-minute fast setup |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System design & API reference |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Production deployment (AWS, Heroku, GCP) |
| [docs/STANDALONE_CHECKLIST.md](docs/STANDALONE_CHECKLIST.md) | Setup verification checklist |
| [docs/WEEK1-4_SUMMARY.md](docs/WEEK1-4_SUMMARY.md) | What was built (development status) |

---

## Directory Structure

```
PageForge/
├── docs/                          # 📖 All documentation
│   ├── START_HERE.md             # Entry point
│   ├── DOCKER_BASICS.md          # Docker guide
│   ├── DEPLOYMENT.md             # Production guide
│   └── ... (11 other guides)
├── app/                          # 🚀 FastAPI application
│   ├── main.py                   # FastAPI app
│   ├── routers/                  # API endpoints
│   ├── services/                 # Database & business logic
│   ├── models.py                 # ORM models
│   └── templates/                # Jinja2 HTML renderer
├── pipeline/                     # 🤖 CrewAI pipeline
│   ├── competitor_profile_collector_crew.py
│   ├── website_extraction_crew_module.py
│   ├── industry_analysis_crew_module.py
│   └── landing_page_crew.py
├── tools/                        # 🔧 CrewAI tools (13 total)
│   ├── generate_landing_page_tool.py
│   ├── dom_section_extractor.py
│   ├── pexels_photo_tool.py
│   └── ... (10 other tools)
├── config/                       # ⚙️ YAML agent/task configs
├── database/                     # 🗄️ PostgreSQL migrations
│   └── migrations/               # 5 SQL migration files
├── tests/                        # ✅ Test suite (30+ tests)
├── integration/                  # 🔗 SBSS integration layer
│   ├── PageForgeClient.php       # REST API wrapper
│   ├── generate-flagged-pages.php # Batch cron job
│   ├── pageforge-callback.php    # Webhook handler
│   └── SBSS_INTEGRATION_GUIDE.md  # Integration walkthrough
├── Dockerfile                    # 🐳 Docker image
├── docker-compose.yml            # 🐳 Multi-service setup
├── requirements.txt              # 📦 Python dependencies
├── .env.example                  # 📝 Environment template
└── README.md                      # ← You are here
```

---

## API Quick Reference

### Health Check
```bash
curl http://localhost:8000/health
```

### Generate Page
```bash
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
```

### Check Status
```bash
curl http://localhost:8000/api/v1/pages/status/pf_a1b2c3d4
```

### View Page
```bash
curl http://localhost:8000/api/v1/pages/BLDG-2024-001
```

### Public HTML
```bash
curl http://localhost:8000/pages/pro-hvac-co
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for full API reference.

---

## Key Features

✅ **3-Stage Pipeline**
- Competitor website extraction
- Industry analysis & pattern detection
- Landing page generation with CrewAI

✅ **Production-Ready**
- Automatic restarts on crash
- Health checks & monitoring
- Persistent logging & database storage
- Resource limits & scaling support

✅ **Easy Integration**
- REST API with bearer token auth
- Webhook callbacks for async jobs
- Batch processing via cron
- Feature-flagged SBSS integration

✅ **Flexible Deployment**
- Local development
- Docker containers
- Docker Compose (app + database)
- AWS EC2 + RDS
- Heroku
- Google Cloud Run

---

## Installation

### Prerequisites
- Python 3.11+
- PostgreSQL 13+
- Docker & Docker Compose (optional, for containerization)

### Local Setup
```bash
# Clone/move to standalone
cd ~/Projects/PageForge

# Create virtual environment
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your settings

# Initialize database
python -c "from app.database import init_db; init_db()"

# Start server
uvicorn app.main:app --reload
```

### Docker Setup
```bash
# Build image
docker build -t pageforge:latest .

# Run container
docker run -p 8000:8000 pageforge:latest

# Or with Docker Compose
docker-compose up -d
```

See [docs/DOCKER_BASICS.md](docs/DOCKER_BASICS.md) for complete Docker guide.

---

## Testing

```bash
# Run all tests
pytest tests/ -v

# Run specific test
pytest tests/test_api.py::test_health -v

# With coverage
pytest tests/ --cov=app --cov=pipeline
```

30+ test cases covering API endpoints, database, and pipeline.

---

## Development

### Project Structure
- `app/` — FastAPI application and API endpoints
- `pipeline/` — CrewAI orchestration and crews
- `tools/` — CrewAI tools for AI agents
- `config/` — YAML configurations for agents/tasks
- `database/` — PostgreSQL migrations
- `tests/` — Test suite
- `integration/` — SBSS integration files
- `docs/` — All documentation

### Code Style
- Python: Black formatter, Flake8 linting
- SQL: Standard PostgreSQL
- YAML: 2-space indentation

### Key Files
- [app/main.py](app/main.py) — FastAPI app factory
- [app/routers/generate.py](app/routers/generate.py) — Job generation endpoint
- [pipeline/landing_page_crew.py](pipeline/landing_page_crew.py) — Main pipeline orchestrator
- [Dockerfile](Dockerfile) — Container image definition

---

## Database

### Migrations
Run migrations automatically on startup or manually:
```bash
python -c "from app.database import init_db; init_db()"
```

### Schema
- `generation_jobs` — Pipeline execution state
- `landing_pages` — Generated page content (JSON)
- `trade_templates` — Cached industry insights
- `competitor_profiles` — Extracted competitor data
- `api_keys` — API authentication

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for full schema details.

---

## Deployment

### Development
```bash
uvicorn app.main:app --reload
```

### Production (Docker)
```bash
docker-compose up -d
docker-compose logs -f
```

### Cloud Platforms
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for:
- AWS EC2 + RDS
- Heroku
- Google Cloud Run
- Docker Swarm

---

## SBSS Integration

To connect PageForge with SBSS:

1. Copy integration files to SBSS
2. Configure environment variables
3. Feature-flag the switch
4. Test end-to-end

See [integration/SBSS_INTEGRATION_GUIDE.md](integration/SBSS_INTEGRATION_GUIDE.md) for complete walkthrough.

---

## Environment Variables

**Required:**
- `DATABASE_URL` — PostgreSQL connection string
- `PAGEFORGE_API_KEY` — API authentication key
- `OPENAI_API_KEY` — OpenAI API key

**Optional:**
- `PIXELS_IMAGE_API` — Pexels API key (for stock photos)
- `GOOGLE_PLACES_API` — Google Places API (fallback)

See `.env.example` for all available options.

---

## Troubleshooting

### Docker Issues
- See [docs/DOCKER_BASICS.md](docs/DOCKER_BASICS.md) → "Troubleshooting"

### Database Connection
- Verify `DATABASE_URL` in `.env`
- Ensure PostgreSQL is running
- Check network connectivity

### API Errors
- See logs: `docker-compose logs pageforge`
- Check authentication header format
- Verify API key is valid

### CrewAI Errors
- Run `python test_crewai_validation.py`
- Check YAML config paths (must be absolute)
- Verify OpenAI API key works

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for more troubleshooting.

---

## Support

- **Documentation**: [docs/](docs/)
- **Quick Start**: [docs/START_HERE.md](docs/START_HERE.md)
- **Docker Help**: [docs/DOCKER_BASICS.md](docs/DOCKER_BASICS.md)
- **Deployment**: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

---

## License

Internal use only.

---

## Next Steps

1. **Read**: [docs/START_HERE.md](docs/START_HERE.md) (5 minutes)
2. **Choose your path**: Local dev, Docker, or cloud deployment
3. **Follow the guide**: Each path has step-by-step instructions
4. **Test**: Run `pytest tests/ -v`
5. **Deploy**: Use [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

**Let's build amazing landing pages!** 🚀
