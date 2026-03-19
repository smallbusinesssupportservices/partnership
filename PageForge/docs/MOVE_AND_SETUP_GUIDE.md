# Moving PageForge to Standalone Repository

Complete guide to moving PageForge out of SBSS and setting up as an independent service.

**⚠️ Shortcut**: Use [STANDALONE_CHECKLIST.md](STANDALONE_CHECKLIST.md) to verify each step as you go.

## Overview

Currently PageForge is at: `/Users/workcomputer/Projects/SBSS/PageForge/`

Target: `/Users/workcomputer/Projects/PageForge/` (standalone repo)

This guide covers:
1. Directory structure setup
2. Environment configuration
3. Database initialization
4. Testing the APIs
5. Integration verification

---

## Step 1: Create Standalone Directory & Initialize Git

### 1.1 Create directory structure
```bash
# Create new standalone PageForge directory
mkdir -p ~/Projects/PageForge
cd ~/Projects/PageForge

# Initialize git repo
git init
git config user.name "Your Name"
git config user.email "your.email@example.com"
```

### 1.2 Copy all PageForge files
```bash
# Copy main code directories (from SBSS PageForge)
cp -r ~/Projects/SBSS/PageForge/app ./
cp -r ~/Projects/SBSS/PageForge/pipeline ./
cp -r ~/Projects/SBSS/PageForge/tools ./
cp -r ~/Projects/SBSS/PageForge/config ./
cp -r ~/Projects/SBSS/PageForge/crewai_service ./
cp -r ~/Projects/SBSS/PageForge/database ./
cp -r ~/Projects/SBSS/PageForge/tests ./

# Copy integration files
cp -r ~/Projects/SBSS/PageForge/integration ./

# Copy documentation and config files
cp ~/Projects/SBSS/PageForge/START_HERE.md ./
cp ~/Projects/SBSS/PageForge/README.md ./
cp ~/Projects/SBSS/PageForge/QUICK_START.md ./
cp ~/Projects/SBSS/PageForge/ARCHITECTURE.md ./
cp ~/Projects/SBSS/PageForge/DEPLOYMENT.md ./
cp ~/Projects/SBSS/PageForge/DOCKER_BASICS.md ./
cp ~/Projects/SBSS/PageForge/WEEK1-4_SUMMARY.md ./
cp ~/Projects/SBSS/PageForge/DIRECTORY_STRUCTURE.txt ./
cp ~/Projects/SBSS/PageForge/INDEX.md ./
cp ~/Projects/SBSS/PageForge/requirements.txt ./
cp ~/Projects/SBSS/PageForge/.env.example ./
cp ~/Projects/SBSS/PageForge/.env.test ./
cp ~/Projects/SBSS/PageForge/Dockerfile ./
cp ~/Projects/SBSS/PageForge/.dockerignore ./
cp ~/Projects/SBSS/PageForge/.gitignore ./
cp ~/Projects/SBSS/PageForge/test_crewai_validation.py ./
```

### 1.3 Verify directory structure
```bash
ls -la ~/Projects/PageForge/

# Should see:
# app/
# pipeline/
# tools/
# config/
# crewai_service/
# database/
# tests/
# integration/
# README.md
# QUICK_START.md
# ARCHITECTURE.md
# DEPLOYMENT.md
# DOCKER_BASICS.md
# requirements.txt
# .env.example
# .env.test
# .gitignore
# .dockerignore
# Dockerfile
# test_crewai_validation.py
```

### 1.4 Initialize git repo
```bash
cd ~/Projects/PageForge

# .gitignore is already copied - verify it exists
ls -la .gitignore .dockerignore

# Create initial commit
git add -A
git commit -m "Initial PageForge standalone repository

- Complete FastAPI microservice
- CrewAI 3-stage pipeline
- PostgreSQL database with migrations
- HTML renderer and REST API
- 30+ test cases
- SBSS integration layer
- Production-ready code"
```

---

## Step 2: Set Up Python Environment

### 2.1 Create virtual environment
```bash
cd ~/Projects/PageForge

# Create venv
python3 -m venv venv

# Activate
source venv/bin/activate

# Verify
python --version  # Should be 3.10+
pip --version
```

### 2.2 Install dependencies
```bash
# Upgrade pip
pip install --upgrade pip

# Install requirements
pip install -r requirements.txt

# Verify CrewAI
python -c "import crewai; print('CrewAI:', crewai.__version__)"

# Verify FastAPI
python -c "import fastapi; print('FastAPI:', fastapi.__version__)"
```

### 2.3 Validate installations
```bash
# Run CrewAI validation script
python test_crewai_validation.py

# Expected output:
# ✓ Settings loaded
# ✓ WebsiteExtractionCrew imported
# ✓ IndustryAnalysisCrew imported
# ✓ CompetitorProfileCollectorCrew imported
# ✓ LandingPageCrewMember imported
# ✓ ALL CREWAI CREWS VALIDATED SUCCESSFULLY
```

---

## Step 3: Set Up PostgreSQL Database

### 3.1 Create PostgreSQL databases
```bash
# Connect to PostgreSQL
psql -U postgres

# Create production database
CREATE DATABASE pageforge;

# Create test database
CREATE DATABASE pageforge_test;

# List databases
\l

# Exit psql
\q
```

### 3.2 Create .env file for development
```bash
cd ~/Projects/PageForge

# Create .env from template
cp .env.example .env

# Edit .env
cat > .env << 'EOF'
# Database (Local Development)
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pageforge

# API Keys (Get from your accounts)
OPENAI_API_KEY=sk-proj-YOUR_KEY_HERE
PIXELS_IMAGE_API=YOUR_PEXELS_KEY_HERE
PAGEFORGE_API_KEY=sk-pf-local-dev-key-12345

# Development Settings
DRY_RUN=false
APP_ENV=development

# Logging
LOG_LEVEL=DEBUG
EOF

# View (verify it looks right)
cat .env
```

### 3.3 Initialize database schema
```bash
# Activate venv if not already
source venv/bin/activate

# Run migrations
python -c "
from app.config import settings
from app.database import init_db
print('Initializing database...')
init_db()
print('✓ Database initialized')
print('✓ All tables created')
"
```

### 3.4 Verify database setup
```bash
# Connect to database
psql -U postgres -d pageforge -c "
SELECT tablename FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;
"

# Expected output:
# tablename
# ----------
# api_keys
# competitor_profiles
# generation_jobs
# landing_pages
# trade_templates
```

---

## Step 4: Configure Test Environment

### 4.1 Set up test database
```bash
# Create test .env file
cat > .env.test << 'EOF'
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pageforge_test
PAGEFORGE_API_KEY=sk-pf-test-key
OPENAI_API_KEY=sk-proj-test-key
PIXELS_IMAGE_API=test-pexels-key
DRY_RUN=true
EOF
```

### 4.2 Initialize test database
```bash
# Set env to test
export DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pageforge_test

# Initialize test database
python -c "
from app.database import init_db
print('Initializing test database...')
init_db()
print('✓ Test database initialized')
"

# Unset env variable
unset DATABASE_URL
```

---

## Step 5: Test the APIs

### 5.1 Start the FastAPI server
```bash
# From ~/Projects/PageForge
source venv/bin/activate

# Start server (development mode with auto-reload)
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Expected output:
# INFO:     Uvicorn running on http://0.0.0.0:8000
# INFO:     Application startup complete
```

### 5.2 Test health endpoint (in new terminal)
```bash
# Test health check (no auth required)
curl http://localhost:8000/health

# Expected response:
# {
#   "status": "healthy",
#   "database": "connected",
#   "tables": 5
# }
```

### 5.3 Test generation endpoint
```bash
API_KEY="sk-pf-local-dev-key-12345"

curl -X POST http://localhost:8000/api/v1/pages/generate \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "external_id": "LOCAL-TEST-001",
    "business_name": "Test HVAC Company",
    "trade": "HVAC",
    "business_address": "123 Main St, Denver, CO",
    "gmb_rating": 4.8,
    "gmb_review_count": 47,
    "competitors": [
      {"name": "Cool Air", "website": "coolairdenver.com"}
    ]
  }'

# Expected response (202 Accepted):
# {
#   "job_id": "pf_a1b2c3d4",
#   "status": "queued",
#   "external_id": "LOCAL-TEST-001",
#   "estimated_seconds": 120
# }
```

### 5.4 Check job status
```bash
API_KEY="sk-pf-local-dev-key-12345"
JOB_ID="pf_a1b2c3d4"  # From previous response

curl http://localhost:8000/api/v1/pages/status/$JOB_ID \
  -H "Authorization: Bearer $API_KEY"

# Expected response:
# {
#   "job_id": "pf_a1b2c3d4",
#   "external_id": "LOCAL-TEST-001",
#   "status": "queued",
#   "progress_pct": 0,
#   "error_message": null,
#   "slug": null
# }
```

### 5.5 Test without authentication (should fail)
```bash
curl http://localhost:8000/api/v1/pages/summary

# Expected response (403):
# {"detail": "Forbidden"}
```

---

## Step 6: Run Full Test Suite

### 6.1 Run all tests
```bash
source venv/bin/activate

# Run full test suite with verbose output
DRY_RUN=true pytest tests/test_api.py -v

# Expected output:
# test_api.py::TestHealth::test_health_check PASSED
# test_api.py::TestGenerate::test_generate_requires_auth PASSED
# test_api.py::TestGenerate::test_generate_with_valid_auth PASSED
# test_api.py::TestStatus::test_status_requires_auth PASSED
# test_api.py::TestPages::test_get_page_requires_auth PASSED
# test_api.py::TestRenderer::test_renderer_no_auth_required PASSED
# ... (30+ more tests)
# ===================== 30 passed in X.XXs =====================
```

### 6.2 Run specific test
```bash
# Test a specific test class
DRY_RUN=true pytest tests/test_api.py::TestGenerate -v

# Test a specific test case
DRY_RUN=true pytest tests/test_api.py::TestGenerate::test_generate_with_valid_auth -v
```

### 6.3 Run with coverage
```bash
# Install coverage
pip install pytest-cov

# Run with coverage report
DRY_RUN=true pytest tests/test_api.py --cov=app --cov=pipeline --cov=tools -v

# Expected output shows coverage percentage
```

---

## Step 7: Test Specific API Endpoints

### 7.1 List pages
```bash
API_KEY="sk-pf-local-dev-key-12345"

curl http://localhost:8000/api/v1/pages \
  -H "Authorization: Bearer $API_KEY"

# Expected response:
# [] (empty array initially)
```

### 7.2 Get summary statistics
```bash
API_KEY="sk-pf-local-dev-key-12345"

curl http://localhost:8000/api/v1/pages/summary \
  -H "Authorization: Bearer $API_KEY"

# Expected response:
# {
#   "total_pages": 0,
#   "draft_count": 0,
#   "ready_count": 0,
#   "sent_count": 0
# }
```

### 7.3 Test public HTML renderer (no auth)
```bash
# This will fail because no page exists yet, but tests the endpoint
curl http://localhost:8000/pages/test-page

# Expected response (404):
# {"detail": "Page not found"}
```

---

## Step 8: Interactive Testing with Postman/Insomnia

### 8.1 Import API collection

Create file: `PageForge.postman_collection.json`

```json
{
  "info": {
    "name": "PageForge API",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "Health Check",
      "request": {
        "method": "GET",
        "url": "http://localhost:8000/health"
      }
    },
    {
      "name": "Generate Page",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Authorization",
            "value": "Bearer sk-pf-local-dev-key-12345"
          },
          {
            "key": "Content-Type",
            "value": "application/json"
          }
        ],
        "url": "http://localhost:8000/api/v1/pages/generate",
        "body": {
          "mode": "raw",
          "raw": "{\n  \"external_id\": \"LOCAL-TEST-001\",\n  \"business_name\": \"Test HVAC\",\n  \"trade\": \"HVAC\",\n  \"business_address\": \"123 Main St, Denver, CO\",\n  \"gmb_rating\": 4.8,\n  \"gmb_review_count\": 47,\n  \"competitors\": []\n}"
        }
      }
    },
    {
      "name": "Get Status",
      "request": {
        "method": "GET",
        "header": [
          {
            "key": "Authorization",
            "value": "Bearer sk-pf-local-dev-key-12345"
          }
        ],
        "url": "http://localhost:8000/api/v1/pages/status/pf_a1b2c3d4"
      }
    },
    {
      "name": "List Pages",
      "request": {
        "method": "GET",
        "header": [
          {
            "key": "Authorization",
            "value": "Bearer sk-pf-local-dev-key-12345"
          }
        ],
        "url": "http://localhost:8000/api/v1/pages"
      }
    },
    {
      "name": "Get Summary",
      "request": {
        "method": "GET",
        "header": [
          {
            "key": "Authorization",
            "value": "Bearer sk-pf-local-dev-key-12345"
          }
        ],
        "url": "http://localhost:8000/api/v1/pages/summary"
      }
    }
  ]
}
```

### 8.2 Load in Postman/Insomnia
```bash
# Copy to Postman/Insomnia and import
# Then test each endpoint with the API key set in environment variables
```

---

## Step 9: Test CrewAI Pipeline (Optional)

### 9.1 Run CrewAI validation
```bash
source venv/bin/activate
python test_crewai_validation.py

# Verifies all 4 crews load correctly
```

### 9.2 Test individual crew (dry-run)
```bash
python << 'EOF'
import os
os.environ['DRY_RUN'] = 'true'

from pipeline.landing_page_crew import LandingPageCrewMember

crew = LandingPageCrewMember()

# Test mock response (no API calls)
result = crew.generate_landing_page(
    job_id='test-123',
    external_id='TEST-001',
    brief={
        'business_name': 'Test HVAC',
        'trade': 'HVAC',
        'business_address': '123 Main St, Denver, CO'
    },
    industry_insights={
        'patterns': {'messaging': 'professional'},
        'color_palette': {'primary': '#1e40af'}
    }
)

print("Mock Response:")
print(f"Success: {result.get('success')}")
print(f"Has page data: {'page' in result}")
EOF
```

---

## Step 10: Set Up Development Tools

### 10.1 Configure IDE (VSCode)
```bash
# Create .vscode/settings.json
mkdir -p .vscode

cat > .vscode/settings.json << 'EOF'
{
  "python.defaultInterpreterPath": "${workspaceFolder}/venv/bin/python",
  "python.linting.enabled": true,
  "python.linting.pylintEnabled": true,
  "python.formatting.provider": "black",
  "[python]": {
    "editor.formatOnSave": true,
    "editor.defaultFormatter": "ms-python.python"
  },
  "python.testing.pytestEnabled": true,
  "python.testing.pytestArgs": [
    "tests"
  ]
}
EOF
```

### 10.2 Install development tools
```bash
pip install black flake8 pylint

# Format code
black app/ pipeline/ tools/

# Lint code
flake8 app/ pipeline/ tools/
```

---

## Step 11: Create Production .env Template

```bash
cat > .env.production << 'EOF'
# Production Configuration

# Database (Production PostgreSQL)
DATABASE_URL=postgresql://user:password@prod-db.example.com:5432/pageforge

# API Keys (Production)
OPENAI_API_KEY=sk-proj-PROD_KEY_HERE
PIXELS_IMAGE_API=PROD_PEXELS_KEY_HERE
PAGEFORGE_API_KEY=sk-pf-PROD_KEY_HERE

# Google Places (Optional)
GOOGLE_PLACES_API=PROD_GOOGLE_KEY_HERE

# Settings
DRY_RUN=false
APP_ENV=production
LOG_LEVEL=INFO
EOF
```

---

## Step 12: Docker Setup (Optional)

### 12.1 Build image
```bash
docker build -t pageforge:latest .
```

### 12.2 Run container
```bash
docker run -p 8000:8000 \
  -e DATABASE_URL=postgresql://... \
  -e OPENAI_API_KEY=sk-proj-... \
  -e PAGEFORGE_API_KEY=sk-pf-... \
  pageforge:latest
```

---

## Quick Reference: Common Commands

```bash
# Activate venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Initialize database
python -c "from app.database import init_db; init_db()"

# Start server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Run tests
DRY_RUN=true pytest tests/test_api.py -v

# Validate CrewAI
python test_crewai_validation.py

# Format code
black app/ pipeline/ tools/

# Check database
psql -U postgres -d pageforge -c "SELECT tablename FROM pg_tables WHERE schemaname = 'public';"

# Test API
curl -H "Authorization: Bearer sk-pf-local-dev-key-12345" http://localhost:8000/api/v1/pages/summary
```

---

## Troubleshooting

### PostgreSQL won't connect
```bash
# Check PostgreSQL is running
psql -U postgres -c "SELECT version();"

# If fails, start PostgreSQL:
# macOS with Homebrew:
brew services start postgresql

# Linux with systemd:
sudo systemctl start postgresql
```

### Venv activation fails
```bash
# Recreate venv
rm -rf venv
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

### CrewAI crews won't load
```bash
# Run validation script
python test_crewai_validation.py

# Check YAML paths are absolute
# Check all imports use from app.config, from pipeline, from tools
```

### Tests fail with database error
```bash
# Initialize test database
export DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pageforge_test
python -c "from app.database import init_db; init_db()"
unset DATABASE_URL

# Run tests again
DRY_RUN=true pytest tests/test_api.py -v
```

### Port 8000 already in use
```bash
# Use different port
uvicorn app.main:app --reload --host 0.0.0.0 --port 8001

# Or kill process on port 8000
lsof -i :8000  # Find PID
kill -9 <PID>
```

---

## Directory Structure After Move

```
~/Projects/PageForge/
├── app/                    FastAPI application
├── pipeline/               CrewAI orchestration
├── tools/                  CrewAI tools
├── config/                 YAML configurations
├── crewai_service/         CrewAI structure
├── database/               SQL migrations
├── tests/                  Test suite
├── integration/            SBSS integration files
├── venv/                   Python virtual environment
├── .env                    Development config (git-ignored)
├── .env.test               Test config
├── .env.example            Config template
├── .gitignore              Git ignore rules
├── requirements.txt        Python dependencies
├── README.md               Overview
├── QUICK_START.md          Setup guide
├── ARCHITECTURE.md         Technical reference
├── Dockerfile              Container image
├── test_crewai_validation.py
└── .git/                   Git repository
```

---

## Next Steps

1. ✅ Move files (Step 1)
2. ✅ Set up Python environment (Step 2)
3. ✅ Set up PostgreSQL (Step 3)
4. ✅ Configure test environment (Step 4)
5. ✅ Test APIs (Step 5)
6. ✅ Run full test suite (Step 6)
7. ✅ Test individual endpoints (Step 7)
8. ⚪ Integration testing with SBSS (next phase)
9. ⚪ Production deployment (deployment phase)

---

## Final Verification Checklist

- [ ] Directory moved to ~/Projects/PageForge/
- [ ] Git repository initialized with initial commit
- [ ] Python venv created and activated
- [ ] All dependencies installed (pip install -r requirements.txt)
- [ ] PostgreSQL databases created (pageforge + pageforge_test)
- [ ] .env file created with development values
- [ ] Database initialized (python -c "from app.database import init_db; init_db()")
- [ ] Server starts without errors (uvicorn app.main:app --reload)
- [ ] Health endpoint responds (curl http://localhost:8000/health)
- [ ] API key authentication works (403 without key, 200 with key)
- [ ] All 30+ tests pass (DRY_RUN=true pytest tests/test_api.py -v)
- [ ] CrewAI crews validate (python test_crewai_validation.py)

Once all items checked, PageForge is ready for:
- ✅ Development work
- ✅ Local testing
- ✅ SBSS integration testing
- ✅ Production deployment

---

**Done! You now have PageForge as a standalone service ready for development and testing.**
