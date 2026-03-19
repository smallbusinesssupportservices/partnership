# PageForge Standalone Setup Checklist

Use this checklist when moving PageForge out of SBSS to ensure nothing is missed.

## Pre-Move Verification

- [ ] You have read [MOVE_AND_SETUP_GUIDE.md](MOVE_AND_SETUP_GUIDE.md)
- [ ] You understand PageForge is currently at: `/Users/workcomputer/Projects/SBSS/PageForge/`
- [ ] Target location is: `/Users/workcomputer/Projects/PageForge/`
- [ ] You have Git installed and configured
- [ ] You have Python 3.11+ installed
- [ ] You have PostgreSQL installed and running

---

## Step 1: Create Standalone Directory

- [ ] Created `/Users/workcomputer/Projects/PageForge/` directory
- [ ] Initialized git repo: `git init`
- [ ] Configured git user: `git config user.name` and `git config user.email`

---

## Step 2: Copy All Files

### Main Code Directories
- [ ] `app/` directory copied
- [ ] `pipeline/` directory copied
- [ ] `tools/` directory copied
- [ ] `config/` directory copied
- [ ] `crewai_service/` directory copied
- [ ] `database/` directory copied (with all migrations)
- [ ] `tests/` directory copied

### Integration & Support
- [ ] `integration/` directory copied
- [ ] `migrations/` directory copied (if separate)

### Documentation
- [ ] `START_HERE.md` copied
- [ ] `README.md` copied
- [ ] `QUICK_START.md` copied
- [ ] `ARCHITECTURE.md` copied
- [ ] `DEPLOYMENT.md` copied
- [ ] `WEEK1-4_SUMMARY.md` copied
- [ ] `WEEK_1_SETUP.md` copied
- [ ] `WEEK_2_COMPLETE.md` copied
- [ ] `INDEX.md` copied
- [ ] `MOVE_AND_SETUP_GUIDE.md` copied
- [ ] `DIRECTORY_STRUCTURE.txt` copied

### Configuration Files
- [ ] `requirements.txt` copied
- [ ] `.env.example` copied
- [ ] `.env.test` copied
- [ ] `Dockerfile` copied
- [ ] `.dockerignore` copied
- [ ] `.gitignore` copied

### Test Files
- [ ] `test_crewai_validation.py` copied

### Verification
- [ ] Listed directory with `ls -la` and verified all items present
- [ ] No `.pyc` files or `__pycache__` directories
- [ ] No `.env` (only `.env.example` and `.env.test`)

---

## Step 3: Initialize Git Repository

- [ ] `.gitignore` file is in place (copied from SBSS)
- [ ] `.dockerignore` file is in place (copied from SBSS)
- [ ] Ran `git add -A`
- [ ] Created initial commit: `git commit -m "Initial PageForge standalone repository..."`
- [ ] Verified commit with `git log --oneline` (should show 1 commit)

---

## Step 4: Set Up Python Environment

- [ ] Changed to `/Users/workcomputer/Projects/PageForge/`
- [ ] Created venv: `python3 -m venv venv`
- [ ] Activated venv: `source venv/bin/activate`
- [ ] Verified Python version: `python --version` (should be 3.10+)
- [ ] Upgraded pip: `pip install --upgrade pip`
- [ ] Installed requirements: `pip install -r requirements.txt`

### Verify Installations
- [ ] CrewAI installed: `python -c "import crewai; print(crewai.__version__)"`
- [ ] FastAPI installed: `python -c "import fastapi; print(fastapi.__version__)"`
- [ ] SQLAlchemy installed: `python -c "import sqlalchemy; print(sqlalchemy.__version__)"`
- [ ] Pydantic installed: `python -c "import pydantic; print(pydantic.__version__)"`

---

## Step 5: Set Up PostgreSQL Database

### Create Databases
- [ ] Created main database: `createdb pageforge`
- [ ] Created test database: `createdb pageforge_test`
- [ ] Created database user: `CREATE USER pageforge_user WITH PASSWORD 'secure_password'`
- [ ] Granted privileges: `GRANT ALL PRIVILEGES ON DATABASE pageforge TO pageforge_user`
- [ ] Granted test privileges: `GRANT ALL PRIVILEGES ON DATABASE pageforge_test TO pageforge_user`

### Create Tables
- [ ] Ran migration 001_create_generation_jobs.sql
- [ ] Ran migration 002_create_landing_pages.sql
- [ ] Ran migration 003_create_trade_templates.sql
- [ ] Ran migration 004_create_competitor_profiles.sql
- [ ] Ran migration 005_create_api_keys.sql

Or used Python: `python -c "from app.database import init_db; init_db()"`

### Verify Tables
```bash
psql -U pageforge_user -d pageforge -c "\dt"
```
- [ ] generation_jobs table exists
- [ ] landing_pages table exists
- [ ] trade_templates table exists
- [ ] competitor_profiles table exists
- [ ] api_keys table exists

---

## Step 6: Configure Environment

### Create .env File
- [ ] Copied `.env.example` to `.env`: `cp .env.example .env`
- [ ] Edited `.env` with your values

### Required Environment Variables
- [ ] `DATABASE_URL=postgresql://pageforge_user:password@localhost:5432/pageforge`
- [ ] `PAGEFORGE_API_KEY=sk-pf-your-key-here`
- [ ] `OPENAI_API_KEY=sk-proj-your-key-here`
- [ ] `PIXELS_IMAGE_API=your-pexels-key`
- [ ] `APP_ENV=development` or `production`

### Optional Environment Variables
- [ ] `GOOGLE_PLACES_API` (optional, for competitor discovery fallback)
- [ ] `DRY_RUN=true` (for testing without API costs)
- [ ] `CREW_MEMBER_DRY_RUN=true` (for testing without real writes)

### Test Environment
- [ ] Created or verified `.env.test` exists
- [ ] `.env.test` has `DRY_RUN=true` for zero-cost testing
- [ ] `.env.test` has test database URL: `pageforge_test`

---

## Step 7: Verify CrewAI Setup

- [ ] Ran `python test_crewai_validation.py`
- [ ] All 4 crews validated successfully:
  - [ ] WebsiteExtractionCrew ✓
  - [ ] IndustryAnalysisCrew ✓
  - [ ] CompetitorProfileCollectorCrew ✓
  - [ ] LandingPageCrewMember ✓

---

## Step 8: Start Development Server

- [ ] Activated venv: `source venv/bin/activate`
- [ ] Changed to PageForge directory: `cd /Users/workcomputer/Projects/PageForge`
- [ ] Started server: `uvicorn app.main:app --reload`
- [ ] Server is running on: `http://localhost:8000`

---

## Step 9: Test API Endpoints

### Health Check
```bash
curl http://localhost:8000/health
```
- [ ] Returns 200 OK
- [ ] Response includes: `{"status": "ok", ...}`

### Authentication Test
```bash
curl http://localhost:8000/health \
  -H "Authorization: Bearer your-pageforge-api-key"
```
- [ ] Returns 200 OK with auth header
- [ ] Returns 401 Unauthorized without auth header (for protected endpoints)

### Page Generation
```bash
curl -X POST http://localhost:8000/api/v1/pages/generate \
  -H "Authorization: Bearer your-key" \
  -H "Content-Type: application/json" \
  -d '{...brief JSON...}'
```
- [ ] Returns 202 Accepted
- [ ] Response includes `job_id`

### List Pages
```bash
curl http://localhost:8000/api/v1/pages
```
- [ ] Returns 200 OK with pages list (may be empty initially)

### HTML Renderer
```bash
curl http://localhost:8000/pages/test-slug
```
- [ ] Returns 200 OK
- [ ] Response is HTML content

---

## Step 10: Run Test Suite

### Full Test Suite
```bash
pytest tests/ -v
```
- [ ] All tests pass (30+ test cases)
- [ ] No import errors
- [ ] No database errors
- [ ] Coverage > 80% (optional)

### Specific Tests
- [ ] API health tests pass
- [ ] Authentication tests pass
- [ ] Database tests pass
- [ ] CrewAI validation passes

---

## Step 11: Docker Setup (Optional)

- [ ] `Dockerfile` exists and is valid
- [ ] `.dockerignore` exists
- [ ] Can build image: `docker build -t pageforge:latest .`
- [ ] Can run container: `docker run -p 8000:8000 pageforge:latest`
- [ ] Container health check passes

---

## Step 12: Verify File Structure

```
/Users/workcomputer/Projects/PageForge/
├── app/
│   ├── __init__.py
│   ├── config.py
│   ├── database.py
│   ├── models.py
│   ├── auth.py
│   ├── main.py
│   ├── routers/
│   │   ├── generate.py
│   │   ├── status.py
│   │   ├── pages.py
│   │   └── renderer.py
│   ├── services/
│   │   ├── job_manager.py
│   │   └── page_manager.py
│   └── templates/
│       └── landing_page.html
├── pipeline/
│   ├── competitor_profile_collector_crew.py
│   ├── website_extraction_crew_module.py
│   ├── industry_analysis_crew_module.py
│   └── landing_page_crew.py
├── tools/
│   ├── base_tool.py
│   ├── generate_landing_page_tool.py
│   ├── select_best_variant_tool.py
│   ├── synthesize_patterns_tool.py
│   ├── pexels_photo_tool.py
│   └── [11 other tools]
├── config/
│   ├── website_extraction_agents.yaml
│   ├── website_extraction_proper_tasks.yaml
│   ├── industry_analysis_agents.yaml
│   ├── industry_analysis_tasks.yaml
│   └── [more config files]
├── database/
│   ├── migrations/
│   │   ├── 001_create_generation_jobs.sql
│   │   ├── 002_create_landing_pages.sql
│   │   ├── 003_create_trade_templates.sql
│   │   ├── 004_create_competitor_profiles.sql
│   │   └── 005_create_api_keys.sql
├── tests/
│   ├── test_api.py
│   ├── conftest.py
│   └── __init__.py
├── integration/
│   ├── PageForgeClient.php
│   ├── generate-flagged-pages.php
│   ├── pageforge-callback.php
│   ├── migration-add-pageforge-columns.sql
│   ├── SBSS_INTEGRATION_GUIDE.md
│   └── README.md
├── START_HERE.md
├── README.md
├── QUICK_START.md
├── ARCHITECTURE.md
├── DEPLOYMENT.md
├── MOVE_AND_SETUP_GUIDE.md
├── WEEK1-4_SUMMARY.md
├── requirements.txt
├── .env.example
├── .env.test
├── .gitignore
├── .dockerignore
├── Dockerfile
├── test_crewai_validation.py
└── .git/
```

All directories present? - [ ] Yes

---

## Step 13: Make First Git Commits

- [ ] Review changes: `git status`
- [ ] Stage changes: `git add -A` (already done in Step 3)
- [ ] Verify initial commit: `git log --oneline`
- [ ] Ready for: `git remote add origin https://...`
- [ ] Ready for: `git push origin main`

---

## Step 14: Documentation Review

- [ ] Read `START_HERE.md` (entry point guide)
- [ ] Understand `ARCHITECTURE.md` (system design)
- [ ] Review `QUICK_START.md` (quick reference)
- [ ] Know where to find `DEPLOYMENT.md` (for production)
- [ ] Understand `integration/` folder (SBSS integration)

---

## Step 15: Ready for Production?

Before deploying to production, verify:

- [ ] All tests pass: `pytest tests/ -v`
- [ ] Server can start without errors: `uvicorn app.main:app`
- [ ] Database is backed up
- [ ] Environment variables are correct
- [ ] API keys are secure and not in .env file (use .env.example)
- [ ] .env file is in `.gitignore` (not committed)
- [ ] HTTPS will be enabled (SSL/TLS certificate)
- [ ] Monitoring is configured
- [ ] Error logging is configured

---

## Final Verification

Run this command to verify everything is working:

```bash
#!/bin/bash

cd /Users/workcomputer/Projects/PageForge

# Verify directories
echo "✓ Checking directories..."
dirs=(app pipeline tools config database tests integration)
for dir in "${dirs[@]}"; do
  [ -d "$dir" ] && echo "  ✓ $dir/" || echo "  ✗ $dir/ MISSING"
done

# Verify key files
echo -e "\n✓ Checking key files..."
files=(README.md requirements.txt Dockerfile .gitignore)
for file in "${files[@]}"; do
  [ -f "$file" ] && echo "  ✓ $file" || echo "  ✗ $file MISSING"
done

# Verify Python setup
echo -e "\n✓ Checking Python setup..."
source venv/bin/activate
python -c "import crewai, fastapi, sqlalchemy; print('  ✓ All dependencies installed')" 2>/dev/null || echo "  ✗ Missing dependencies - run: pip install -r requirements.txt"

# Verify database
echo -e "\n✓ Checking database..."
psql -U pageforge_user -d pageforge -c "\dt" > /dev/null 2>&1 && echo "  ✓ Database tables exist" || echo "  ✗ Database not configured"

# Verify CrewAI
echo -e "\n✓ Checking CrewAI..."
python test_crewai_validation.py > /dev/null 2>&1 && echo "  ✓ CrewAI crews validated" || echo "  ✗ CrewAI validation failed"

echo -e "\n✅ Setup verification complete!"
```

---

## Common Issues & Solutions

| Issue | Solution |
|-------|----------|
| `ImportError: No module named 'crewai'` | Run `pip install -r requirements.txt` |
| `Database connection refused` | Ensure PostgreSQL is running and .env has correct DATABASE_URL |
| `Cannot find config/file.yaml` | Ensure you're running from PageForge root directory: `cd /Users/workcomputer/Projects/PageForge` |
| `401 Unauthorized` | Verify PAGEFORGE_API_KEY is set in .env and matches in Authorization header |
| `CrewAI crews fail to load` | Run `python test_crewai_validation.py` to debug specific crew issue |

---

## What's Next?

Once setup is complete:

1. **Read START_HERE.md** for next steps
2. **Choose deployment path**: Development, Docker, or Production
3. **Integrate with SBSS** (optional): Follow `integration/SBSS_INTEGRATION_GUIDE.md`
4. **Set up monitoring** (production): See `DEPLOYMENT.md`
5. **Configure CI/CD** (production): Add GitHub Actions or similar

---

## Need Help?

- **Setup issues?** Check [MOVE_AND_SETUP_GUIDE.md](MOVE_AND_SETUP_GUIDE.md)
- **API reference?** See [ARCHITECTURE.md](ARCHITECTURE.md) → API Endpoints section
- **Deployment?** Follow [DEPLOYMENT.md](DEPLOYMENT.md)
- **Integration?** See [integration/SBSS_INTEGRATION_GUIDE.md](integration/SBSS_INTEGRATION_GUIDE.md)
- **Quick ref?** See [QUICK_START.md](QUICK_START.md)

✅ **All set!** PageForge is ready to generate amazing landing pages.
