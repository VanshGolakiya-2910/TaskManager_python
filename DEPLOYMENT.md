# Deployment Guide
## TaskManager — Python + PostgreSQL + React

---

## Contents

1. [Architecture Overview](#architecture-overview)
2. [Local Development (Docker Postgres + Host Backend)](#local-development)
3. [Running on a New Machine — Step by Step](#running-on-a-new-machine)
4. [Production Deployment](#production-deployment)
5. [HTTPS / TLS Setup](#https--tls-setup)
6. [Environment Variable Reference](#environment-variable-reference)
7. [Database Operations](#database-operations)
8. [Health Checks & Monitoring](#health-checks--monitoring)
9. [File Upload Persistence](#file-upload-persistence)
10. [Troubleshooting](#troubleshooting)

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────┐
│  Development                                         │
│                                                      │
│  [React Vite]       ──► localhost:5173               │
│  [Python server]   ──► localhost:3000                │
│  [Docker Postgres] ──► localhost:5433 (host port)    │
│                        5432          (container port)│
└─────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────┐
│  Production (all services in Docker)                 │
│                                                      │
│  Internet ──► Nginx :80/:443                         │
│               ├── /        → React static files      │
│               └── /api/*   → Python backend :3000    │
│                               └── PostgreSQL :5432   │
│                                    (internal only)   │
└─────────────────────────────────────────────────────┘
```

### Port mapping

| Service       | Dev (host) | Prod (host) | Container |
|---------------|-----------|-------------|-----------|
| Frontend      | 5173      | 80 / 443    | 80        |
| Python API    | 3000      | internal    | 3000      |
| PostgreSQL    | 5433      | internal    | 5432      |

---

## Local Development

### Prerequisites

| Tool          | Minimum version | Check              |
|---------------|-----------------|--------------------|
| Docker Engine | 24+             | `docker --version` |
| Docker Compose| v2 (plugin)     | `docker compose version` |
| Python        | 3.10+           | `python3 --version` |
| Node.js       | 18+             | `node --version`   |

### Step 1 — Clone the repository

```bash
git clone https://github.com/VanshGolakiya-2910/Taskmanger.git
cd Taskmanger
```

### Step 2 — Start PostgreSQL in Docker

```bash
# Start (first run pulls postgres:16-alpine and creates the schema automatically)
docker compose --env-file .env.docker up -d

# Verify it is healthy
docker ps
# Expected: taskmanager_db_dev   Up X seconds (healthy)   0.0.0.0:5433->5432/tcp
```

> **Port note:** `5433` is used on the host so it does not conflict with any
> locally-installed PostgreSQL on `5432`. The database inside the container
> always listens on `5432`.

### Step 3 — Configure the Python backend

```bash
# The .env file is already pre-filled for Docker dev; nothing to change
cat python_backend/.env
```

If you need to change the password, edit **both** `.env.docker` and
`python_backend/.env` (they must stay in sync for dev).

### Step 4 — Install Python dependencies

```bash
pip install -r python_backend/requirements.txt
# Or on systems that require the flag:
pip install -r python_backend/requirements.txt --break-system-packages
```

### Step 5 — Start the Python backend

```bash
cd python_backend
python3 server.py
# [db] Connected to PostgreSQL at localhost:5433/taskmanager
# [server] Python Task Manager API running on http://0.0.0.0:3000
```

### Step 6 — Start the frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
# ➜  Local:   http://localhost:5173/
```

Open **http://localhost:5173** in a browser.

### Stopping

```bash
# Ctrl-C in each terminal to stop backend and frontend

# Stop Postgres (data volume is preserved)
docker compose --env-file .env.docker down

# Stop Postgres AND wipe all data (clean slate)
docker compose --env-file .env.docker down -v
```

---

## Running on a New Machine

Follow the exact same steps as [Local Development](#local-development) above.
The only differences to be aware of:

1. **Python packages** — run `pip install -r python_backend/requirements.txt`
   on each new machine. The packages are **not** committed to the repo.

2. **Port 5433 might still be taken** — change `DB_PORT` in `.env.docker`
   and `DB_PORT` in `python_backend/.env` to any free port (e.g. `5434`).

3. **Schema is applied automatically** — Postgres runs
   `python_backend/database/schema.sql` on first boot via
   `/docker-entrypoint-initdb.d/`. You do **not** need to run psql manually.

4. **Secrets in dev** — the repo ships with `devpassword` hard-coded in
   `.env.docker` and `python_backend/.env`. This is intentional for local
   development. **Never use these values in production.**

---

## Production Deployment

### Prerequisites on the production server

```bash
# Ubuntu / Debian
sudo apt update
sudo apt install -y docker.io docker-compose-plugin git
sudo usermod -aG docker $USER   # then log out and back in
```

### Step 1 — Clone the repository

```bash
git clone https://github.com/VanshGolakiya-2910/Taskmanger.git
cd Taskmanger
```

### Step 2 — Create production secrets

```bash
cp .env.prod.example .env.prod
```

Edit `.env.prod` with real values:

```dotenv
DB_NAME=taskmanager
DB_USER=taskmanager_user
DB_PASSWORD=<strong-random-password>       # openssl rand -hex 32
JWT_ACCESS_SECRET=<64-char-random-string>  # openssl rand -hex 32
JWT_REFRESH_SECRET=<64-char-random-string> # openssl rand -hex 32
ALLOWED_ORIGINS=https://yourdomain.com
```

Generate secrets safely:

```bash
openssl rand -hex 32   # run 3× and use each output for the three secret fields
```

### Step 3 — Build and start all services

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

This builds:
- **PostgreSQL** from `postgres:16-alpine` (schema auto-applied on first boot)
- **Python backend** from `python_backend/Dockerfile`
- **React frontend** from `frontend/Dockerfile` (Vite build + nginx)

### Step 4 — Verify all containers are running

```bash
docker compose -f docker-compose.prod.yml ps
```

Expected output:

```
NAME                          STATUS
taskmanager_db_prod           Up (healthy)
taskmanager_backend_prod      Up
taskmanager_frontend_prod     Up
```

### Step 5 — Open firewall ports

```bash
# Allow HTTP (and HTTPS if configured)
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
```

The application is now reachable on **http://\<server-ip\>**.

### Updating to a new version

```bash
git pull
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
# Old containers are replaced; data volumes are preserved
```

---

## HTTPS / TLS Setup

### Option A — Certbot (Let's Encrypt) on the host

```bash
sudo apt install certbot
sudo certbot certonly --standalone -d yourdomain.com

# Certificates land at:
# /etc/letsencrypt/live/yourdomain.com/fullchain.pem
# /etc/letsencrypt/live/yourdomain.com/privkey.pem
```

Mount the certs into the frontend container by adding to
`docker-compose.prod.yml` under `frontend.volumes`:

```yaml
volumes:
  - ./nginx/frontend.nginx.conf:/etc/nginx/conf.d/default.conf:ro
  - /etc/letsencrypt:/etc/letsencrypt:ro
```

Update `nginx/frontend.nginx.conf`:

```nginx
server {
    listen 80;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name yourdomain.com;

    ssl_certificate     /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
    ssl_protocols       TLSv1.2 TLSv1.3;
    ssl_ciphers         HIGH:!aNULL:!MD5;

    root  /usr/share/nginx/html;
    index index.html;

    location / { try_files $uri $uri/ /index.html; }

    location /api/ {
        proxy_pass http://backend:3000;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_pass_header Set-Cookie;
    }

    client_max_body_size 10m;
}
```

Also expose port 443 in `docker-compose.prod.yml`:

```yaml
frontend:
  ports:
    - "80:80"
    - "443:443"
```

### Option B — Cloudflare Tunnel (zero-config TLS)

If you use Cloudflare, you can run a `cloudflared` tunnel that routes HTTPS
traffic to the Docker nginx on port 80. No certificate management required.

---

## Environment Variable Reference

### `python_backend/.env` (dev) / injected by docker-compose (prod)

| Variable             | Description                                        | Example                       |
|----------------------|----------------------------------------------------|-------------------------------|
| `DB_HOST`            | Postgres hostname. `localhost` for dev, `db` for Docker prod | `localhost` |
| `DB_PORT`            | Postgres port on the host. `5433` for Docker dev, `5432` for prod | `5433` |
| `DB_NAME`            | Database name                                      | `taskmanager`                 |
| `DB_USER`            | Postgres username                                  | `postgres`                    |
| `DB_PASSWORD`        | Postgres password                                  | `devpassword`                 |
| `JWT_ACCESS_SECRET`  | Secret for signing access tokens (15 min TTL)      | 64-char random                |
| `JWT_REFRESH_SECRET` | Secret for signing refresh tokens (7 day TTL)      | 64-char random                |
| `PORT`               | Port the Python HTTP server listens on             | `3000`                        |
| `NODE_ENV`           | `development` or `production`                      | `development`                 |
| `ALLOWED_ORIGINS`    | Comma-separated CORS origins                       | `http://localhost:5173`        |
| `UPLOAD_DIR`         | Relative path for file uploads inside the container | `uploads`                    |

### `.env.docker` (dev Postgres only)

| Variable      | Description                   | Default       |
|---------------|-------------------------------|---------------|
| `DB_NAME`     | Database to create            | `taskmanager` |
| `DB_USER`     | Postgres superuser            | `postgres`    |
| `DB_PASSWORD` | Postgres password             | `devpassword` |
| `DB_PORT`     | Host port to map Postgres to  | `5433`        |

---

## Database Operations

### Connect to the running container

```bash
# Dev
docker exec -it taskmanager_db_dev psql -U postgres -d taskmanager

# Prod
docker exec -it taskmanager_db_prod psql -U taskmanager_user -d taskmanager
```

### Manual schema apply (if not done automatically)

```bash
docker exec -i taskmanager_db_dev psql -U postgres -d taskmanager \
  < python_backend/database/schema.sql
```

### Backup

```bash
# Dev
docker exec taskmanager_db_dev pg_dump -U postgres taskmanager > backup_$(date +%F).sql

# Prod
docker exec taskmanager_db_prod pg_dump -U taskmanager_user taskmanager > backup_$(date +%F).sql
```

### Restore

```bash
docker exec -i taskmanager_db_dev psql -U postgres taskmanager < backup_2026-02-21.sql
```

### Reset dev database

```bash
docker compose --env-file .env.docker down -v   # removes pg_data_dev volume
docker compose --env-file .env.docker up -d     # recreates with fresh schema
```

---

## Health Checks & Monitoring

### Container status

```bash
docker compose --env-file .env.docker ps          # dev
docker compose -f docker-compose.prod.yml ps      # prod
```

### Logs

```bash
# All services
docker compose -f docker-compose.prod.yml logs -f

# Specific service
docker compose -f docker-compose.prod.yml logs -f backend
docker compose -f docker-compose.prod.yml logs -f db
```

### API health check

```bash
curl -s http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{}' | python3 -m json.tool
# Returns 400 (Bad Request) — confirms server is alive and responding
```

---

## File Upload Persistence

Uploaded files are stored in a Docker volume (`uploads_data`) in production and
in `python_backend/uploads/` on the host in development.

**In production**, the volume persists across container restarts and upgrades.
To back up uploads:

```bash
# Copy from volume to host
docker cp taskmanager_backend_prod:/app/uploads ./uploads_backup_$(date +%F)
```

---

## Troubleshooting

### `address already in use` on port 5433

Change `DB_PORT` in `.env.docker` (and `DB_PORT` in `python_backend/.env`) to
any free port, e.g. `5434`:

```bash
# .env.docker
DB_PORT=5434

# python_backend/.env
DB_PORT=5434
```

Then restart: `docker compose --env-file .env.docker down && docker compose --env-file .env.docker up -d`

### Python backend cannot connect to Postgres

1. Confirm the container is healthy: `docker ps`
2. Confirm `DB_PORT` in `python_backend/.env` matches the host port in
   `docker-compose.yml`.
3. Confirm the password in `python_backend/.env` matches `DB_PASSWORD` in
   `.env.docker`.

### Schema not applied on first boot

The `docker-entrypoint-initdb.d/` mechanism only runs on a **fresh** volume.
If you have an existing volume without tables, reset it:

```bash
docker compose --env-file .env.docker down -v
docker compose --env-file .env.docker up -d
```

### `ModuleNotFoundError` for Python packages

```bash
pip install -r python_backend/requirements.txt --break-system-packages
```

### Production containers not starting

```bash
docker compose -f docker-compose.prod.yml logs backend
# Most likely cause: missing or wrong .env.prod values
```
