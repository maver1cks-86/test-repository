# App Deployment Runbook (Local System)

This document summarizes everything done to make DB restore, backend startup, and frontend startup work on this project.

## 1) Loading DB (Neon dump to local PostgreSQL)

### What was discovered
- Dump file: /tmp/neon_backup.dump
- Dump format: PostgreSQL custom dump v1.16 (created by PostgreSQL 17.x)
- Local tools were PostgreSQL 16.x, which cannot restore v1.16 custom dumps directly.

### Why restore initially failed
- pg_restore 16 error: unsupported version (1.16) in file header
- Local user role mismatch and sudo access were also blockers during initial attempts.

### Working restore approach
Use PostgreSQL 17 pg_restore (via Docker) and pipe SQL into local postgres.

1. Ensure local DB exists and user exists:

    sudo -u postgres createdb academic_archives_local
    sudo -u postgres createuser campus

2. Grant permissions:

    sudo -u postgres psql -d academic_archives_local -c "GRANT ALL PRIVILEGES ON DATABASE academic_archives_local TO campus;"
    sudo -u postgres psql -d academic_archives_local -c "GRANT ALL ON SCHEMA public TO campus;"
    sudo -u postgres psql -d academic_archives_local -c "GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO campus;"
    sudo -u postgres psql -d academic_archives_local -c "GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO campus;"

3. Restore using PostgreSQL 17 client from Docker:

    docker run --rm -v /tmp:/tmp postgres:17 /usr/lib/postgresql/17/bin/pg_restore -f - /tmp/neon_backup.dump | sudo -u postgres psql -v ON_ERROR_STOP=1 -d academic_archives_local

4. Verify restore:

    sudo -u postgres psql -d academic_archives_local -c "SELECT count(*) AS public_tables FROM information_schema.tables WHERE table_schema='public';"
    sudo -u postgres psql -d academic_archives_local -c "SELECT count(*) AS users_count FROM users;"

Observed verification:
- public tables: 23
- users rows: 2

### Important note
- DB dump restores table data only.
- Uploaded media files are separate filesystem assets and must be copied separately to backend/uploads.

## 2) Running Backend

### Files changed
- [backend/.env](backend/.env)
- [backend/config/db.js](backend/config/db.js)

### Environment used
In [backend/.env](backend/.env), DATABASE_URL was set to a Prisma-compatible local socket form:

    DATABASE_URL=postgresql://campus@localhost:5432/academic_archives_local?host=/var/run/postgresql&sslmode=disable

Current related values in [backend/.env](backend/.env):
- PORT=7102
- NODE_ENV=devlopment

### Core code changes in DB config
In [backend/config/db.js](backend/config/db.js):

1. Removed incorrect URL rewrite behavior that converted PostgreSQL URLs to http URLs.
- Earlier behavior caused ERR_INVALID_URL.

2. Added safer connection parsing helper:
- getQueryParam(connectionString, key)

3. Updated SSL selection logic:
- Disable SSL when any of these are true:
  - sslmode=disable
  - Unix socket host is used via host=/var/run/postgresql
  - Localhost/127.0.0.1/::1 hostname
- Keep SSL enabled for remote databases (for example Neon), with rejectUnauthorized false.

4. Kept connection string as-is from DATABASE_URL (no protocol rewrite).

### Why this was needed
- node-postgres and Prisma parse local socket URLs differently.
- Prisma rejects URLs with empty host.
- Using localhost plus host query parameter keeps Prisma happy while still routing through Unix socket.

### Start backend
From backend folder:

    npm run dev

Expected successful logs include:
- Connected to PostgreSQL
- Database connections established
- Server is running on port 7102

Health check:

    curl http://localhost:7102/health

## 3) Running Frontend

### Files changed
- [package.json](package.json)
- [vite.config.ts](vite.config.ts)

### Dependency fix
Installed missing package that was imported in app code:

    npm install @react-oauth/google

### API proxy fix for local development
In [vite.config.ts](vite.config.ts), added dev server proxy:
- /api -> http://localhost:7102
- /uploads -> http://localhost:7102

Why needed:
- Frontend client base URL defaults to /api.
- Without Vite proxy, frontend requests to /api do not reach backend in local dev.

### Start frontend
From repo root:

    npm run dev

Optional build check:

    npm run build

## Replication Checklist (Another System)

1. Install prerequisites:
- Node.js + npm
- PostgreSQL server (local)
- Docker (recommended for PG17 restore path)

2. Restore DB dump:
- Create DB and user
- Grant privileges
- Restore using postgres:17 container pg_restore pipeline
- Verify table count and sample row count

3. Configure backend:
- Set [backend/.env](backend/.env) DATABASE_URL to local Prisma-compatible socket URL
- Keep backend PORT as needed (current: 7102)

4. Ensure backend DB code includes current logic in [backend/config/db.js](backend/config/db.js):
- No PostgreSQL-to-http rewrite
- Local SSL disable detection

5. Configure frontend:
- Install deps including @react-oauth/google
- Ensure Vite proxy in [vite.config.ts](vite.config.ts) points to backend port

6. Start services:
- Backend: npm run dev (in backend folder)
- Frontend: npm run dev (repo root)

7. Validate end-to-end:
- Backend health: /health returns success
- API endpoint test: /api/v1/projects/dashboard returns JSON
- Frontend pages load with data

## Common Failure Patterns

1. unsupported version (1.16) in file header
- Cause: using pg_restore 16 on PG17 dump
- Fix: use postgres:17 pg_restore

2. ERR_INVALID_URL with http://... input
- Cause: code rewriting DATABASE_URL protocol
- Fix: remove rewrite in DB config

3. Prisma empty host in database URL
- Cause: empty-host socket URL format
- Fix: use localhost in URL plus host=/var/run/postgresql

4. Frontend loads but no API data
- Cause: missing Vite proxy for /api
- Fix: add proxy in [vite.config.ts](vite.config.ts)

5. Missing OAuth import in frontend
- Cause: dependency not installed
- Fix: npm install @react-oauth/google
