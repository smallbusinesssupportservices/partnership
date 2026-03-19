# Docker Basics — A Beginner's Guide

Complete introduction to Docker. No prior experience needed.

---

## What is Docker?

Think of Docker like a **shipping container for software**.

### Without Docker
You write code on your laptop:
```
Your Laptop (macOS)
├─ Python 3.11
├─ PostgreSQL 15
├─ Code
└─ Your .env file
```

You give it to a colleague:
```
Their Laptop (Windows)
├─ Python 3.9 (different version!)
├─ PostgreSQL 14 (different version!)
├─ Code
└─ Different setup needed!
```

Result: "It works on my machine" 😫

### With Docker
Everything is packaged together:
```
Docker Container
├─ Python 3.11 ✓
├─ PostgreSQL 15 ✓
├─ Code ✓
└─ Everything runs the same everywhere!
```

Result: Same on laptop, colleague's machine, production server 🎉

---

## Key Docker Concepts

### 1. Image
A **blueprint** or **template** for creating containers.

Think of it like a recipe or a snapshot of your entire application.

**Analogy**: A class in programming

```
FROM python:3.11        ← Start with Python 3.11 image
COPY . .                ← Copy your code
RUN pip install -r ...  ← Install dependencies
CMD ["uvicorn", ...]    ← Run command
```

**File**: `Dockerfile` (contains the recipe)

### 2. Container
A **running instance** of an image.

Like running a program from your code.

**Analogy**: An object created from a class

```
You create image once
         ↓
You can run it many times (many containers from same image)
```

### 3. Dockerfile
A text file with instructions to build an image.

Like a recipe with steps:
```
Step 1: Start with Python 3.11 base image
Step 2: Copy my code into the image
Step 3: Install dependencies
Step 4: When container starts, run this command
```

**File**: `PageForge/Dockerfile`

### 4. Docker Hub
A public repository of images (like GitHub for Docker images).

**Examples:**
- `python:3.11` — Official Python 3.11 image
- `postgres:15` — Official PostgreSQL 15 image
- `nginx:latest` — Official Nginx image

---

## Installing Docker

### macOS
1. Download [Docker Desktop for Mac](https://www.docker.com/products/docker-desktop)
2. Install it (drag to Applications)
3. Open Docker app from Applications
4. Verify: Open terminal and run:
```bash
docker --version
# Output: Docker version 25.0.0, build abc123
```

### Windows
1. Download [Docker Desktop for Windows](https://www.docker.com/products/docker-desktop)
2. Install it
3. Open Docker Desktop app
4. Verify in PowerShell:
```bash
docker --version
```

### Linux
```bash
sudo apt-get update
sudo apt-get install docker.io
sudo docker --version
```

---

## Basic Docker Commands

### Check if Docker is Running
```bash
docker ps
# Lists running containers (may be empty if none running)
```

### View a Dockerfile
```bash
cat Dockerfile
# Displays the recipe for PageForge image
```

---

## Building an Image

An **image** is created from a Dockerfile.

### Command
```bash
docker build -t pageforge:latest .
```

Breaking it down:
- `docker build` — Build a new image
- `-t pageforge:latest` — Tag it as "pageforge:latest" (name:version)
- `.` — Use Dockerfile in current directory

### Example Output
```
[1/5] FROM python:3.11-slim
[2/5] COPY requirements.txt .
[3/5] RUN pip install -r requirements.txt
[4/5] COPY . .
[5/5] RUN echo "Image built successfully"
Successfully tagged pageforge:latest
```

### What Happened?
Docker:
1. Downloaded Python 3.11 base image
2. Copied your requirements.txt
3. Installed Python dependencies
4. Copied all your code
5. Created an image called `pageforge:latest`

### View Built Images
```bash
docker images

# Output:
# REPOSITORY    TAG      IMAGE ID      CREATED
# pageforge     latest   abc123def     2 minutes ago
# python        3.11     xyz789ijk     2 weeks ago
```

---

## Running a Container

A **container** is a running instance of an image.

### Command
```bash
docker run -p 8000:8000 pageforge:latest
```

Breaking it down:
- `docker run` — Create and start a container
- `-p 8000:8000` — Port mapping (your port : container port)
- `pageforge:latest` — Use the image we just built

### Example Output
```
INFO:     Uvicorn running on http://0.0.0.0:8000
INFO:     Application startup complete
```

### Port Mapping Explained
```
Your Laptop                    Container
:8000 (localhost:8000)    ←→   :8000 (inside container)
  ↑                           ↑
What you type in browser   Where app actually runs
```

So you visit: `http://localhost:8000`

The request goes to your laptop's port 8000, which forwards to container's port 8000.

### Test the Container
Open another terminal:
```bash
curl http://localhost:8000/health
# Should return: {"status": "ok"}
```

---

## Stopping a Container

### Method 1: Ctrl+C in the Terminal
```bash
# In the terminal running docker run:
Ctrl+C

# Output: Shutdown complete
```

### Method 2: Using Another Terminal
```bash
# List running containers
docker ps

# Output:
# CONTAINER ID   IMAGE             STATUS
# abc123         pageforge:latest  Up 2 minutes

# Stop the container
docker stop abc123

# Verify it stopped
docker ps
# (no containers listed)
```

---

## Common Docker Workflow

### Step 1: Write Code
Edit your Python files, etc.

### Step 2: Build Image
```bash
docker build -t pageforge:latest .
```

### Step 3: Run Container
```bash
docker run -p 8000:8000 pageforge:latest
```

### Step 4: Test
```bash
curl http://localhost:8000/health
```

### Step 5: Stop Container
```bash
Ctrl+C
```

### Step 6: Make Changes & Rebuild
Edit code → `docker build` → `docker run` → Test

---

## Key Docker Commands Reference

| Command | What it Does | Example |
|---------|-------------|---------|
| `docker build` | Build image from Dockerfile | `docker build -t myapp:latest .` |
| `docker run` | Create & start container | `docker run -p 8000:8000 myapp:latest` |
| `docker ps` | List running containers | `docker ps` |
| `docker ps -a` | List all containers (running + stopped) | `docker ps -a` |
| `docker images` | List images on your computer | `docker images` |
| `docker stop` | Stop a container | `docker stop abc123` |
| `docker rm` | Delete a container | `docker rm abc123` |
| `docker rmi` | Delete an image | `docker rmi myapp:latest` |
| `docker logs` | View container output | `docker logs abc123` |
| `docker exec` | Run command in container | `docker exec abc123 bash` |

---

## Understanding the PageForge Dockerfile

Let's look at the actual Dockerfile for PageForge:

```dockerfile
FROM python:3.11-slim
```
**Meaning**: Start with official Python 3.11 image (lightweight version)

```dockerfile
WORKDIR /app
```
**Meaning**: Set working directory inside container to `/app` (like `cd /app`)

```dockerfile
RUN apt-get update && apt-get install -y postgresql-client gcc
```
**Meaning**: Install system packages (PostgreSQL client, C compiler)

```dockerfile
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
```
**Meaning**: Copy your Python requirements, install them inside container

```dockerfile
COPY . .
```
**Meaning**: Copy all your code into container

```dockerfile
EXPOSE 8000
```
**Meaning**: Container listens on port 8000 (documentation, doesn't actually expose it)

```dockerfile
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD python -c "import requests; requests.get('http://localhost:8000/health')"
```
**Meaning**: Docker checks if app is healthy every 30 seconds

```dockerfile
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```
**Meaning**: When container starts, run this command (start the FastAPI app)

---

## Docker with PageForge

### Build PageForge Image
```bash
cd ~/Projects/PageForge
docker build -t pageforge:latest .

# Output shows each step:
# [1/5] FROM python:3.11-slim
# [2/5] WORKDIR /app
# etc...
# Successfully tagged pageforge:latest
```

### Run PageForge Container
```bash
docker run -p 8000:8000 pageforge:latest

# Output:
# INFO:     Uvicorn running on http://0.0.0.0:8000
# INFO:     Application startup complete
```

### Test It Works
In another terminal:
```bash
curl http://localhost:8000/health
# Returns: {"status":"ok"}
```

### Stop It
In the running terminal:
```bash
Ctrl+C
```

---

## Docker vs. Running Locally

### Local (No Docker)
```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
export DATABASE_URL=postgresql://...
uvicorn app.main:app --reload
```

**Problems:**
- Different Python versions cause issues
- Database needs separate setup
- Environment variables scattered
- Colleague has to repeat all steps

### Docker
```bash
docker build -t pageforge:latest .
docker run -p 8000:8000 pageforge:latest
```

**Benefits:**
- Same Python version everywhere
- Database can run in separate container (later)
- Everything packaged together
- Colleague just runs same commands

---

## Docker Images vs. Containers

### Analogy: Cooking

**Image** = Recipe
```
Ingredients:
- 2 cups flour
- 1 egg
- 1 cup milk

Instructions:
1. Mix flour
2. Add egg & milk
3. Bake 20 minutes
```

**Container** = Baked Cake (made from recipe)
```
The actual cake you can eat!
Made by following the recipe.
```

### In Docker
**Image** = Blueprint (file on your computer)
```bash
docker images
# REPOSITORY  TAG  IMAGE ID
# pageforge   latest  abc123
```

**Container** = Running instance
```bash
docker run pageforge:latest
# Now it's running!

docker ps
# CONTAINER ID  IMAGE  STATUS
# xyz789        pageforge  Up 2 minutes
```

You can run the same image 10 times → 10 different containers

---

## What Happens When You Run a Container?

```
1. You run: docker run -p 8000:8000 pageforge:latest

2. Docker checks: Do I have this image?
   ├─ Yes → Skip to step 4
   └─ No → Download it first

3. Docker downloads image (if needed)

4. Docker creates container from image
   ├─ Creates isolated filesystem
   ├─ Sets up networking
   ├─ Allocates resources (CPU, memory)
   └─ Ready to run!

5. Docker runs the CMD from Dockerfile
   ├─ In this case: uvicorn app.main:app ...
   └─ Your app starts!

6. You can see output in terminal

7. You press Ctrl+C → Container stops
```

---

## Cleaning Up

### View What You Have
```bash
# List images
docker images

# List all containers (running + stopped)
docker ps -a
```

### Delete Stopped Containers
```bash
# Delete one container
docker rm abc123

# Delete all stopped containers
docker container prune

# Confirm: yes
```

### Delete Images
```bash
# Delete one image
docker rmi pageforge:latest

# Delete all unused images
docker image prune
```

---

## Troubleshooting

### Problem: Port Already in Use
```
Error response from daemon: bind: address already in use
```

**Solution**: Use different port
```bash
docker run -p 9000:8000 pageforge:latest
# Now visit localhost:9000 instead of 8000
```

Or stop the other container:
```bash
docker ps
docker stop abc123
```

### Problem: Build Fails
```
ERROR: failed to solve: no match for platform
```

**Solution**: Usually just means Docker needs to try again
```bash
docker build --no-cache -t pageforge:latest .
```

### Problem: Container Won't Start
```bash
# View logs to see what's wrong
docker run pageforge:latest
# Read the error message

# Or if it's already running:
docker logs abc123
```

---

## Next Steps

### Learn More About Docker
1. **Docker Compose** (run multiple containers together) → Later
2. **Docker Hub** (share your images) → When deploying
3. **Docker networking** (containers talking to each other) → Advanced

### For PageForge
1. Build the image: `docker build -t pageforge:latest .`
2. Run it: `docker run -p 8000:8000 pageforge:latest`
3. Test: `curl http://localhost:8000/health`
4. Stop: `Ctrl+C`

That's Docker in a nutshell! 🐳

---

## Quick Reference Cheat Sheet

```bash
# Install Docker
# Download from https://www.docker.com/products/docker-desktop

# Check if installed
docker --version

# Build image from Dockerfile
docker build -t pageforge:latest .

# Run container from image
docker run -p 8000:8000 pageforge:latest

# View running containers
docker ps

# View all containers
docker ps -a

# View images
docker images

# Stop a running container
docker stop CONTAINER_ID

# Delete a container
docker rm CONTAINER_ID

# Delete an image
docker rmi IMAGE_NAME

# View container logs
docker logs CONTAINER_ID

# Stop and remove all containers
docker container prune

# Remove all unused images
docker image prune
```

---

## Summary

| Concept | What It Is |
|---------|-----------|
| **Docker** | Platform for packaging apps in containers |
| **Image** | Blueprint/template (like a class) |
| **Container** | Running instance (like an object) |
| **Dockerfile** | Recipe for building an image |
| **docker build** | Create an image from Dockerfile |
| **docker run** | Start a container from an image |
| **docker ps** | List running containers |
| **Port mapping** | Connect laptop port to container port |

---

## Docker in Production

Moving from your laptop to a real server.

### Key Differences: Local vs. Production

| Aspect | Local (Your Laptop) | Production (Server) |
|--------|-------------------|------------------|
| **Purpose** | Testing & development | Running live services |
| **Uptime** | Doesn't matter if it crashes | Must stay running 24/7 |
| **Restarts** | Manual (Ctrl+C) | Automatic on crash |
| **Logging** | See in terminal | Saved to files/services |
| **Database** | Local PostgreSQL | Managed service (RDS, etc.) |
| **Updates** | Stop, rebuild, start | Zero-downtime deployments |
| **Monitoring** | Manual checking | Automated alerts |
| **Scaling** | One instance | Multiple instances |

### Production Setup for PageForge

#### Step 1: Push Image to Docker Hub

**Why?** Servers can download your image instead of building it.

```bash
# Create Docker Hub account at https://hub.docker.com/

# Login from your computer
docker login

# Tag your image with your username
docker tag pageforge:latest yourname/pageforge:latest

# Push it to Docker Hub
docker push yourname/pageforge:latest

# Now servers can pull it:
docker pull yourname/pageforge:latest
```

#### Step 2: Run Container with Automatic Restart

**Why?** If container crashes, automatically restart it.

```bash
docker run \
  --restart always \
  -p 8000:8000 \
  --env-file .env.production \
  -v /var/log/pageforge:/app/logs \
  --name pageforge-prod \
  yourname/pageforge:latest
```

Breaking it down:
- `--restart always` — Restart automatically if it crashes
- `-p 8000:8000` — Expose port 8000
- `--env-file .env.production` — Load production environment variables
- `-v /var/log/pageforge:/app/logs` — Save logs to server disk
- `--name pageforge-prod` — Give it a friendly name
- `yourname/pageforge:latest` — Image to run

#### Step 3: Use Docker Compose for Multiple Services

**Why?** PageForge needs PostgreSQL too. Docker Compose runs both together.

Create `docker-compose.yml` in your project:

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15
    environment:
      POSTGRES_DB: pageforge
      POSTGRES_USER: pageforge_user
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    restart: always
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U pageforge_user"]
      interval: 10s
      timeout: 5s
      retries: 5

  pageforge:
    image: yourname/pageforge:latest
    environment:
      DATABASE_URL: postgresql://pageforge_user:${DB_PASSWORD}@postgres:5432/pageforge
      PAGEFORGE_API_KEY: ${PAGEFORGE_API_KEY}
      OPENAI_API_KEY: ${OPENAI_API_KEY}
      PIXELS_IMAGE_API: ${PIXELS_IMAGE_API}
    ports:
      - "8000:8000"
    depends_on:
      postgres:
        condition: service_healthy
    volumes:
      - ./logs:/app/logs
    restart: always

volumes:
  postgres_data:
```

Then run everything:

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f pageforge

# Stop everything
docker-compose down
```

---

### Production Best Practices

#### 1. Use Environment Variables (Not Hardcoded Secrets)

❌ **Bad:**
```dockerfile
ENV OPENAI_API_KEY=sk-proj-abc123
```

✅ **Good:**
```bash
docker run --env-file .env.production pageforge:latest
```

#### 2. Set Resource Limits

Prevent container from consuming all server resources:

```bash
docker run \
  --memory 1g \
  --cpus 1.5 \
  pageforge:latest
```

**Meaning**: Max 1GB RAM, max 1.5 CPU cores

#### 3. Use Healthchecks

PageForge Dockerfile already has this:

```dockerfile
HEALTHCHECK --interval=30s --timeout=10s \
    CMD python -c "import requests; requests.get('http://localhost:8000/health')"
```

Docker will:
- Check every 30 seconds if app is healthy
- Mark unhealthy if health check fails 3 times
- Can trigger automatic restart if configured

#### 4. Keep Logs Persistent

Don't lose logs when container stops:

```bash
docker run \
  -v /var/log/pageforge:/app/logs \
  pageforge:latest
```

Logs stay on server even after container stops.

#### 5. Use Volume for Database

Keep database data even if PostgreSQL container restarts:

```yaml
postgres:
  volumes:
    - postgres_data:/var/lib/postgresql/data

volumes:
  postgres_data:
```

#### 6. Pin Image Versions

❌ **Bad** (always latest, could change):
```bash
docker pull pageforge:latest
```

✅ **Good** (specific version):
```bash
docker pull pageforge:1.0.2
```

In docker-compose.yml:
```yaml
pageforge:
  image: yourname/pageforge:1.0.2
```

#### 7. Use Secrets for Sensitive Data

For production, don't store secrets in .env file:

```bash
# Use Docker secrets (if using Docker Swarm)
docker secret create db_password /path/to/secret.txt

# Or use environment variables from secure store
docker run -e OPENAI_API_KEY="$(aws secretsmanager get-secret-value ...)" ...
```

---

### Production Deployment Checklist

Before going live:

- [ ] Built and pushed image to Docker Hub
- [ ] Created `.env.production` with all secrets
- [ ] Tested with `docker-compose up -d`
- [ ] Verified healthchecks are working
- [ ] Set up log rotation (prevents disk full)
- [ ] Configured database backups
- [ ] Tested container restart behavior
- [ ] Set up monitoring/alerting
- [ ] Documented how to deploy updates
- [ ] Practiced rollback procedure
- [ ] Security scan of Docker image
- [ ] Load tested with production traffic patterns

---

### Common Production Tasks

#### Update to New Version

```bash
# 1. Build new version
docker build -t yourname/pageforge:1.0.3 .

# 2. Push to Docker Hub
docker push yourname/pageforge:1.0.3

# 3. Update docker-compose.yml with new version
# Change: image: yourname/pageforge:1.0.2
# To:     image: yourname/pageforge:1.0.3

# 4. Restart with new version
docker-compose pull
docker-compose up -d

# Old container stops, new one starts
```

#### View Logs

```bash
# Last 100 lines
docker-compose logs pageforge --tail 100

# Follow logs live
docker-compose logs -f pageforge

# Or directly on server
tail -f /var/log/pageforge/*.log
```

#### Stop and Backup

```bash
# Backup database
docker-compose exec postgres pg_dump -U pageforge_user pageforge > backup.sql

# Stop everything (data preserved)
docker-compose down

# Start everything
docker-compose up -d
```

#### Scale Horizontally (Advanced)

Run multiple PageForge instances:

```yaml
services:
  pageforge-1:
    image: yourname/pageforge:latest
    ports:
      - "8001:8000"

  pageforge-2:
    image: yourname/pageforge:latest
    ports:
      - "8002:8000"

  nginx:
    image: nginx
    ports:
      - "80:80"
    # Routes traffic to pageforge-1 and pageforge-2
```

---

### Production Monitoring

#### Health Check Status

```bash
# Check if container is healthy
docker ps

# Output shows: (healthy) or (unhealthy)
STATUS: Up 2 hours (healthy)
```

#### CPU and Memory Usage

```bash
# View resource usage
docker stats pageforge

# Output:
# CONTAINER   CPU %   MEM USAGE
# pageforge   1.2%    256 MiB
```

#### Container Logs for Errors

```bash
# Watch for errors
docker-compose logs pageforge | grep -i error

# Or specific errors
docker-compose logs pageforge | grep "Traceback"
```

---

### Production on Different Cloud Platforms

We cover detailed setup in [DEPLOYMENT.md](DEPLOYMENT.md), but here's the Docker part:

#### AWS EC2
```bash
# SSH to server
ssh -i key.pem ec2-user@server-ip

# Install Docker
sudo yum install docker

# Pull and run image
docker pull yourname/pageforge:latest
docker run -d -p 8000:8000 yourname/pageforge:latest
```

#### Heroku
```bash
# Heroku can read Dockerfile automatically
git push heroku main
# Heroku builds and deploys
```

#### Google Cloud Run
```bash
# Push to Google Container Registry
docker tag pageforge:latest gcr.io/project/pageforge:latest
docker push gcr.io/project/pageforge:latest

# Deploy from registry
gcloud run deploy pageforge --image gcr.io/project/pageforge:latest
```

#### Docker Swarm (Self-Hosted)
```bash
# Deploy to cluster
docker stack deploy -c docker-compose.yml pageforge
```

---

### Production Troubleshooting

#### Container Keeps Restarting

```bash
# Check logs for errors
docker logs pageforge

# Check if it's crashing immediately
docker ps -a
# If STATUS shows "Exited" quickly, check logs

# Common causes:
# - Missing environment variables
# - Database not ready
# - Port already in use
```

#### Out of Disk Space

```bash
# Clean up old images and containers
docker image prune -a
docker container prune

# Check disk usage
docker system df
```

#### Database Connection Issues in Production

```bash
# Verify database is accessible from container
docker-compose exec pageforge \
  python -c "import psycopg2; psycopg2.connect('postgresql://...')"

# Check network connectivity
docker-compose exec pageforge \
  curl -I http://postgres:5432
```

---

### Summary: Local vs. Production

**Local**
```bash
docker run -p 8000:8000 pageforge:latest
# Simple, manual
```

**Production**
```yaml
# docker-compose.yml
version: '3.8'
services:
  postgres:
    # Database with automatic restarts
  pageforge:
    # App with healthchecks, logging, resource limits
```

**Key differences:**
- Automatic restarts
- Persistent logging
- Resource limits
- Multiple services
- Database backups
- Monitoring

---


