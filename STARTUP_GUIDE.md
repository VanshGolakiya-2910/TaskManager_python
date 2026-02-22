# TaskFlow Startup Guide

This guide explains how to get the project running on a new system.

## What matters
- Main runtime code: python_backend and frontend_html
- Other folders (backend, frontend) are reference only and not used to run the app

## Prerequisites
- Python 3.8+
- PostgreSQL 13+
- Node.js 14+ (only for running frontend_html tests)
- Git
- Docker + Docker Compose (optional, for scripts and docker setup)

## 1) Clone and enter the repo
```bash
git clone <your-repo-url>
cd Taskmanger
```

## 2) Quick start (recommended)
Use the provided scripts to start everything with one command.

### Start the full dev stack
```bash
./start-dev.sh
```

This starts:
- PostgreSQL in Docker on localhost:5433
- Python API on http://localhost:3000
- HTML frontend on http://localhost:8000

### Start without the UI
```bash
./start-dev.sh --no-ui
```

### Stop the stack
```bash
./stop-dev.sh
```

### Keep the database running
```bash
./stop-dev.sh --keep-db
```

Logs are written to:
- .logs/backend.log
- .logs/frontend.log

## 3) Manual setup (when not using scripts)

### Database setup (PostgreSQL)
Create the database and apply the schema:
```bash
createdb taskmanager
psql -U postgres -d taskmanager -f python_backend/database/schema.sql
```

If you use a different DB name or user, update the .env file in python_backend.

### Backend setup (python_backend)
```bash
cd python_backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Create the environment file:
```bash
cp .env.example .env
```

Edit python_backend/.env to match your DB credentials:
```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=taskmanager
DB_USER=postgres
DB_PASSWORD=your_password

PORT=3000
NODE_ENV=development

JWT_ACCESS_SECRET=change_me_access
JWT_REFRESH_SECRET=change_me_refresh
```

Start the backend server:
```bash
python server.py
```

The API runs at http://localhost:3000

### Frontend setup (frontend_html)
Open a new terminal:
```bash
cd frontend_html
python -m http.server 8000
```

Open http://localhost:8000 in the browser.

### Optional: run frontend tests
```bash
cd frontend_html
npm install
npm test
```

## 4) Docker-only options

### Development database only (Docker)
Use docker-compose.yml to run Postgres in a container, with backend/frontend on your host.
```bash
docker compose up -d
```

This maps Postgres to localhost:5433. Update python_backend/.env with:
```
DB_HOST=localhost
DB_PORT=5433
```

Stop the container:
```bash
docker compose down
```

### Full production stack (Docker)
This runs PostgreSQL + Python backend + React frontend (nginx).
```bash
cp .env.prod.example .env.prod
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

View logs:
```bash
docker compose -f docker-compose.prod.yml logs -f
```

Stop:
```bash
docker compose -f docker-compose.prod.yml down
```

## 5) Verify the system
- Open the frontend at http://localhost:8000
- The backend should respond at http://localhost:3000/api/v1

## Demo credentials (for quick login)
Use these credentials after the stack is running:
- Email: admin@taskmanager.com
- Password: admin123
- Role: manager

## First login smoke test
1. Open http://localhost:8000
2. Log in with the demo credentials above
3. Confirm you land on the dashboard
4. Open the browser dev tools and verify no errors in console
5. Visit http://localhost:3000/api/v1/users/me with the access token to verify auth

## Common issues
- Port conflict: change PORT in python_backend/.env
- DB auth errors: verify DB_USER, DB_PASSWORD, and DB_NAME
- CORS: ensure frontend uses the same backend base URL

## Notes
- Run the project only from python_backend and frontend_html.
- The backend and frontend folders are kept for reference and are not part of the runtime.
