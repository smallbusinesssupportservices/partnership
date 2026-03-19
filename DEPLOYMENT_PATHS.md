# Deployment Paths: Local vs Remote Development

This document outlines deployment options for Josh and William working on **two different machines**. Each path has different tradeoffs for development speed, cost, and coordination.

---

## 🎯 Scenario: Two Developers, Two Machines

**Problem**: Josh and William are on different machines. How do they:
- Develop independently without blocking each other?
- Test the integration locally before pushing?
- Keep development databases/services in sync?

**Solution**: Choose one of these paths.

---

## 📊 Comparison Matrix

| Aspect | Docker Compose (Local) | Docker + Network | Cloud Dev Env | Hybrid |
|--------|------------------------|------------------|---------------|--------|
| **Setup Time** | 5 min | 15 min | 1 hour | 20 min |
| **Cost** | Free | Free | $50-200/mo | Free + $50/mo |
| **Network** | Localhost only | LAN or ngrok | Internet | LAN + cloud |
| **Isolation** | High (containers) | Medium | High | High |
| **Debugging** | Easy | Medium | Hard | Medium |
| **Sync Issues** | None | DB sync needed | Shared cloud DB | DB sync needed |
| **CI/CD Ready** | Yes | Yes | Yes | Yes |
| **Recommended For** | Solo dev | Small team | Team repos | Bigger team |

---

## 🟢 OPTION 1: Docker Compose (Isolated Local Dev)

### Best For
- **Josh and William work independently** on features
- **No network dependency** (offline-friendly)
- **Fast feedback loop** (changes visible in seconds)
- **CI/CD practice** (docker-compose mirrors production)

### How It Works

**Josh's machine:**
```
Josh's MacBook
├── Docker Desktop
│   ├── React (port 5173)
│   ├── Express API (port 3000)
│   ├── FastAPI (port 8000)
│   └── PostgreSQL (port 5432)
└── Source code (git clone)
```

**William's machine:**
```
William's MacBook
├── Docker Desktop
│   ├── React (port 5173)
│   ├── Express API (port 3000)
│   ├── FastAPI (port 8000)
│   └── PostgreSQL (port 5432)
└── Source code (git clone)
```

Both run identical environments locally. Each makes changes, tests locally, pushes to git. No coordination needed until merge time.

### Setup (15 minutes per person)

**Prerequisites:**
- Docker Desktop installed (free)
- Git clone of partnership repo

**1. Create docker-compose.yml in root:**

```yaml
version: '3.8'

services:
  # React Frontend (AgentArmy)
  web:
    build:
      context: ./AgentArmy\ -\ Copy/runtime/web
      dockerfile: Dockerfile.dev
    ports:
      - "5173:5173"
    environment:
      VITE_API_URL: http://localhost:3000
    volumes:
      - ./AgentArmy\ -\ Copy/runtime/web/src:/app/src
    command: npm run dev

  # Express API Gateway (AgentArmy)
  api:
    build:
      context: ./AgentArmy\ -\ Copy/runtime/infra/api
      dockerfile: Dockerfile.dev
    ports:
      - "3000:3000"
    environment:
      EXPRESS_PORT: 3000
      FASTAPI_URL: http://pageforge:8000
      PAGEFORGE_API_KEY: sk_test_dev_key
      FIREBASE_PROJECT_ID: agentarmy-dev-f33e6706
      FIREBASE_STORAGE_BUCKET: agentarmy-dev-f33e6706.firebasestorage.app
      NODE_ENV: development
    volumes:
      - ./AgentArmy\ -\ Copy/runtime/infra/api/src:/app/src
    depends_on:
      - pageforge
    command: npm run dev

  # FastAPI Backend (PageForge)
  pageforge:
    build:
      context: ./PageForge
      dockerfile: Dockerfile.dev
    ports:
      - "8000:8000"
    environment:
      DATABASE_URL: postgresql://pageforge_user:pageforge_pass@postgres:5432/pageforge_dev
      PAGEFORGE_API_KEY: sk_test_dev_key
      OPENAI_API_KEY: ${OPENAI_API_KEY}
      DRY_RUN: "false"
      PYTHONUNBUFFERED: "1"
    volumes:
      - ./PageForge/app:/app/app
      - ./PageForge/pipeline:/app/pipeline
      - ./PageForge/tools:/app/tools
    depends_on:
      - postgres
    command: uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

  # PostgreSQL (PageForge database)
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: pageforge_dev
      POSTGRES_USER: pageforge_user
      POSTGRES_PASSWORD: pageforge_pass
    ports:
      - "5432:5432"
    volumes:
      - postgres_dev_data:/var/lib/postgresql/data
      - ./PageForge/database/migrations:/docker-entrypoint-initdb.d
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U pageforge_user"]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  postgres_dev_data:
```

**2. Create Dockerfiles (dev versions with hot-reload):**

**PageForge/Dockerfile.dev:**
```dockerfile
FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .

CMD ["uvicorn", "app.main:app", "--reload", "--host", "0.0.0.0", "--port", "8000"]
```

**AgentArmy - Copy/runtime/infra/api/Dockerfile.dev:**
```dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

CMD ["npm", "run", "dev"]
```

**AgentArmy - Copy/runtime/web/Dockerfile.dev:**
```dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

CMD ["npm", "run", "dev"]
```

**3. Run locally:**

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop all services
docker-compose down

# Clean (reset database)
docker-compose down -v
```

**4. Access services:**
- React: http://localhost:5173
- Express API: http://localhost:3000
- FastAPI: http://localhost:8000
- PostgreSQL: localhost:5432

### Workflow for Josh & William

**Josh works on feature:**
```bash
git checkout -b feat/landing-page-gen
# Make changes to PageForge
docker-compose up -d
# Test at http://localhost:8000
git push -u origin feat/landing-page-gen
```

**William works on separate feature:**
```bash
git checkout -b feat/page-gallery
# Make changes to AgentArmy React
docker-compose up -d
# Test at http://localhost:5173
git push -u origin feat/page-gallery
```

**Both merge to main:**
```bash
git checkout main && git pull
git merge feat/landing-page-gen
git merge feat/page-gallery
docker-compose up -d  # Test integration
```

### Pros ✅
- **Zero cost** (free Docker Desktop)
- **Completely isolated** (Josh's changes don't affect William)
- **Fast feedback** (hot-reload enabled)
- **Production-like** (containers mirror deployment)
- **Git-friendly** (all changes tracked)
- **CI/CD ready** (same docker-compose used in GitHub Actions)

### Cons ❌
- **Docker Desktop required** (easy to install, but ~4GB disk)
- **Database starts fresh** each time (need migrations in docker-entrypoint-initdb.d)
- **No shared data** between machines (if William needs Josh's test data, must export/import)

---

## 🔵 OPTION 2: Docker + Network Bridge (LAN)

### Best For
- **Josh and William on same network** (office, home)
- **Shared database** (one postgres instance for both)
- **Integration testing** (both point to same backend)
- **Faster feedback** (no data duplication)

### How It Works

**Josh's machine (hosting shared services):**
```
Josh's MacBook (the "server")
├── Docker Network (agentarmy-network)
│   ├── FastAPI (pageforge:8000)
│   ├── PostgreSQL (postgres:5432)
│   └── [exposed on network]
└── Local React + Express dev
```

**William's machine (connecting to Josh's):**
```
William's MacBook (the "client")
├── Local React + Express dev
└── Points to Josh's postgres:5432 & pageforge:8000
```

### Setup (20 minutes)

**1. Josh starts shared services:**

```bash
# Create docker network
docker network create agentarmy-network

# Start only FastAPI + PostgreSQL (no React/Express)
docker-compose -f docker-compose.server.yml up -d

# Get Josh's IP address
ipconfig getifaddr en0  # macOS
# Output: 192.168.1.100
```

**docker-compose.server.yml (Josh's machine only):**
```yaml
version: '3.8'

services:
  # FastAPI Backend (PageForge)
  pageforge:
    image: pageforge:latest
    ports:
      - "8000:8000"
    environment:
      DATABASE_URL: postgresql://pageforge_user:pageforge_pass@postgres:5432/pageforge_dev
      PAGEFORGE_API_KEY: sk_test_dev_key
    depends_on:
      - postgres
    networks:
      - agentarmy-network

  # PostgreSQL (shared for both developers)
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: pageforge_dev
      POSTGRES_USER: pageforge_user
      POSTGRES_PASSWORD: pageforge_pass
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    networks:
      - agentarmy-network

networks:
  agentarmy-network:
    driver: bridge

volumes:
  postgres_data:
```

**2. William connects locally:**

```bash
# William's .env (pointing to Josh's machine)
EXPRESS_PORT=3000
FASTAPI_URL=http://192.168.1.100:8000
PAGEFORGE_API_KEY=sk_test_dev_key

# William runs React + Express locally (no Docker)
cd AgentArmy\ -\ Copy/runtime/infra/api
npm run dev  # Express on 3000

cd ../web
npm run dev  # React on 5173
```

### Workflow

**Josh makes changes to PageForge:**
```bash
git checkout -b feat/ai-crew
# Edit PageForge code
docker-compose -f docker-compose.server.yml up -d --build
# William's Express automatically uses updated FastAPI
```

**William makes changes to AgentArmy:**
```bash
git checkout -b feat/ui-improvements
# Edit React code
npm run dev  # Hot-reload works locally
# William tests against Josh's FastAPI + database
```

### Pros ✅
- **Shared database** (one source of truth)
- **Real integration testing** (both hitting same backend)
- **Lower resource** (William doesn't run FastAPI/database)
- **Faster development** (no Docker overhead for client-side work)

### Cons ❌
- **Network dependency** (doesn't work offline)
- **Coordination needed** (Josh must keep services running)
- **Harder debugging** (network traffic harder to inspect)
- **IP address changes** (if Josh restarts network, William's IP changes)

---

## 🟣 OPTION 3: Cloud Dev Environment (Google Cloud Run / AWS)

### Best For
- **Sharing exact environments** (both point to cloud)
- **Multiple teams** (scaling beyond 2 developers)
- **CI/CD confidence** (testing in production-like environment)
- **Remote work** (no LAN requirement)

### How It Works

**Shared cloud deployment:**
```
Google Cloud
├── Cloud Run: React (live at react.example.com)
├── Cloud Run: Express API (live at api.example.com)
├── Cloud Run: FastAPI (live at pageforge.example.com)
└── Cloud SQL: PostgreSQL (shared database)
```

**Josh and William:**
- Both use `npm run dev` locally for hot-reload
- Point to cloud services for backend testing
- Merge to main → GitHub Actions deploys to cloud

### Setup (1 hour)

**1. Create .env for cloud:**

```bash
# .env.cloud
VITE_API_URL=https://api.example.com
FASTAPI_URL=https://pageforge.example.com
DATABASE_URL=postgresql://user:pass@cloud-sql:5432/pageforge
```

**2. Dockerfiles for Cloud Run:**

Same as Option 1, but with production settings (no hot-reload).

**3. GitHub Actions for auto-deploy:**

```yaml
# .github/workflows/deploy.yml
name: Deploy to Cloud Run

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2

      - name: Deploy FastAPI to Cloud Run
        run: |
          gcloud run deploy pageforge \
            --source ./PageForge \
            --region us-central1 \
            --allow-unauthenticated

      - name: Deploy Express to Cloud Run
        run: |
          gcloud run deploy api \
            --source ./AgentArmy\ -\ Copy/runtime/infra/api \
            --region us-central1 \
            --allow-unauthenticated

      - name: Deploy React to Cloud Run
        run: |
          gcloud run deploy web \
            --source ./AgentArmy\ -\ Copy/runtime/web \
            --region us-central1 \
            --allow-unauthenticated
```

### Workflow

**Josh develops locally:**
```bash
npm run dev  # Runs on localhost
# Points to cloud services for API/FastAPI
```

**William develops locally:**
```bash
npm run dev  # Runs on localhost
# Points to cloud services for API/FastAPI
```

**Merge to main:**
```bash
git push origin feat/my-feature
# Create PR, get approval
git merge main
# GitHub Actions auto-deploys
# Both Josh & William test at cloud URLs
```

### Pros ✅
- **No LAN requirement** (works from anywhere)
- **Shared exact environment** (both test same code)
- **Production-ready** (CI/CD pipeline established)
- **Scales easily** (add more developers later)

### Cons ❌
- **Monthly cost** (~$50-200/mo for Cloud Run + Cloud SQL)
- **Network latency** (slower feedback than local)
- **Debugging harder** (can't inspect network traffic easily)
- **Need Google Cloud account** (or AWS equivalent)

---

## 🟠 OPTION 4: Hybrid (Recommended for You)

### Best For
- **Local development speed** (hot-reload, instant feedback)
- **Shared testing** (integrate changes safely)
- **Cost-conscious** (minimal cloud spend)
- **Flexible workflows** (solo work + collaboration)

### How It Works

**Normal workflow (solo development):**
- Josh and William each run `docker-compose up` locally
- Develop independently, test locally
- Push to feature branches

**Integration testing:**
- One developer (e.g., Josh) starts cloud version
- William temporarily points to Josh's cloud services
- Test integration before merging

**Production:**
- GitHub Actions deploys to Cloud Run on `main` merge

### Setup (20 minutes)

**1. Local (docker-compose.yml) - for daily development**

Same as Option 1

**2. Cloud (Dockerfile + cloud-compose.yml) - for testing/prod**

```yaml
# cloud-compose.yml (not in git, deploy manually)
version: '3.8'

services:
  pageforge:
    image: gcr.io/agentarmy/pageforge:latest
    ports:
      - "8000:8000"

  api:
    image: gcr.io/agentarmy/api:latest
    ports:
      - "3000:3000"

  web:
    image: gcr.io/agentarmy/web:latest
    ports:
      - "5173:5173"

  postgres:
    image: postgres:15-alpine
    # Cloud SQL doesn't need this for production
```

### Workflow

**Josh works on feature:**
```bash
git checkout -b feat/pageforge-enhancement
docker-compose up -d  # Local testing
git push -u origin feat/pageforge-enhancement
```

**William works on feature:**
```bash
git checkout -b feat/react-improvements
docker-compose up -d  # Local testing
git push -u origin feat/react-improvements
```

**Integration test (weekly/before merge):**
```bash
# Josh deploys to cloud
gcloud run deploy ...

# William points to Josh's cloud services
FASTAPI_URL=https://josh-pageforge.example.com npm run dev

# Both test integration
```

**Merge & deploy:**
```bash
git checkout main
git merge feat/pageforge-enhancement
git merge feat/react-improvements
git push  # GitHub Actions auto-deploys to production
```

### Pros ✅
- **Fast development** (local docker-compose)
- **Safe integration** (cloud testing before merge)
- **Low cost** (only spin up cloud when needed)
- **Flexible** (choose tool for each phase)

### Cons ❌
- **Two sets of config** (local + cloud)
- **Slightly more complex** (but still manageable)

---

## 🎯 Recommendation for Josh & William

**Start with Option 1 (Docker Compose Local):**

### Why
- ✅ **Quickest setup** (5 minutes per person)
- ✅ **Zero cost** (free Docker Desktop)
- ✅ **Independent work** (no coordination needed)
- ✅ **Production-like** (docker-compose mirrors deployment)
- ✅ **CI/CD ready** (same docker-compose in GitHub Actions)

### Timeline
1. **Week 1**: Each develops independently on docker-compose
2. **Week 2**: Merge features, test integration locally
3. **Week 3**: Consider cloud if ready for CI/CD

### How to Start
```bash
# Josh (on his machine)
docker-compose up -d
# Changes are isolated to Josh's machine

# William (on his machine)
docker-compose up -d
# Changes are isolated to William's machine

# Both push to git, merge carefully
```

---

## 📋 Decision Checklist for Josh & William

- [ ] **Option chosen?** Docker Compose / Network / Cloud / Hybrid
- [ ] **Docker Desktop installed?** (for Option 1-4)
- [ ] **docker-compose.yml created** in root
- [ ] **.env files updated** with service URLs
- [ ] **Test locally**: `docker-compose up -d` then visit http://localhost:5173
- [ ] **Update WORKING.md** with chosen deployment path

---

## 🚀 Quick Start (Option 1)

```bash
# 1. Clone repo (both Josh & William)
git clone <repo> partnership
cd partnership

# 2. Create docker-compose.yml (copy from above)

# 3. Create .env
OPENAI_API_KEY=your-key
PAGEFORGE_API_KEY=sk_test_dev_key

# 4. Start services
docker-compose up -d

# 5. Access services
# React: http://localhost:5173
# Express: http://localhost:3000
# FastAPI: http://localhost:8000

# 6. Watch logs
docker-compose logs -f
```

---

**Last Updated**: 2026-03-19
**Status**: Ready for Josh & William to decide
**Recommendation**: Option 1 (Docker Compose Local) for fastest start
