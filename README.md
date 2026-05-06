# Academic Archives

Academic Archives is a full-stack academic data platform for managing achievements, publications, research projects, IPR, consultancy, faculty data, and analytics.

## What this project contains

- **Frontend**: React + TypeScript + Vite (`/src`)
- **Backend API**: Node.js + Express + PostgreSQL + Prisma (`/backend`)
- **Two API layers**:
  - Legacy routes under `/api/*` (controller + SQL style)
  - New Prisma routes under `/api/v1/*`

---

## Architecture overview

```plaintext
Browser (React app)
   ↓
Axios client (src/services/api.ts)
   ↓
Express API (backend/server.js)
   ↓
PostgreSQL (via pg + Prisma)
```

---

## Quick start (local)

### 1) Backend

```bash
cd backend
npm install
cp .env.example .env
# Update DB credentials + DATABASE_URL in backend/.env
npm run dev
```

Backend default URL: `http://localhost:5000`

### 2) Frontend

```bash
cd ..
npm install
cp .env.example .env
# Optional: change VITE_API_URL if backend is remote
npm run dev
```

Frontend URL (this repo config): `http://localhost:8080` (`vite.config.ts`)

---

## Deployment notes (important)

### Frontend

- Build command: `npm run build`
- Output directory: `dist/`
- Required env var:
  - `VITE_API_URL=https://<your-backend-domain>/api` (or leave unset for same-origin `/api` setups)

### Backend

- Start command: `npm start` (inside `backend`)
- Required env vars:
  - `DATABASE_URL`
  - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
  - `JWT_SECRET`, `JWT_EXPIRES_IN`
  - `CORS_ORIGIN` (single origin or comma-separated origins)

### Deployment reliability improvements included

- Frontend API base URL now safely defaults to **`/api`** when `VITE_API_URL` is not set.
- Backend CORS now supports **multiple origins** from `CORS_ORIGIN` (comma-separated).
- Backend enables `trust proxy` for safer behavior behind cloud proxies/load balancers.

---

## Project structure and file responsibilities

### Root files

| Path | Purpose |
|---|---|
| `README.md` | Main project documentation (this file) |
| `.env.example` | Frontend environment template (`VITE_API_URL`) |
| `package.json` | Frontend scripts/dependencies |
| `vite.config.ts` | Vite dev/build configuration |
| `vitest.config.ts` | Frontend test runner config |
| `tailwind.config.ts` | Tailwind setup |
| `eslint.config.js` | Frontend linting rules |
| `src/main.tsx` | React app entry point |
| `src/App.tsx` | Route configuration and app shell wiring |
| `src/index.css` | Global styles and theme tokens |

### Frontend directories (`/src`)

| Path | Purpose |
|---|---|
| `src/pages/` | Route-level pages (Awards, Publications, Research, etc.) |
| `src/components/` | Shared UI/layout components |
| `src/components/ui/` | Reusable base UI primitives |
| `src/features/` | Feature-oriented modules (e.g., research) |
| `src/services/api.ts` | Axios clients + API helper functions |
| `src/hooks/` | Shared React hooks (auth + app behavior) |
| `src/auth/` | Authentication context and auth wiring |
| `src/lib/` | Utility helpers |
| `src/test/` | Frontend tests |

### Backend top-level files (`/backend`)

| Path | Purpose |
|---|---|
| `backend/server.js` | Express entry point, middleware, route mounting, server startup |
| `backend/package.json` | Backend scripts/dependencies |
| `backend/.env.example` | Backend environment template |
| `backend/database/schema.sql` | Base SQL schema |
| `backend/config/db.js` | `pg` connection pool config |

### Backend API structure

| Path | Purpose |
|---|---|
| `backend/routes/` | Legacy `/api/*` route definitions |
| `backend/controllers/` | Legacy route handlers |
| `backend/middleware/` | Auth, role, rate limit, error middleware |
| `backend/auth/` | Auth-specific routes/controllers |
| `backend/prisma/schema.prisma` | Prisma models |
| `backend/src/routes/index.js` | Mounts Prisma-based `/api/v1/*` modules |
| `backend/src/controllers/` | `/api/v1` controllers |
| `backend/src/repositories/` | DB/repository logic for v1 modules |
| `backend/src/middleware/` | v1 middleware |
| `backend/src/lib/prisma.js` | Prisma client singleton |

### Static and generated folders

| Path | Purpose |
|---|---|
| `public/` | Frontend static assets |
| `backend/uploads/` | Uploaded backend files |
| `dist/` | Frontend production build output |

---

## Available scripts

### Frontend (root)

- `npm run dev` - start Vite dev server
- `npm run build` - production build
- `npm run preview` - preview production build
- `npm run test` - run tests once
- `npm run lint` - run ESLint

### Backend (`backend/`)

- `npm run dev` - start with nodemon
- `npm start` - start production server
- `npm run setup:users` - seed/setup users

---

## API base paths

- **Auth / Legacy modules**: `/api/*`
- **Prisma v1 modules**: `/api/v1/*`

Examples:

- `GET /health`
- `POST /api/auth/login`
- `GET /api/v1/achievements`
- `GET /api/v1/publications`

---

## Validation status

On this branch:

- `npm run build` ✅
- `npm run test` ✅
- `npm run lint` currently reports many existing project-wide lint issues unrelated to deployment changes.

---

## Additional docs

- `FEATURES.md`
- `SYSTEM_DESIGN.md`
- `IMPLEMENTATION_SUMMARY.md`
- `backend/README.md`
- `backend/DEPLOYMENT.md`
- `backend/PROJECT_OVERVIEW.md`
