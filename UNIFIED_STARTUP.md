# Unified Startup Guide: Running Both Projects Together

This guide shows Josh and William how to **start all services at once** and develop the unified app locally.

---

## 🎯 Goal

Single command to spin up:
- React frontend (AgentArmy)
- Express API gateway (AgentArmy)
- FastAPI backend (PageForge)
- PostgreSQL database (PageForge)

All talking to each other, ready for development.

---

## ⚡ Quick Start (5 minutes)

### Prerequisites
- Docker Desktop installed & running
- Git clone of partnership repo

### Step 1: Create docker-compose.yml in root

Copy this to `/Users/workcomputer/Projects/partnership/docker-compose.yml`:

```yaml
version: '3.8'

services:
  # ============================================
  # React Frontend (AgentArmy)
  # ============================================
  web:
    build:
      context: ./AgentArmy\ -\ Copy/runtime/web
      dockerfile: Dockerfile.dev
    container_name: partnership-web
    ports:
      - "5173:5173"
    environment:
      VITE_API_URL: http://localhost:3000
      VITE_APP_ENV: development
    volumes:
      - ./AgentArmy\ -\ Copy/runtime/web/src:/app/src
    depends_on:
      - api
    networks:
      - partnership-network
    command: npm run dev

  # ============================================
  # Express API Gateway (AgentArmy)
  # ============================================
  api:
    build:
      context: ./AgentArmy\ -\ Copy/runtime/infra/api
      dockerfile: Dockerfile.dev
    container_name: partnership-api
    ports:
      - "3000:3000"
    environment:
      NODE_ENV: development
      EXPRESS_PORT: 3000
      # Bridge to FastAPI
      FASTAPI_URL: http://pageforge:8000
      PAGEFORGE_API_KEY: sk_test_dev_key
      # Firebase (AgentArmy)
      FIREBASE_PROJECT_ID: agentarmy-dev-f33e6706
      FIREBASE_STORAGE_BUCKET: agentarmy-dev-f33e6706.firebasestorage.app
      FIREBASE_CREDENTIALS: /app/firebase-creds.json
    volumes:
      - ./AgentArmy\ -\ Copy/runtime/infra/api/src:/app/src
      - ./AgentArmy\ -\ Copy/runtime/infra/api/firebase-creds.json:/app/firebase-creds.json:ro
    depends_on:
      postgres:
        condition: service_healthy
    networks:
      - partnership-network
    command: npm run dev

  # ============================================
  # FastAPI Backend (PageForge)
  # ============================================
  pageforge:
    build:
      context: ./PageForge
      dockerfile: Dockerfile.dev
    container_name: partnership-pageforge
    ports:
      - "8000:8000"
    environment:
      PYTHONUNBUFFERED: 1
      # Database
      DATABASE_URL: postgresql://pageforge_user:pageforge_pass@postgres:5432/pageforge_dev
      # PageForge Config
      PAGEFORGE_API_KEY: sk_test_dev_key
      # AI APIs (required for real generation)
      OPENAI_API_KEY: ${OPENAI_API_KEY:-sk_test_key}
      PIXELS_IMAGE_API: ${PIXELS_IMAGE_API:-test_key}
      # Development mode
      DRY_RUN: "false"
      APP_ENV: development
    volumes:
      - ./PageForge/app:/app/app
      - ./PageForge/pipeline:/app/pipeline
      - ./PageForge/tools:/app/tools
      - ./PageForge/crewai_service:/app/crewai_service
      - ./PageForge/config:/app/config
    depends_on:
      postgres:
        condition: service_healthy
    networks:
      - partnership-network
    command: uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

  # ============================================
  # PostgreSQL (PageForge Database)
  # ============================================
  postgres:
    image: postgres:15-alpine
    container_name: partnership-postgres
    environment:
      POSTGRES_DB: pageforge_dev
      POSTGRES_USER: pageforge_user
      POSTGRES_PASSWORD: pageforge_pass
    ports:
      - "5432:5432"
    volumes:
      - postgres_dev_data:/var/lib/postgresql/data
      # Run migrations on startup
      - ./PageForge/database/migrations:/docker-entrypoint-initdb.d
    networks:
      - partnership-network
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U pageforge_user -d pageforge_dev"]
      interval: 5s
      timeout: 5s
      retries: 10
      start_period: 10s

networks:
  partnership-network:
    driver: bridge

volumes:
  postgres_dev_data:
    driver: local
```

### Step 2: Create Dockerfiles

**PageForge/Dockerfile.dev:**
```dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy app (will be mounted as volume for hot-reload)
COPY . .

# Run with uvicorn auto-reload
CMD ["uvicorn", "app.main:app", "--reload", "--host", "0.0.0.0", "--port", "8000"]
```

**AgentArmy - Copy/runtime/infra/api/Dockerfile.dev:**
```dockerfile
FROM node:20-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci

# Copy code (will be mounted as volume for hot-reload)
COPY . .

# Build shared packages
RUN npm run build --workspace=@agentarmy/shared

# Run dev server
CMD ["npm", "run", "dev"]
```

**AgentArmy - Copy/runtime/web/Dockerfile.dev:**
```dockerfile
FROM node:20-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci

# Copy code (will be mounted as volume for hot-reload)
COPY . .

# Run dev server with Vite
CMD ["npm", "run", "dev", "--", "--host"]
```

### Step 3: Create .env file

Create `/Users/workcomputer/Projects/partnership/.env`:

```bash
# ============================================
# OpenAI (for PageForge AI generation)
# ============================================
OPENAI_API_KEY=sk_your_openai_key_here
# Get key at: https://platform.openai.com/api-keys

# ============================================
# Pexels (for stock photos in landing pages)
# ============================================
PIXELS_IMAGE_API=your_pexels_api_key_here
# Get key at: https://www.pexels.com/api/

# ============================================
# Firebase (for AgentArmy authentication)
# ============================================
FIREBASE_PROJECT_ID=agentarmy-dev-f33e6706
FIREBASE_STORAGE_BUCKET=agentarmy-dev-f33e6706.firebasestorage.app
# Credentials file path (referenced in docker-compose)
FIREBASE_CREDENTIALS_PATH=./AgentArmy\ -\ Copy/runtime/infra/api/firebase-creds.json

# ============================================
# PageForge API Key (for Express → FastAPI calls)
# ============================================
PAGEFORGE_API_KEY=sk_test_dev_key

# ============================================
# Google Gemini (optional, for AgentArmy image generation)
# ============================================
GEMINI_API_KEY=your_gemini_api_key_here
GOOGLE_CLOUD_PROJECT_ID=your_google_project_id

# ============================================
# Local Network Ports
# ============================================
EXPRESS_PORT=3000
FASTAPI_PORT=8000
REACT_PORT=5173
POSTGRES_PORT=5432
```

### Step 4: Start all services

```bash
# From partnership root directory
docker-compose up -d

# Watch logs (optional, but helpful for debugging)
docker-compose logs -f
```

### Step 5: Access the unified app

| Service | URL | Purpose |
|---------|-----|---------|
| **React Frontend** | http://localhost:5173 | User-facing dashboard |
| **Express API** | http://localhost:3000 | API gateway (landing pages, content, etc.) |
| **FastAPI** | http://localhost:8000 | AI backend (CrewAI, page generation) |
| **Postgres** | localhost:5432 | Database (connect with psql if needed) |

---

## 📊 Architecture When Running Together

```
┌──────────────────────────────────────────────────────────┐
│  Browser                                                 │
│  http://localhost:5173 (React)                          │
└────────────────────┬─────────────────────────────────────┘
                     │ HTTP calls (axios)
                     ▼
┌──────────────────────────────────────────────────────────┐
│  Express API Gateway (port 3000)                         │
│  - Validates user auth                                   │
│  - Routes to correct backend                            │
│  - AgentArmy endpoints: /v1/tenants, /v1/campaigns, ... │
│  - Bridge endpoints: /v1/tenants/*/pages/generate       │
└────────────────────┬─────────────────────────────────────┘
                     │
         ┌───────────┴─────────────┐
         ▼                         ▼
    ┌─────────────┐        ┌──────────────┐
    │ Firestore   │        │ FastAPI      │
    │ (AgentArmy) │        │ (PageForge)  │
    │ port 5432   │        │ port 8000    │
    └─────────────┘        └──────┬───────┘
                                  │
                                  ▼
                           ┌──────────────┐
                           │ PostgreSQL   │
                           │ port 5432    │
                           └──────────────┘
```

---

## 🔄 Workflow: Josh & William Working Together

### Step 1: Both start the unified app

**Josh's machine:**
```bash
cd /path/to/partnership
docker-compose up -d
```

**William's machine:**
```bash
cd /path/to/partnership
docker-compose up -d
```

Both now have identical local environments running.

### Step 2: Develop independently

**Josh works on PageForge (landing page generation):**
```bash
# Josh edits PageForge/app/routers/generate.py
# Changes auto-reload in his docker container
# Tests at http://localhost:8000 (his local)

git checkout -b feat/landing-page-improvements
# ... make changes ...
git push -u origin feat/landing-page-improvements
```

**William works on AgentArmy (React dashboard):**
```bash
# William edits AgentArmy - Copy/runtime/web/src/pages/Dashboard.tsx
# Changes auto-reload in his docker container
# Tests at http://localhost:5173 (his local)

git checkout -b feat/dashboard-redesign
# ... make changes ...
git push -u origin feat/dashboard-redesign
```

### Step 3: Integrate features (test together)

**Before merging to main, test integration:**

```bash
# Both pull latest
git fetch origin
git checkout main
git pull

# Both start unified app with latest code
docker-compose down -v  # Clean slate
docker-compose up -d    # Start fresh

# Test complete workflow:
# - Josh: Generate landing page via API
# - William: View generated page in React dashboard
# - Both: Verify data flows correctly
```

### Step 4: Merge to main

Once integration testing passes:

```bash
# Josh merges his feature
git checkout main
git merge feat/landing-page-improvements
git push origin main

# William merges his feature
git checkout main
git merge feat/dashboard-redesign
git push origin main

# Both pull latest
git pull
docker-compose down -v
docker-compose up -d
# Unified app with both features running
```

---

## 🛠️ Useful Commands

### View logs from all services
```bash
docker-compose logs -f
```

### View logs from specific service
```bash
docker-compose logs -f pageforge
docker-compose logs -f api
docker-compose logs -f web
```

### Stop all services
```bash
docker-compose down
```

### Stop + reset database
```bash
docker-compose down -v
```

### Rebuild images (after package.json or requirements.txt changes)
```bash
docker-compose down
docker-compose build --no-cache
docker-compose up -d
```

### Connect to PostgreSQL from local machine
```bash
psql postgresql://pageforge_user:pageforge_pass@localhost:5432/pageforge_dev
```

### View running containers
```bash
docker ps
```

### Get container IP addresses
```bash
docker-compose exec api hostname -I
docker-compose exec pageforge hostname -I
```

---

## 🐛 Debugging

### Express API not connecting to FastAPI?

**Check service names are correct:**
```bash
docker-compose exec api ping pageforge
# Should respond (docker internal network DNS)
```

**Check environment variable:**
```bash
docker-compose exec api env | grep FASTAPI_URL
# Should show: FASTAPI_URL=http://pageforge:8000
```

### Database migrations not running?

**Check postgres startup:**
```bash
docker-compose logs postgres
# Look for "database system is ready to accept connections"
```

**Manually run migrations:**
```bash
docker-compose exec pageforge python -c "from app.database import init_db; init_db()"
```

### React not connecting to Express?

**Check in browser console:**
```javascript
// Should be 200
fetch('http://localhost:3000/health')
```

**Check Express is running:**
```bash
docker-compose logs api
# Should show: "Express server running on port 3000"
```

### Hot-reload not working?

**For Python:**
```bash
# Check uvicorn sees file changes
docker-compose logs pageforge | grep "Uvicorn running"
```

**For Node:**
```bash
# Check nodemon sees file changes
docker-compose logs api | grep "restarting"
```

**If not working, restart container:**
```bash
docker-compose restart pageforge
docker-compose restart api
docker-compose restart web
```

---

## 📋 Checklist: Getting Started

- [ ] Docker Desktop installed
- [ ] Partnership repo cloned locally
- [ ] docker-compose.yml created in root
- [ ] Dockerfile.dev files created for each service
- [ ] .env file created with API keys
- [ ] `docker-compose up -d` runs without errors
- [ ] React loads at http://localhost:5173
- [ ] Express responds at http://localhost:3000
- [ ] FastAPI docs at http://localhost:8000/docs
- [ ] Database migrations ran (`psql` connects)
- [ ] WORKING.md updated with chosen setup

---

## 📱 What Josh & William See

### Josh's machine:
```
Terminal 1:
$ docker-compose up -d
[+] Running 4/4
 ✓ partnership-postgres   Started
 ✓ partnership-pageforge  Started
 ✓ partnership-api        Started
 ✓ partnership-web        Started

Browser:
http://localhost:5173 → React Dashboard
http://localhost:3000 → Express API
http://localhost:8000 → FastAPI with Swagger docs
http://localhost:5432 → PostgreSQL (can connect with psql)
```

### William's machine:
Identical! Each has their own isolated Docker environment.

---

## 🚀 Production Deployment (Later)

When ready to deploy, same docker-compose.yml works:

```bash
# On production server
docker-compose -f docker-compose.prod.yml up -d

# Difference: prod version uses:
# - Pre-built images (no hot-reload)
# - Real API keys from secrets manager
# - Health checks for load balancer
# - Restart policies
```

---

## 📚 Next Steps

1. **Josh & William both run** `docker-compose up -d`
2. **Test each service separately:**
   - React: http://localhost:5173 (register/login)
   - FastAPI: http://localhost:8000/docs (try endpoints)
   - Express: http://localhost:3000/health
3. **Test end-to-end:**
   - Start page generation via React
   - Check Express API receives request
   - Check FastAPI processes it
   - See result in database
4. **Update WORKING.md** with what you're building
5. **Start implementing** features from INTEGRATION_STRATEGY.md

---

**Last Updated**: 2026-03-19
**Status**: Ready to go
**Time to first run**: 15 minutes
