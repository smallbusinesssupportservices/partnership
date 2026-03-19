# PageForge Deployment Guide

Complete guide to deploying PageForge in production environments.

## Table of Contents

1. [Local Development](#local-development)
2. [Docker Deployment](#docker-deployment)
3. [Cloud Deployment](#cloud-deployment)
4. [Environment Configuration](#environment-configuration)
5. [Database Setup](#database-setup)
6. [Monitoring & Logging](#monitoring--logging)
7. [Scaling & Performance](#scaling--performance)
8. [Troubleshooting](#troubleshooting)

---

## Local Development

### Prerequisites

- Python 3.11+
- PostgreSQL 13+
- pip, virtualenv

### Quick Start

```bash
# Clone repository
git clone https://github.com/your-org/pageforge.git
cd pageforge

# Create virtual environment
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Create .env from example
cp .env.example .env

# Update .env with your settings
# IMPORTANT: Set DATABASE_URL, PAGEFORGE_API_KEY, OPENAI_API_KEY, PIXELS_IMAGE_API

# Initialize database
python -c "from app.database import init_db; init_db()"

# Run migrations (if using alembic)
# alembic upgrade head

# Start development server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# In another terminal, test the API
curl http://localhost:8000/health
```

---

## Docker Deployment

### Build and Run Locally

```bash
# Build Docker image
docker build -t pageforge:latest .

# Run container with environment file
docker run --env-file .env \
  -p 8000:8000 \
  --name pageforge \
  pageforge:latest

# Test the API
curl http://localhost:8000/health

# View logs
docker logs pageforge

# Stop container
docker stop pageforge
```

### Docker Compose (PostgreSQL + FastAPI)

Create `docker-compose.yml`:

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: pageforge
      POSTGRES_USER: pageforge_user
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U pageforge_user"]
      interval: 10s
      timeout: 5s
      retries: 5

  pageforge:
    build: .
    environment:
      DATABASE_URL: postgresql://pageforge_user:${DB_PASSWORD}@postgres:5432/pageforge
      PAGEFORGE_API_KEY: ${PAGEFORGE_API_KEY}
      OPENAI_API_KEY: ${OPENAI_API_KEY}
      PIXELS_IMAGE_API: ${PIXELS_IMAGE_API}
      APP_ENV: production
    ports:
      - "8000:8000"
    depends_on:
      postgres:
        condition: service_healthy
    volumes:
      - ./logs:/app/logs
    restart: unless-stopped

volumes:
  postgres_data:
```

Run:

```bash
# Create .env file with all variables
cp .env.example .env
# Edit .env with your settings

# Start services
docker-compose up -d

# View logs
docker-compose logs -f pageforge

# Stop services
docker-compose down
```

---

## Cloud Deployment

### AWS EC2 + RDS

#### 1. Create RDS PostgreSQL Database

```bash
aws rds create-db-instance \
  --db-instance-identifier pageforge-prod \
  --db-instance-class db.t3.micro \
  --engine postgres \
  --master-username pageforge_admin \
  --master-user-password YOUR_PASSWORD \
  --allocated-storage 20 \
  --publicly-accessible true
```

#### 2. Launch EC2 Instance

```bash
# Use Ubuntu 22.04 LTS AMI
# Instance type: t3.small or t3.medium
# Security group: Allow inbound 8000 (app), 443 (HTTPS), 22 (SSH)
```

#### 3. Install PageForge on EC2

```bash
# SSH into instance
ssh -i your-key.pem ubuntu@your-instance-ip

# Install dependencies
sudo apt-get update
sudo apt-get install -y python3.11 python3.11-venv postgresql-client

# Clone repository
git clone https://github.com/your-org/pageforge.git pageforge
cd pageforge

# Create virtual environment
python3.11 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create .env with RDS connection
cat > .env << 'EOF'
DATABASE_URL=postgresql://pageforge_admin:PASSWORD@pageforge-prod.abc123.us-east-1.rds.amazonaws.com:5432/pageforge
PAGEFORGE_API_KEY=sk-pf-...
OPENAI_API_KEY=sk-proj-...
PIXELS_IMAGE_API=...
APP_ENV=production
EOF

# Initialize database
python -c "from app.database import init_db; init_db()"
```

#### 4. Run with Systemd (Persistent)

```bash
# Create systemd service
sudo tee /etc/systemd/system/pageforge.service << 'EOF'
[Unit]
Description=PageForge Landing Page API
After=network.target

[Service]
Type=notify
User=ubuntu
WorkingDirectory=/home/ubuntu/pageforge
Environment="PATH=/home/ubuntu/pageforge/venv/bin"
EnvironmentFile=/home/ubuntu/pageforge/.env
ExecStart=/home/ubuntu/pageforge/venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF

# Enable and start service
sudo systemctl daemon-reload
sudo systemctl enable pageforge
sudo systemctl start pageforge

# Check status
sudo systemctl status pageforge

# View logs
sudo journalctl -u pageforge -f
```

#### 5. Setup Nginx Reverse Proxy

```bash
# Install Nginx
sudo apt-get install -y nginx certbot python3-certbot-nginx

# Create Nginx config
sudo tee /etc/nginx/sites-available/pageforge << 'EOF'
server {
    listen 80;
    server_name pageforge.example.com;
    client_max_body_size 10M;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF

# Enable site
sudo ln -s /etc/nginx/sites-available/pageforge /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx

# Get SSL certificate
sudo certbot --nginx -d pageforge.example.com

# Auto-renewal should be enabled by default
sudo systemctl status certbot.timer
```

### Heroku Deployment

```bash
# Install Heroku CLI
# https://devcenter.heroku.com/articles/heroku-cli

# Login to Heroku
heroku login

# Create app
heroku create pageforge-prod

# Add PostgreSQL addon
heroku addons:create heroku-postgresql:standard-0 -a pageforge-prod

# Set environment variables
heroku config:set \
  PAGEFORGE_API_KEY=sk-pf-... \
  OPENAI_API_KEY=sk-proj-... \
  PIXELS_IMAGE_API=... \
  APP_ENV=production \
  -a pageforge-prod

# Deploy
git push heroku main

# View logs
heroku logs --tail -a pageforge-prod

# Scale dynos
heroku ps:scale web=2 -a pageforge-prod
```

### Google Cloud Run

```bash
# Build and push Docker image
gcloud builds submit --tag gcr.io/YOUR_PROJECT/pageforge

# Deploy to Cloud Run
gcloud run deploy pageforge \
  --image gcr.io/YOUR_PROJECT/pageforge \
  --platform managed \
  --region us-central1 \
  --memory 512Mi \
  --cpu 1 \
  --allow-unauthenticated \
  --set-env-vars DATABASE_URL=postgresql://...,PAGEFORGE_API_KEY=...,OPENAI_API_KEY=...

# Get service URL
gcloud run services describe pageforge --region us-central1
```

---

## Environment Configuration

### Required Variables (Production)

```env
# Database
DATABASE_URL=postgresql://user:password@host:5432/pageforge

# API Authentication
PAGEFORGE_API_KEY=sk-pf-YOUR_KEY_HERE

# OpenAI
OPENAI_API_KEY=sk-proj-YOUR_KEY_HERE

# Image Service
PIXELS_IMAGE_API=YOUR_PEXELS_API_KEY

# Optional: Google Places API (for competitor discovery fallback)
GOOGLE_PLACES_API=YOUR_GOOGLE_API_KEY

# App Configuration
APP_ENV=production
HOST_URL=https://pageforge.example.com

# Batch Processing
PAGEFORGE_BATCH_LIMIT=10
PAGEFORGE_BATCH_TIMEOUT=300

# CrewAI
DRY_RUN=false
CREW_MEMBER_DRY_RUN=false
```

### Production Security Checklist

- [ ] DATABASE_URL uses strong password (20+ chars, mixed case/numbers/symbols)
- [ ] All API keys stored in `.env` (never in code or git history)
- [ ] `.env` file is in `.gitignore`
- [ ] HTTPS enabled (SSL/TLS certificate valid)
- [ ] CORS configured to allow only trusted domains
- [ ] API rate limiting enabled
- [ ] Database backups automated (daily)
- [ ] Monitoring and alerting configured
- [ ] Error logs don't expose sensitive data
- [ ] DRY_RUN=false in production (enables real API calls)

---

## Database Setup

### Initial Setup

```bash
# Create database and user
psql -U postgres << EOF
CREATE DATABASE pageforge;
CREATE USER pageforge_user WITH PASSWORD 'secure_password';
ALTER ROLE pageforge_user SET client_encoding TO 'utf8';
ALTER ROLE pageforge_user SET default_transaction_isolation TO 'read committed';
ALTER ROLE pageforge_user SET default_transaction_deferrable TO on;
ALTER ROLE pageforge_user SET timezone TO 'UTC';
GRANT ALL PRIVILEGES ON DATABASE pageforge TO pageforge_user;
\c pageforge
GRANT ALL ON SCHEMA public TO pageforge_user;
EOF

# Run migrations
python -c "from app.database import init_db; init_db()"

# Or manually apply migration files
psql -U pageforge_user -d pageforge -f database/migrations/001_create_generation_jobs.sql
psql -U pageforge_user -d pageforge -f database/migrations/002_create_landing_pages.sql
psql -U pageforge_user -d pageforge -f database/migrations/003_create_trade_templates.sql
psql -U pageforge_user -d pageforge -f database/migrations/004_create_competitor_profiles.sql
psql -U pageforge_user -d pageforge -f database/migrations/005_create_api_keys.sql
```

### Backup & Recovery

```bash
# Create backup
pg_dump -U pageforge_user -d pageforge > pageforge_backup_$(date +%Y%m%d_%H%M%S).sql

# Restore from backup
psql -U pageforge_user -d pageforge < pageforge_backup_20260315_120000.sql

# Automated backups (add to crontab)
0 2 * * * pg_dump -U pageforge_user -d pageforge > /backups/pageforge_$(date +\%Y\%m\%d).sql
```

---

## Monitoring & Logging

### Application Logs

```bash
# View logs in production
tail -f logs/pageforge-client.log
tail -f logs/pageforge-batch.log
tail -f logs/pageforge-callback.log

# Monitor with journalctl (systemd)
journalctl -u pageforge -f -n 100

# Ship logs to external service (e.g., Datadog)
# See: https://docs.datadoghq.com/logs/
```

### Health Checks

```bash
# Basic health check
curl https://pageforge.example.com/health

# Response should be:
# {"status": "ok", "timestamp": "2026-03-15T12:00:00Z"}
```

### Alerting (Example with AWS SNS)

```python
# In app/main.py startup hook
import boto3

def setup_alerts():
    sns = boto3.client('sns')
    if not check_database():
        sns.publish(
            TopicArn='arn:aws:sns:...',
            Subject='PageForge: Database Connection Failed',
            Message='Unable to connect to PostgreSQL database'
        )
```

---

## Scaling & Performance

### Horizontal Scaling

```bash
# Run multiple workers
gunicorn app.main:app \
  --workers 4 \
  --worker-class uvicorn.workers.UvicornWorker \
  --bind 0.0.0.0:8000

# Or with systemd, increase worker count in .env
UVICORN_WORKERS=4
UVICORN_THREADS=2
```

### Database Connection Pooling

```python
# In app/database.py
from sqlalchemy.pool import QueuePool

engine = create_engine(
    DATABASE_URL,
    poolclass=QueuePool,
    pool_size=20,
    max_overflow=40,
    pool_pre_ping=True
)
```

### Caching Strategy

```python
# Cache competitor profiles for 24 hours
from functools import lru_cache
import time

@lru_cache(maxsize=1000)
def get_competitor_profile(domain: str):
    # Cache result for 1 hour
    return db.query(CompetitorProfile).filter_by(domain=domain).first()
```

---

## Troubleshooting

### Database Connection Issues

```bash
# Test connection
psql -U pageforge_user -d pageforge -h localhost -c "SELECT 1"

# Check connection string
psql postgresql://pageforge_user:password@localhost:5432/pageforge

# Common issues:
# - Password contains special characters (URL encode them)
# - PostgreSQL not running or not accepting connections
# - Firewall blocking port 5432
```

### API Key Authentication Failures

```bash
# Test with valid key
curl -H "Authorization: Bearer sk-pf-valid-key" \
  https://pageforge.example.com/api/v1/pages

# If returns 401, check:
# - Key exists in database (SELECT * FROM api_keys)
# - Key is not expired or revoked
# - Authorization header format is correct
```

### Memory Issues

```bash
# Monitor memory usage
free -h
ps aux | grep uvicorn

# If out of memory:
# - Reduce worker count
# - Increase server RAM
# - Enable swap
# - Implement connection pooling
```

### Slow Pipeline Execution

```bash
# Check CrewAI logs
tail -f logs/crewai.log

# Common causes:
# - LLM API rate limits (add retry logic)
# - Website timeouts (increase timeout, skip unresponsive sites)
# - Pexels API quota exceeded
```

---

## Production Checklist

- [ ] Database backed up daily
- [ ] HTTPS/SSL configured
- [ ] Monitoring and alerting active
- [ ] Log aggregation setup
- [ ] Error tracking enabled (Sentry, etc.)
- [ ] Rate limiting configured
- [ ] CORS properly restricted
- [ ] API keys rotated quarterly
- [ ] Dependencies updated monthly
- [ ] Load testing completed
- [ ] Rollback procedure documented
- [ ] On-call rotation established

---

## Support

For issues or questions:
- Check logs: `logs/`
- Review ARCHITECTURE.md for system design
- See QUICK_START.md for API usage
- Contact: support@example.com
