-- schema.sql
-- PostgreSQL schema converted from MySQL (init.schema.sql)
--
-- Changes from MySQL:
--   • AUTO_INCREMENT  → SERIAL (or GENERATED ALWAYS AS IDENTITY)
--   • ENUM(...)       → PostgreSQL native ENUM TYPE (created once)
--   • ENGINE=InnoDB   → removed (not applicable)
--   • TIMESTAMP       → TIMESTAMPTZ for timezone-awareness
--   • INDEX inside CREATE TABLE → separate CREATE INDEX statement
--   • GROUP_CONCAT     → STRING_AGG in queries (no schema change needed)
-- Table names and column names are IDENTICAL to the MySQL schema.

-- ── ENUM TYPES ────────────────────────────────────────────────────────────────

DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('manager', 'project_manager', 'member');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE project_role AS ENUM ('manager', 'project_manager', 'member');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE task_status AS ENUM (
    'backlog', 'todo', 'in_progress', 'blocked', 'in_review', 'done'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE task_priority AS ENUM ('low', 'medium', 'high', 'critical');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── USERS ────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  name          VARCHAR(255),
  role          user_role NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── PROJECTS ─────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS projects (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(255) NOT NULL,
  created_by INT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── PROJECT MEMBERS ───────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS project_members (
  user_id      INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id   INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  project_role project_role NOT NULL,
  joined_at    TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, project_id)
);

-- ── TASKS ─────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS tasks (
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

-- ── TASK HISTORY ──────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS task_history (
  id         SERIAL PRIMARY KEY,
  task_id    INT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  action     VARCHAR(100) NOT NULL,
  old_value  VARCHAR(255),
  new_value  VARCHAR(255),
  changed_by INT NOT NULL REFERENCES users(id),
  changed_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── FILES ────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS files (
  id          SERIAL PRIMARY KEY,
  project_id  INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  task_id     INT REFERENCES tasks(id) ON DELETE CASCADE,
  filename    VARCHAR(255) NOT NULL,
  filepath    VARCHAR(500) NOT NULL,
  uploaded_by INT NOT NULL REFERENCES users(id),
  uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── REFRESH TOKENS ────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── PASSWORD RESET TOKENS ────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used       BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_prt_token_hash ON password_reset_tokens(token_hash);

-- ── COMMENTS ─────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS comments (
  id         SERIAL PRIMARY KEY,
  task_id    INT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  content    TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
