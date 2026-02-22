# Migration Run Guide
## Node.js → Python + PostgreSQL

---

## Stack Summary

| Layer      | Before                    | After                           |
|------------|---------------------------|---------------------------------|
| Backend    | Node.js / Express         | Python 3.12 / stdlib http.server |
| Database   | MySQL (mysql2)            | PostgreSQL (psycopg2)           |
| Frontend   | React / Vite              | React / Vite (unchanged)        |
| Real-time  | Socket.io                 | Removed (no-op stub)            |
| Cache      | Redis (optional)          | Removed (direct DB queries)     |

---

## Prerequisites

- Python 3.10+
- PostgreSQL 14+
- Node.js 18+ (frontend only)

---

## 1. PostgreSQL Setup

```bash
# Start PostgreSQL (if not running)
sudo service postgresql start

# Create database and user
sudo -u postgres psql <<EOF
CREATE DATABASE taskmanager;
CREATE USER taskuser WITH PASSWORD 'yourpassword';
GRANT ALL PRIVILEGES ON DATABASE taskmanager TO taskuser;
\c taskmanager
GRANT ALL ON SCHEMA public TO taskuser;
EOF

# Apply schema
psql -U taskuser -d taskmanager -f python_backend/database/schema.sql
```

---

## 2. Configure Python Backend

```bash
cd python_backend

# Copy example env and fill in your values
cp .env.example .env
```

Edit `python_backend/.env`:
```dotenv
DB_HOST=localhost
DB_PORT=5432
DB_NAME=taskmanager
DB_USER=taskuser
DB_PASSWORD=yourpassword

JWT_ACCESS_SECRET=some_long_random_access_secret
JWT_REFRESH_SECRET=some_long_random_refresh_secret

PORT=3000
NODE_ENV=development

ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

UPLOAD_DIR=uploads
```

---

## 3. Install Python Dependencies

```bash
cd python_backend
pip install -r requirements.txt
```

Or system Python:
```bash
pip install psycopg2-binary PyJWT bcrypt python-dotenv
```

---

## 4. Run Python Backend

```bash
cd python_backend
python3 server.py
```

Expected output:
```
[db] Connected to PostgreSQL at localhost:5432/taskmanager
[server] Python Task Manager API running on http://0.0.0.0:3000
[server] Environment: development
```

---

## 5. Configure Frontend

The `frontend/.env` already points to the Python backend:
```dotenv
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

---

## 6. Run Frontend

```bash
cd frontend
npm install
npm run dev
```

Open: http://localhost:5173

---

## 7. Quick API Smoke Test (curl)

```bash
# Register
curl -s -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@test.com","password":"pass123","role":"manager"}' | python3 -m json.tool

# Login
curl -s -c cookies.txt -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@test.com","password":"pass123"}' | python3 -m json.tool

# Get current user (use token from login response)
TOKEN="<accessToken from login>"
curl -s -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/api/v1/users/me | python3 -m json.tool
```

---

## 8. What Changed (Full Diff Summary)

### Backend — Replaced entirely
- `backend/` (Node.js) → `python_backend/` (Python stdlib)
- All 24 API endpoints preserved with identical paths, methods, and JSON shapes
- JWT auth: HTTP-only cookie + Bearer header + DB refresh token rotation — **identical**
- File uploads: local disk `/uploads` — **identical**

### Database — Schema converted
- MySQL `AUTO_INCREMENT` → PostgreSQL `SERIAL`
- MySQL `ENUM(...)` → PostgreSQL native ENUM types
- MySQL `ENGINE=InnoDB` → removed
- `TIMESTAMP` → `TIMESTAMPTZ`
- `GROUP_CONCAT` → `STRING_AGG` (in query, not schema)
- All table names, column names, and relationships **identical**

### Socket — Removed
- **Backend:** `realtime/socket.server.js` and `realtime/events.js` not ported
- All `emitToProject()` calls removed from services (task, file, comment)
- **Frontend:** `utils/socket.js` replaced with no-op stub
  - Same export surface, all functions silently do nothing
  - No socket.io connection is ever attempted
  - Chat UI remains visible but non-functional
  - No component, layout, or styling changed

### Redis — Removed
- **Backend:** `config/redis.js` not ported
- All `cache.get()` / `cache.set()` calls removed from services
- Functionality replaced with direct PostgreSQL queries
- No data integrity impact (Redis was optional cache)

### Frontend — Minimal changes only
| File | Change | Reason |
|------|--------|--------|
| `frontend/.env` | Port 5000 → 3000 | Python server port |
| `frontend/src/utils/socket.js` | Replaced with no-op stub | No socket server on Python backend |

---

## 9. Project Structure

```
python_backend/
├── server.py              ← HTTP server entry point
├── router.py              ← Regex-based manual router (32 routes)
├── config.py              ← All env vars and constants
├── requirements.txt
├── .env                   ← Your local config
├── database/
│   ├── connection.py      ← psycopg2 ThreadedConnectionPool
│   └── schema.sql         ← PostgreSQL schema
├── controllers/           ← One file per route group
│   ├── auth_controller.py
│   ├── user_controller.py
│   ├── project_controller.py
│   ├── task_controller.py
│   ├── comment_controller.py
│   └── file_controller.py
├── middlewares/
│   ├── auth_middleware.py         ← JWT verify (cookie + Bearer)
│   ├── role_middleware.py         ← authorize_roles()
│   └── project_scope_middleware.py ← project membership check
├── services/              ← All business logic + DB queries
│   ├── auth_service.py
│   ├── user_service.py
│   ├── project_service.py
│   ├── task_service.py
│   ├── comment_service.py
│   └── file_service.py
└── utils/
    ├── api_error.py       ← ApiError exception class
    ├── response.py        ← JSON envelope + send_json()
    ├── password.py        ← bcrypt hash/compare
    ├── token.py           ← PyJWT generate/verify
    ├── task_rules.py      ← Status flow + RBAC rules
    └── request_parser.py  ← Cookie, body, multipart parsing
```
