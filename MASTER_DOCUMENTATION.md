# TaskFlow - Complete System Documentation

## Table of Contents
1. [Architecture Overview](#architecture-overview)
2. [Technology Stack](#technology-stack)
3. [System Flow](#system-flow)
4. [API Endpoints](#api-endpoints)
5. [Database Schema](#database-schema)
6. [Authentication & Authorization](#authentication--authorization)
7. [Directory Structure](#directory-structure)
8. [Feature Specifications](#feature-specifications)
9. [Setup & Deployment](#setup--deployment)
10. [Testing Documentation](#testing-documentation)

---

## Architecture Overview

### System Architecture
```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (HTML/JS/CSS)                   │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ Pure HTML, CSS, JavaScript (No Framework Dependencies) ││
│  │ - Single Page Application (SPA)                        ││
│  │ - Client-side routing with Auth middleware              ││
│  │ - LocalStorage for caching                              ││
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
                            ↓
                    [REST API via HTTP]
                            ↓
┌─────────────────────────────────────────────────────────────┐
│                  Backend (Python HTTP Server)               │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ Python stdlib http.server (No framework)                ││
│  │ - Manual URL routing with regex patterns                ││
│  │ - Middleware chain for auth/validation                  ││
│  │ - Request/response JSON handling                        ││
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│              Database (PostgreSQL 13+)                      │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ - 7 core tables (users, projects, tasks, etc.)          ││
│  │ - ENUM types for roles, statuses, priorities            ││
│  │ - Foreign key relationships with cascading               ││
│  │ - Timezone-aware timestamps                             ││
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

### Key Characteristics
- **Minimalist Architecture**: No frameworks, plain stdlib + utility libraries
- **Stateless Backend**: Requests processed independently via JWT
- **Client-Side State Management**: Auth, user data, and theme stored in localStorage
- **Role-Based Access Control**: Three user roles (manager, project_manager, member)
- **Project Scoping**: Projects contain members with specific roles and tasks

---

## Technology Stack

### Backend
| Component | Technology | Version | Purpose |
|-----------|-----------|---------|---------|
| Runtime | Python | 3.8+ | Server execution |
| HTTP Server | Python stdlib http.server | Built-in | Request handling |
| Database | PostgreSQL | 13+ | Relational data storage |
| Auth | JWT (PyJWT) | 2.8.0 | Token-based authentication |
| Password Hash | bcrypt | 4.1.2 | Secure password hashing |
| DB Driver | psycopg2-binary | 2.9.9 | PostgreSQL adapter |
| Config | python-dotenv | 1.0.1 | Environment variable loading |

### Frontend
| Component | Technology | Purpose |
|-----------|-----------|---------|
| Markup | HTML5 | Page structure |
| Styling | CSS3 | Responsive design (Tailwind-inspired) |
| Logic | Vanilla JavaScript (ES6+) | Application functionality |
| Testing | Jest | Unit/integration testing |
| Build System | None | Pure files, no compilation |

### DevOps
| Tool | Purpose |
|------|---------|
| Docker | Containerization |
| Docker Compose | Multi-container orchestration |
| Nginx | Reverse proxy / static file serving |
| Python http.server | Development server |

### Dependencies Summary
**Backend**: `psycopg2-binary`, `PyJWT`, `bcrypt`, `python-dotenv`
**Frontend**: `@babel/preset-env`, `jest`, `jest-environment-jsdom`, `jest-localstorage-mock`

---

## System Flow

### 1. Authentication Flow

#### Registration
```
1. User → Frontend: Registration form (email, password, name, role)
2. Frontend → Backend: POST /api/v1/auth/register
3. Backend: Hash password with bcrypt
4. Backend: Insert user into database
5. Backend → Frontend: Success response with JWT tokens
6. Frontend: Store tokens + user in localStorage
7. Frontend → User: Redirect to dashboard
```

#### Login
```
1. User → Frontend: Login form (email, password)
2. Frontend → Backend: POST /api/v1/auth/login
3. Backend: Verify credentials (password hash check)
4. Backend → Frontend: JWT (access + refresh tokens)
5. Frontend: Store tokens + user data in localStorage
6. Frontend: Set auth header for future requests
7. Frontend → User: Navigate to dashboard
```

#### Token Refresh
```
1. Frontend detects expired access token
2. Frontend → Backend: POST /api/v1/auth/refresh (with refresh token)
3. Backend: Validate refresh token
4. Backend → Frontend: New access token
5. Frontend: Update stored token
6. Frontend: Retry original request
```

#### Logout
```
1. User → Frontend: Click logout
2. Frontend: Clear localStorage
3. Frontend: Clear auth headers
4. Frontend: Redirect to /login
5. Backend: Optional—can invalidate token server-side
```

### 2. Application Flow

#### Dashboard (Authenticated User)
```
1. Frontend loads / → checks Auth.isAuthenticated()
2. If authenticated: Load dashboard
   - Fetch user projects (GET /api/v1/projects/my)
   - Fetch assigned tasks (GET /api/v1/tasks/project/:projectId/my)
   - Display summary cards and quick links
   - Sidebar: Navigation menu (Projects, Tasks, Users, Settings)
3. If not authenticated: Redirect to login
```

#### Project Management
```
1. User views projects (GET /api/v1/projects/my)
2. User creates project (POST /api/v1/projects)
3. User adds members (POST /api/v1/projects/:projectId/members)
4. Backend enforces: User must be manager/project_manager
5. Backend enforces: Added member must exist in system
6. Frontend displays project board, member list, file/comment areas
```

#### Task Management
```
1. User views tasks (GET /api/v1/tasks/project/:projectId)
2. User creates task (POST /api/v1/tasks/project/:projectId)
3. User updates task status (PATCH /api/v1/tasks/project/:projectId/:taskId/status)
4. Backend enforces: User must be project member
5. Backend enforces: Task status is valid (backlog, todo, in_progress, blocked, in_review, done)
6. Frontend updates Kanban board or task list in real-time
```

#### File Handling
```
1. User uploads file to task/project (POST /api/v1/files/projects/:projectId/tasks/:taskId/upload)
2. Backend: Store file in uploads/ directory with UUID name
3. Backend: Metadata stored in database
4. Frontend: Display file list or attach to task
5. User downloads file (GET /api/v1/files/:fileId/download)
6. Backend: Stream file from disk
```

---

## API Endpoints

### Base URL
```
http://localhost:3000/api/v1
```

### Authentication Endpoints

#### Register
- **POST** `/auth/register`
- **Body**: `{ email, password, name, role }`
- **Response**: `{ accessToken, refreshToken, user }`
- **Auth Required**: No
- **Roles Allowed**: All

#### Login
- **POST** `/auth/login`
- **Body**: `{ email, password }`
- **Response**: `{ accessToken, refreshToken, user }`
- **Auth Required**: No
- **Roles Allowed**: All

#### Refresh Token
- **POST** `/auth/refresh`
- **Body**: `{ refreshToken }`
- **Response**: `{ accessToken }`
- **Auth Required**: No
- **Roles Allowed**: All

#### Logout
- **POST** `/auth/logout`
- **Body**: None
- **Response**: `{ success: true }`
- **Auth Required**: Yes
- **Roles Allowed**: All

#### Forgot Password
- **POST** `/auth/forgot-password`
- **Body**: `{ email }`
- **Response**: `{ success: true, message: "Reset link sent" }`
- **Auth Required**: No
- **Roles Allowed**: All

#### Reset Password
- **POST** `/auth/reset-password`
- **Body**: `{ token, newPassword }`
- **Response**: `{ success: true }`
- **Auth Required**: No
- **Roles Allowed**: All

---

### User Endpoints

#### Get Current User
- **GET** `/users/me`
- **Auth Required**: Yes
- **Roles Allowed**: All
- **Response**: `user { id, email, name, role, createdAt }`

#### Get All Users
- **GET** `/users`
- **Auth Required**: Yes
- **Roles Allowed**: `manager`, `project_manager`
- **Response**: `[ user, ... ]`
- **Query Params**: Optional filters

#### Get Available Users
- **GET** `/users/available`
- **Auth Required**: Yes
- **Roles Allowed**: `manager`, `project_manager`
- **Response**: `[ user, ... ]`
- **Notes**: Users not yet in project

#### Create User
- **POST** `/users/create`
- **Auth Required**: Yes
- **Roles Allowed**: `manager`, `project_manager`
- **Body**: `{ email, password, name, role }`
- **Response**: `user { id, email, name, role, createdAt }`

#### Update User Profile
- **PUT** `/users/me`
- **Auth Required**: Yes
- **Roles Allowed**: All
- **Body**: `{ name, email, theme, ... }`
- **Response**: `user { id, email, name, ... }`

---

### Project Endpoints

#### Get My Projects
- **GET** `/projects/my`
- **Auth Required**: Yes
- **Roles Allowed**: All
- **Response**: `[ { id, name, createdBy, members, createdAt }, ... ]`

#### Create Project
- **POST** `/projects`
- **Auth Required**: Yes
- **Roles Allowed**: `manager`, `project_manager`
- **Body**: `{ name, description }`
- **Response**: `{ id, name, createdBy, createdAt }`

#### Get Project Details
- **GET** `/projects/:projectId`
- **Auth Required**: Yes
- **Roles Allowed**: All (must be member or creator)
- **Response**: `{ id, name, createdBy, members, tasks, files, stats }`

#### Get Project Members
- **GET** `/projects/:projectId/members`
- **Auth Required**: Yes
- **Response**: `[ { userId, role, joinedAt }, ... ]`

#### Add Project Member
- **POST** `/projects/:projectId/members`
- **Auth Required**: Yes
- **Roles Allowed**: Project owner/manager
- **Body**: `{ userId, projectRole }`
- **Response**: `{ userId, projectRole, joinedAt }`

#### Remove Project Member
- **DELETE** `/projects/:projectId/members/:userId`
- **Auth Required**: Yes
- **Roles Allowed**: Project owner/manager
- **Response**: `{ success: true }`

#### Transfer Project Ownership
- **POST** `/projects/:projectId/transfer`
- **Auth Required**: Yes
- **Roles Allowed**: Project owner
- **Body**: `{ newOwnerId }`
- **Response**: `{ success: true, newOwner }`

---

### Task Endpoints

#### Get All Project Tasks
- **GET** `/tasks/project/:projectId`
- **Auth Required**: Yes
- **Response**: `[ task, ... ]`
- **Query Params**: `status`, `priority`, `assignedTo`

#### Get My Assigned Tasks
- **GET** `/tasks/project/:projectId/my`
- **Auth Required**: Yes
- **Response**: `[ task, ... ]`
- **Notes**: Only tasks assigned to current user

#### Create Task
- **POST** `/tasks/project/:projectId`
- **Auth Required**: Yes
- **Roles Allowed**: Project members
- **Body**: `{ title, description, assignedTo, priority, dueDate }`
- **Response**: `{ id, title, status, priority, assignedTo, projectId, createdAt }`

#### Get Task Details
- **GET** `/tasks/project/:projectId/:taskId`
- **Auth Required**: Yes
- **Response**: `{ id, title, description, status, priority, assignedTo, comments, files, ... }`

#### Update Task Status
- **PATCH** `/tasks/project/:projectId/:taskId/status`
- **Auth Required**: Yes
- **Body**: `{ status }` (e.g., "in_progress", "done")
- **Response**: `{ id, title, status, updatedAt }`
- **Valid Statuses**: `backlog`, `todo`, `in_progress`, `blocked`, `in_review`, `done`

#### Delete Task
- **DELETE** `/tasks/project/:projectId/:taskId`
- **Auth Required**: Yes
- **Roles Allowed**: Project owner/task creator
- **Response**: `{ success: true }`

---

### Comment Endpoints

#### Add Comment
- **POST** `/comments/projects/:projectId/tasks/:taskId`
- **Auth Required**: Yes
- **Body**: `{ content }`
- **Response**: `{ id, taskId, userId, content, createdAt }`

#### Get Task Comments
- **GET** `/comments/projects/:projectId/tasks/:taskId`
- **Auth Required**: Yes
- **Response**: `[ { id, userId, userName, content, createdAt }, ... ]`

---

### File Endpoints

#### Upload File to Task
- **POST** `/files/projects/:projectId/tasks/:taskId/upload`
- **Auth Required**: Yes
- **Body**: FormData with `file` field
- **Response**: `{ fileId, fileName, fileSize, uploadedAt }`

#### Upload File to Project
- **POST** `/files/projects/:projectId/upload`
- **Auth Required**: Yes
- **Body**: FormData with `file` field
- **Response**: `{ fileId, fileName, fileSize, uploadedAt }`

#### Get Task Files
- **GET** `/files/projects/:projectId/tasks/:taskId`
- **Auth Required**: Yes
- **Response**: `[ { id, name, size, uploadedAt, uploadedBy }, ... ]`

#### Get Project Files
- **GET** `/files/projects/:projectId`
- **Auth Required**: Yes
- **Response**: `[ { id, name, size, taskId, uploadedAt, uploadedBy }, ... ]`

#### Download File
- **GET** `/files/:fileId/download`
- **Auth Required**: Yes
- **Response**: Binary file stream

#### Delete File
- **DELETE** `/files/:fileId`
- **Auth Required**: Yes
- **Roles Allowed**: File uploader or project owner
- **Response**: `{ success: true }`

---

## Database Schema

### Tables

#### users
```sql
CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  name          VARCHAR(255),
  role          user_role NOT NULL,  -- 'manager', 'project_manager', 'member'
  created_at    TIMESTAMPTZ DEFAULT NOW()
);
```

#### projects
```sql
CREATE TABLE projects (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(255) NOT NULL,
  created_by INT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### project_members
```sql
CREATE TABLE project_members (
  user_id      INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id   INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  project_role project_role NOT NULL,  -- 'manager', 'project_manager', 'member'
  joined_at    TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, project_id)
);
```

#### tasks
```sql
CREATE TABLE tasks (
  id          SERIAL PRIMARY KEY,
  title       VARCHAR(255) NOT NULL,
  description TEXT,
  status      task_status NOT NULL DEFAULT 'backlog',
  priority    task_priority NOT NULL DEFAULT 'medium',
  assigned_to INT NOT NULL REFERENCES users(id),
  project_id  INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  created_by  INT NOT NULL REFERENCES users(id),
  due_date    DATE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
```

#### comments
```sql
CREATE TABLE comments (
  id        SERIAL PRIMARY KEY,
  task_id   INT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id   INT NOT NULL REFERENCES users(id),
  content   TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### files
```sql
CREATE TABLE files (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(255) NOT NULL,
  file_path   VARCHAR(500) NOT NULL,
  file_size   INT,
  task_id     INT REFERENCES tasks(id) ON DELETE CASCADE,
  project_id  INT REFERENCES projects(id) ON DELETE CASCADE,
  uploaded_by INT NOT NULL REFERENCES users(id),
  uploaded_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### files_audit
```sql
CREATE TABLE files_audit (
  id        SERIAL PRIMARY KEY,
  file_id   INT REFERENCES files(id) ON DELETE CASCADE,
  action    VARCHAR(50),  -- 'upload', 'download', 'delete'
  user_id   INT REFERENCES users(id),
  timestamp TIMESTAMPTZ DEFAULT NOW()
);
```

### Enum Types
```sql
-- User role (global)
CREATE TYPE user_role AS ENUM ('manager', 'project_manager', 'member');

-- Project role (per-project)
CREATE TYPE project_role AS ENUM ('manager', 'project_manager', 'member');

-- Task status
CREATE TYPE task_status AS ENUM ('backlog', 'todo', 'in_progress', 'blocked', 'in_review', 'done');

-- Task priority
CREATE TYPE task_priority AS ENUM ('low', 'medium', 'high', 'critical');
```

### Relationships
```
users (1) ──→ (many) projects (via created_by)
users (1) ──→ (many) tasks (via assigned_to, created_by)
users (many) ──→ (many) projects (via project_members)
projects (1) ──→ (many) tasks
projects (1) ──→ (many) comments
tasks (1) ──→ (many) comments
tasks (1) ──→ (many) files
projects (1) ──→ (many) files
users (1) ──→ (many) files (via uploaded_by)
```

---

## Authentication & Authorization

### JWT Structure

#### Access Token
- **Algorithm**: HS256
- **Expiry**: 15 minutes
- **Payload**: `{ userId, email, name, role, iat, exp }`
- **Usage**: Authorization header for every API request
- **Header Format**: `Authorization: Bearer <access_token>`

#### Refresh Token
- **Algorithm**: HS256
- **Expiry**: 7 days
- **Payload**: `{ userId, iat, exp }`
- **Usage**: Obtain new access token when expired
- **Storage**: Secure HTTP-only cookie (or localStorage in frontend)

### Middleware Chain

Every request follows this middleware chain:

1. **Parse Request**: Extract method, path, headers, body, cookies
2. **Route Matching**: Match endpoint and extract path parameters
3. **Authenticate**: If route requires auth, validate JWT token
4. **Extract User Context**: Load user from token (userId, role, email)
5. **Authorize**: Check user role against required roles
6. **Project Scope**: If route has projectId, verify user is member
7. **Validate Body**: Parse and validate request body schema
8. **Execute Controller**: Call business logic handler
9. **Format Response**: JSON encode response with proper status

### Role-Based Access Control (RBAC)

#### User Roles (Global)
- **manager**: Full system access, can manage all projects and users
- **project_manager**: Can create projects, manage project members
- **member**: Basic user, can be assigned tasks

#### Project Roles (Per-Project)
- **manager**: Full project access, can add/remove members, manage tasks
- **project_manager**: Can manage project members, create tasks
- **member**: Can view and update assigned tasks, add comments

### Authorization Rules

| Endpoint | Required Role | Required Membership |
|----------|---------------|-------------------|
| GET /users | manager, project_manager | N/A |
| POST /users/create | manager, project_manager | N/A |
| POST /projects | manager, project_manager | N/A |
| GET /projects/:projectId | All | Must be member |
| POST /projects/:projectId/members | Project manager | Must own project |
| DELETE /projects/:projectId/members/:userId | Project manager | Must own project |
| POST /tasks/project/:projectId | All | Must be project member |
| PATCH /tasks/:taskId/status | All | Must be project member |
| POST /comments/tasks/:taskId | All | Must be project member |
| POST /files/upload | All | Must be project member or task assignee |

---

## Directory Structure

### Backend Structure
```
python_backend/
├── server.py                 # HTTP server entry point
├── router.py                 # Manual URL routing
├── config.py                 # Environment configuration
├── requirements.txt          # Python dependencies
├── Dockerfile                # Docker image definition
├── controllers/
│   ├── auth_controller.py      # Auth handlers (login, register, etc.)
│   ├── user_controller.py      # User management handlers
│   ├── project_controller.py   # Project CRUD handlers
│   ├── task_controller.py      # Task handlers
│   ├── comment_controller.py   # Comment handlers
│   └── file_controller.py      # File upload/download handlers
├── services/
│   ├── auth_service.py       # Auth business logic
│   ├── user_service.py       # User operations
│   ├── project_service.py    # Project operations
│   ├── task_service.py       # Task operations
│   ├── comment_service.py    # Comment operations
│   └── file_service.py       # File operations
├── middlewares/
│   ├── auth_middleware.py    # JWT validation
│   ├── role_middleware.py    # Role authorization
│   └── project_scope_middleware.py  # Project membership checks
├── database/
│   ├── connection.py         # PostgreSQL connection pool
│   └── schema.sql            # Database schema definitions
├── utils/
│   ├── api_error.py          # Custom error class
│   ├── request_parser.py     # Parse requests (body, cookies, etc.)
│   ├── response.py           # Response formatting
│   ├── validators.py         # Input validation
│   ├── jwt_handler.py        # JWT encode/decode
│   └── password_hasher.py    # Password encryption
└── uploads/                  # File storage directory
```

### Frontend Structure
```
frontend_html/
├── index.html                # Main HTML page
├── js/
│   ├── app.js               # Application initialization
│   ├── utils/
│   │   ├── api.js           # API client (fetch wrapper)
│   │   ├── auth.js          # Auth manager (login, logout, token)
│   │   ├── router.js        # SPA router with auth guards
│   │   ├── storage.js       # LocalStorage wrapper
│   │   └── helpers.js       # Helper functions
│   ├── components/
│   │   ├── navbar.js        # Top navigation bar
│   │   └── sidebar.js       # Left sidebar menu
│   └── pages/
│       ├── login.js         # Login page
│       ├── dashboard.js     # Dashboard page
│       ├── projects.js      # Projects list page
│       ├── project-details.js  # Project details page
│       └── tasks.js         # Tasks board page
├── css/
│   └── main.css             # All styles
├── __tests__/
│   ├── api.test.js          # API client tests
│   ├── auth.test.js         # Auth manager tests
│   ├── router.test.js       # Router tests
│   ├── storage.test.js      # Storage tests
│   └── helpers.test.js      # Helper function tests
├── jest.config.js           # Jest configuration
├── jest.setup.js            # Jest setup
└── package.json             # Frontend dependencies
```

---

## Feature Specifications

### 1. User Management
- **Registration**: Email, password, name, role
- **Login**: Email/password with JWT token generation
- **Profile Update**: Change name, email, avatar, theme preference
- **Role Assignment**: manager, project_manager, member
- **User Listing**: Managers can view all users

### 2. Project Management
- **Create**: Set name, description, members
- **View**: List projects, project details
- **Members**: Add/remove members, set role per project
- **Ownership Transfer**: Pass project to another manager
- **Member Roles**: manager, project_manager, member (project-level)

### 3. Task Management
- **Create**: Title, description, assignee, priority, due date
- **View**: List, filter by status/priority/assignee
- **Update Status**: backlog → todo → in_progress → blocked/in_review → done
- **Assign**: Reassign tasks to team members
- **Delete**: Only creator or project manager
- **Priorities**: low, medium, high, critical
- **Filtering**: By status, priority, assignee, project

### 4. Comments
- **Add Comment**: On task, by project members
- **View Comments**: Thread under task
- **User Info**: Display commenter name and timestamp
- **Pagination**: Load recent comments first

### 5. File Management
- **Upload**: To task or project level
- **Store**: UUID naming, metadata in DB
- **Download**: Stream from /uploads directory
- **Delete**: By uploader or project manager
- **Audit**: Track upload/download/delete events
- **Limits**: File size validation, type restrictions

### 6. Notifications (Basic)
- **Task Assignment**: UI notification when assigned new task
- **Project Invite**: UI notification on membership invite
- **Comment:** Notification on task comment
- **Status Updates**: Notification on task status change

### 7. Theme Support
- **Dark/Light Mode**: Toggle in settings
- **Preference Storage**: Save to localStorage
- **System Default**: Detect from browser preference
- **Apply to Components**: Dynamic CSS class switching

---

## Setup & Deployment

### Development Environment Setup

#### Prerequisites
- Python 3.8+
- PostgreSQL 13+
- Node.js 14+ (frontend dev only)
- Docker & Docker Compose (optional)

#### Backend Setup
```bash
# 1. Navigate to backend
cd python_backend

# 2. Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# 3. Install dependencies
pip install -r requirements.txt

# 4. Setup environment variables
cp .env.example .env
# Edit .env with your PostgreSQL credentials

# 5. Initialize database
psql -U postgres -d taskmanager -f database/schema.sql

# 6. Run server
python server.py
# Server runs on http://localhost:3000
```

#### Frontend Setup
```bash
# 1. Navigate to frontend
cd frontend_html

# 2. Install test dependencies (optional)
npm install

# 3. Run tests
npm test

# 4. Open in browser
# Open index.html or use:
python -m http.server 8000
# Visit http://localhost:8000
```

### Docker Deployment

```bash
# Build and run all services
docker-compose up --build

# Services:
# - Backend: http://localhost:3000
# - Frontend: http://localhost:8000
# - Database: PostgreSQL on port 5432
# - Nginx: http://localhost:80
```

### Environment Variables (.env)

```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=taskmanager
DB_USER=postgres
DB_PASSWORD=your_password

PORT=3000
NODE_ENV=development

JWT_ACCESS_SECRET=your_access_secret_key
JWT_REFRESH_SECRET=your_refresh_secret_key
```

### Production Checklist
- [ ] Change JWT secrets to strong random values
- [ ] Set NODE_ENV=production
- [ ] Use HTTPS (SSL certificate)
- [ ] Configure Nginx for static files
- [ ] Set database backup schedule
- [ ] Enable authentication logging
- [ ] Configure CORS for frontend domain
- [ ] Set up monitoring/alerting
- [ ] Configure file upload size limits
- [ ] Setup log aggregation

---

## Testing Documentation

### Frontend Testing

#### Test Files
1. **storage.test.js** (38 tests)
   - LocalStorage CRUD operations
   - User/token/theme management
   - Data parsing and edge cases

2. **auth.test.js** (42 tests)
   - Login/logout flows
   - Role-based access control
   - Token management
   - Auth state callbacks

3. **router.test.js**
   - Route registration and matching
   - Authentication guards
   - Parameter extraction
   - 404 handling

4. **api.test.js**
   - API client initialization
   - Request/response handling
   - Error handling
   - Auth header injection

5. **helpers.test.js**
   - Utility function tests
   - Data formatting
   - Common operations

#### Running Tests
```bash
# Run all tests
npm test

# Watch mode
npm run test:watch

# Coverage report
npm run test:coverage
```

### Backend Testing

#### Manual Testing
Use Postman collection: `test/Task-Manager-API.postman_collection.json`

Alternatively, use curl:
```bash
# Register
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","password":"pass123","name":"Test User","role":"member"}'

# Login
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","password":"pass123"}'

# Get current user (replace TOKEN with actual JWT)
curl -X GET http://localhost:3000/api/v1/users/me \
  -H "Authorization: Bearer TOKEN"
```

#### Test Endpoints
- Authentication: Register, Login, Refresh, Logout
- Users: List, Create, Get, Update
- Projects: Create, List, Add Members, Get Details
- Tasks: Create, List, Update Status, Delete
- Comments: Add, List
- Files: Upload, Download, Delete

---

## Debugging Guide

### Frontend Issues

#### Login Not Working
1. Open Developer Console (F12)
2. Check for errors in Console tab
3. Verify backend is running on http://localhost:3000
4. Check localStorage: Open DevTools → Application → LocalStorage
5. Clear cache: Run in console `localStorage.clear(); location.reload();`

#### Route Not Found
1. Check if route is registered in `js/app.js`
2. Verify authentication requirements match
3. Check URL parameters match route definition
4. Review browser console for routing errors

#### API Errors
1. Check network tab in DevTools
2. Verify request headers include `Authorization: Bearer <token>`
3. Check response status code and message
4. Verify backend is responding
5. Check firewall/CORS settings

### Backend Issues

#### Database Connection Error
1. Verify PostgreSQL is running
2. Check connection string in .env
3. Verify credentials are correct
4. Check if database exists: `psql -l`
5. Check database permissions

#### Port Already in Use
1. Check if server is already running: `lsof -i :3000`
2. Kill process: `kill -9 <PID>`
3. Change PORT in .env if needed

#### Authentication Failing
1. Check JWT_ACCESS_SECRET and JWT_REFRESH_SECRET are set
2. Verify token format in Authorization header
3. Check token expiry: `exp` field in decoded JWT
4. Verify user exists in database

---

## Conclusion

This TaskFlow application provides a complete task management system with:
- **Minimal dependencies** for simple maintenance
- **Role-based access control** for security
- **Modern frontend** with responsive design
- **Scalable backend** using PostgreSQL
- **Comprehensive API** for all operations
- **Full test coverage** for reliability

For questions or issues, refer to specific sections above or check individual file documentation.
