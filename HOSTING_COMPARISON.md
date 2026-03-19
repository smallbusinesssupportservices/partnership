# Hosting Comparison & Unified Strategy

This document compares the current hosting setups for PageForge and AgentArmy and proposes a unified hosting approach for the merged partnership app.

---

## 📊 Current Hosting Setup

### PageForge (Python FastAPI)
**Currently**: Mentioned in DEPLOYMENT.md but not yet deployed
**Recommended Options**:
- AWS EC2 + RDS (PostgreSQL)
- Google Cloud Run (containerized)
- Heroku (simple, Procfile-based)
- Docker Swarm (on-premises)

**Why not chosen yet**:
- Still in SBSS integration phase
- Can run locally in Docker for testing
- Production deployment is Week 4-5 task

### AgentArmy (TypeScript/React)
**Currently**: Firebase (Firestore + Cloud Storage)
**Infrastructure**:
- **Frontend**: React app (static assets)
- **Backend API**: Node.js Express
- **Database**: Firestore (NoSQL)
- **Storage**: Google Cloud Storage (GCS)
- **Auth**: Firebase Authentication

**Project ID**: `agentarmy-dev-f33e6706`

---

## ⚠️ The Problem: Different Platforms

| Aspect | PageForge | AgentArmy | Unified Need |
|--------|-----------|-----------|--------------|
| **Database** | PostgreSQL (relational) | Firestore (NoSQL) | Single database or bridge? |
| **Hosting** | Any (AWS/GCP/Heroku) | Google Cloud | Unified platform? |
| **Auth** | Bearer token (API key) | Firebase Auth | Unified auth? |
| **Storage** | File system / S3 | Google Cloud Storage | Unified storage? |
| **Running Cost** | ~$50-200/mo | ~$50-150/mo | ~$100-350/mo combined |

---

## 🎯 Hosting Path Decision Tree

### Option A: Firebase-First (Recommended for Hostinger Users)

If you're using **Hostinger** for cost savings, this might not be best fit since:
- Firebase is Google Cloud-managed (not Hostinger)
- Requires Google Cloud project
- Can get expensive at scale

### Option B: Self-Hosted (Hostinger)

**Hostinger** hosting info (what I'm assuming):
- VPS or shared hosting
- PHP-based (traditional)
- Own database (MySQL/MariaDB)
- FTP access

**Challenge**: Can't easily run Docker/Node.js/Python on shared hosting

### Option C: Hybrid (Recommended)

**Keep each on their existing platform:**
- PageForge: Own VPS or cloud (AWS/GCP)
- AgentArmy: Firebase (already working)
- Connect via REST API

---

## 🏗️ Proposed Unified Hosting Strategy

### Scenario 1: Firebase + Google Cloud (Best for Tech)

```
┌─────────────────────────────────────────┐
│ Google Cloud Project (agentarmy-dev)    │
├─────────────────────────────────────────┤
│                                         │
│ ┌──────────────────────────────────┐   │
│ │ Cloud Run (Frontend - React)     │   │
│ │ - Static assets + CDN            │   │
│ │ - Served from Cloud CDN          │   │
│ └──────────────────────────────────┘   │
│                                         │
│ ┌──────────────────────────────────┐   │
│ │ Cloud Run (Express API Gateway)  │   │
│ │ - Tenant validation              │   │
│ │ - Routes to FastAPI              │   │
│ │ - Firestore access               │   │
│ └──────────────────────────────────┘   │
│                                         │
│ ┌──────────────────────────────────┐   │
│ │ Cloud Run (FastAPI - PageForge)  │   │
│ │ - Landing page generation        │   │
│ │ - CrewAI orchestration           │   │
│ └──────────────────────────────────┘   │
│                                         │
│ ┌──────────────────────────────────┐   │
│ │ Cloud SQL (PostgreSQL)           │   │
│ │ - PageForge database             │   │
│ └──────────────────────────────────┘   │
│                                         │
│ ┌──────────────────────────────────┐   │
│ │ Firestore                        │   │
│ │ - AgentArmy data                 │   │
│ └──────────────────────────────────┘   │
│                                         │
│ ┌──────────────────────────────────┐   │
│ │ Cloud Storage (GCS)              │   │
│ │ - Images, videos, assets         │   │
│ └──────────────────────────────────┘   │
│                                         │
└─────────────────────────────────────────┘
```

**Pros:**
- ✅ Everything in one ecosystem
- ✅ Easy service-to-service communication
- ✅ Automatic scaling
- ✅ Built-in monitoring

**Cons:**
- ❌ Costs can escalate quickly
- ❌ Vendor lock-in (Google)
- ❌ If you prefer Hostinger, not ideal

**Cost**: ~$150-400/month depending on traffic

---

### Scenario 2: Hybrid (Firebase + Self-Hosted FastAPI)

```
┌──────────────────────────┐    ┌──────────────────────────┐
│  Google Cloud (Firebase) │    │  Your VPS (Hostinger?)   │
│                          │    │                          │
│ ┌────────────────────┐   │    │ ┌────────────────────┐   │
│ │ Cloud Run (React)  │   │    │ │ FastAPI (Uvicorn)  │   │
│ └────────────────────┘   │    │ └────────────────────┘   │
│                          │    │                          │
│ ┌────────────────────┐   │    │ ┌────────────────────┐   │
│ │ Cloud Run (Express)├─────────►│ PostgreSQL         │   │
│ └────────────────────┘   │    │ └────────────────────┘   │
│                          │    │                          │
│ ┌────────────────────┐   │    │ ┌────────────────────┐   │
│ │ Firestore          │   │    │ │ Nginx (reverse     │   │
│ └────────────────────┘   │    │ │ proxy)             │   │
│                          │    │ └────────────────────┘   │
│ ┌────────────────────┐   │    │                          │
│ │ Cloud Storage      │   │    │  Cost: ~$10-50/mo       │
│ └────────────────────┘   │    │                          │
│                          │    │                          │
│ Cost: ~$100-250/mo       │    │                          │
└──────────────────────────┘    └──────────────────────────┘
```

**Pros:**
- ✅ Mix platforms as needed
- ✅ Reduce costs (self-host FastAPI)
- ✅ Keep using Firebase for AgentArmy
- ✅ Works with Hostinger VPS

**Cons:**
- ❌ More complex (two platforms)
- ❌ Manual DevOps (updates, monitoring)
- ❌ Network latency between services

**Cost**: ~$150-300/month

---

### Scenario 3: Fully Self-Hosted (DIY, Hostinger VPS)

```
┌────────────────────────────────┐
│  Hostinger VPS                 │
│                                │
│ ┌────────────────────────────┐ │
│ │ Nginx (Reverse Proxy)      │ │
│ └────┬───────────────────────┘ │
│      │                         │
│  ┌───┴──────┬──────────┬──────┐│
│  ▼          ▼          ▼      ▼│
│┌─────────┬──────────┬──────┬────┐
││ React   │ Express  │FastAPI│ MySQL│
│└─────────┴──────────┴──────┴────┘
│                                │
│ NOT Recommended for this app   │
│ - Node.js tricky on shared     │
│ - Python tricky on shared      │
│ - Limited resources            │
│                                │
└────────────────────────────────┘
```

**Pros:**
- ✅ Minimal cost (~$5-20/mo)
- ✅ Full control

**Cons:**
- ❌ Very difficult to run Node.js + Python
- ❌ Limited resources
- ❌ No auto-scaling
- ❌ Manual security updates

**NOT RECOMMENDED** for this project

---

## 🎓 My Recommendation: Scenario 2 (Hybrid)

**Why?** Balances cost, simplicity, and control:

1. **Keep Firebase for AgentArmy**
   - Already set up (agentarmy-dev-f33e6706)
   - Firestore, GCS, Auth all working
   - No migration needed

2. **Deploy FastAPI to affordable option**
   - Option A: Hostinger VPS (~$10-20/mo)
   - Option B: Heroku (~$50/mo)
   - Option C: DigitalOcean ($5-20/mo)
   - Option D: AWS EC2 free tier (then ~$10-50/mo)

3. **Express gateway on Cloud Run**
   - Low cost (free tier covers testing)
   - Easy scaling
   - Good bridge between Firebase and FastAPI

**Total cost**: ~$80-150/month

---

## 📋 Deployment Checklist by Path

### If Choosing Scenario 1 (Firebase-Only)

```
Prerequisites:
- [ ] Google Cloud account
- [ ] Project already exists (agentarmy-dev-f33e6706)
- [ ] gcloud CLI installed
- [ ] GitHub Actions configured for CI/CD

Deployment Steps:
- [ ] Build FastAPI Docker image
- [ ] Push to Google Container Registry
- [ ] Deploy FastAPI to Cloud Run
- [ ] Configure Cloud SQL (PostgreSQL)
- [ ] Run migrations on Cloud SQL
- [ ] Deploy Express to Cloud Run
- [ ] Deploy React to Cloud Run
- [ ] Set up load balancer / API Gateway
- [ ] Configure custom domain (DNS)
- [ ] Set up monitoring / logging

Estimated time: 4-6 hours
Cost estimate: $150-400/month
```

### If Choosing Scenario 2 (Firebase + Self-Hosted FastAPI)

```
Prerequisites:
- [ ] Google Cloud account (for Firebase)
- [ ] VPS provider account (Hostinger / DigitalOcean / Heroku)
- [ ] SSH access to VPS
- [ ] Domain name

VPS Setup (1-2 hours):
- [ ] SSH into VPS
- [ ] Install Docker (if not Hostinger shared)
  OR
- [ ] Install Python, Nginx, PostgreSQL (if Hostinger)
- [ ] Clone partnership repo
- [ ] Create .env for FastAPI
- [ ] Start FastAPI service
- [ ] Set up Nginx reverse proxy
- [ ] Configure SSL (Let's Encrypt)
- [ ] Set up auto-restart (systemd / supervisor)

Firebase/Cloud Setup (2-3 hours):
- [ ] Deploy Express to Cloud Run
- [ ] Update .env to point to FastAPI VPS
- [ ] Deploy React to Cloud Run
- [ ] Set up monitoring

Estimated time: 4-6 hours
Cost estimate: $100-200/month
```

### If Choosing Scenario 3 (Fully Self-Hosted) ❌

**Not recommended** - but if you must:

```
- [ ] VPS with 4GB+ RAM
- [ ] Node.js 20+
- [ ] Python 3.11+
- [ ] PostgreSQL 15
- [ ] Nginx/Apache
- [ ] PM2 for process management
- [ ] Custom auth (no Firebase)

This requires: Docker knowledge, DevOps skills, time
Not suitable for partnership project
```

---

## 🚀 Quick Start: Scenario 2 (Recommended)

### Step 1: Keep Firebase as-is
- AgentArmy stays in Google Cloud
- Firestore + GCS unchanged
- Express → Cloud Run

### Step 2: Deploy FastAPI to Affordable VPS

**Option A: Heroku (Easiest)**
```bash
# From PageForge directory
heroku create partnership-pageforge
heroku addons:create heroku-postgresql:hobby-dev
heroku config:set OPENAI_API_KEY=sk_...
git push heroku main
```
Cost: $50/month (with hobby plan)

**Option B: DigitalOcean (Best Value)**
```bash
# Create Droplet ($5/month)
# SSH in, install Docker
docker-compose -f docker-compose.prod.yml up -d
```
Cost: $5-20/month

**Option C: Hostinger VPS**
If you already have Hostinger:
```bash
# SSH in
apt-get install python3 python3-pip python3-venv
apt-get install postgresql
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000
```
Cost: Already paying (usually $5-15/month)

### Step 3: Connect Express to FastAPI
```bash
# In Express .env
FASTAPI_URL=https://pageforge.yourhost.com  # or Heroku URL
PAGEFORGE_API_KEY=sk_test_key
```

### Step 4: Deploy Express to Cloud Run
```bash
gcloud run deploy partnership-api \
  --source ./AgentArmy\ -\ Copy/runtime/infra/api \
  --region us-central1 \
  --set-env-vars FASTAPI_URL=https://pageforge.yourhost.com
```

---

## 💰 Cost Breakdown (Scenario 2)

| Service | Provider | Cost/month | Notes |
|---------|----------|-----------|-------|
| FastAPI + PostgreSQL | Heroku or DigitalOcean | $10-50 | Depends on traffic |
| Express API | Google Cloud Run | $10-30 | Auto-scales, free tier helps |
| React frontend | Cloud Run + CDN | $5-20 | Static assets, very cheap |
| Firestore | Google Cloud | $10-50 | NoSQL database, pay-per-read |
| Cloud Storage | Google Cloud | $5-20 | Images/videos storage |
| Monitoring | Stackdriver (free) | $0 | Included with Google Cloud |
| **TOTAL** | | **$40-170** | Depends on usage |

---

## 🔄 Migration Path (If Upgrading Later)

**Start with Scenario 2**, later upgrade to Scenario 1:

```
Month 1-2: Scenario 2 (Firebase + VPS FastAPI)
  ├─ Learn DevOps
  ├─ Monitor costs
  └─ See what scales

Month 3: Evaluate
  ├─ If PostgreSQL grows: migrate to Cloud SQL
  ├─ If traffic explodes: consolidate to Cloud Run
  └─ If costs high: optimize queries

Month 4+: Migrate to Scenario 1 (if needed)
  ├─ Move FastAPI to Cloud Run
  ├─ Move PostgreSQL to Cloud SQL
  └─ Single platform = easier management
```

---

## 📝 Decision: What Should Josh & William Choose?

**Ask yourselves:**

1. **Do you want to manage servers?**
   - YES → Scenario 2 (self-hosted FastAPI)
   - NO → Scenario 1 (all Google Cloud)

2. **What's your budget?**
   - $50-150/month → Scenario 2
   - $150+/month → Scenario 1

3. **Do you have DevOps skills?**
   - YES → Scenario 2 is fine
   - NO → Scenario 1 is easier (fully managed)

4. **Do you prefer Google Cloud?**
   - YES → Scenario 1
   - NO → Scenario 2 (mix platforms)

---

## 🎯 Action Items

- [ ] **Decide**: Scenario 1, 2, or 3?
- [ ] **Create** hosting.md or deployment plan
- [ ] **Choose VPS** provider (if Scenario 2)
- [ ] **Set up CI/CD** (GitHub Actions)
- [ ] **Configure domains** (DNS)
- [ ] **Update WORKING.md** with deployment path
- [ ] **Document credentials** (in secure vault, not git!)

---

**Last Updated**: 2026-03-19
**Status**: Ready for Josh & William decision
**Recommendation**: Scenario 2 (Hybrid - keep Firebase, self-host FastAPI)
