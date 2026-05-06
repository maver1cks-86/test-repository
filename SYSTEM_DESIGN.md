# System Design — Academic Archives

> Architecture, data flow, key design decisions, and efficiency recommendations for the Academic Archives platform.

---

## 1. High-Level Architecture

```
┌─────────────────────────────────────────────────────────┐
│                        Browser                          │
│                                                         │
│   ┌─────────────────────────────────────────────────┐   │
│   │        React SPA  (Vite + TypeScript)           │   │
│   │  ┌────────────┐  ┌──────────────┐  ┌────────┐  │   │
│   │  │  Pages /   │  │  TanStack    │  │ React  │  │   │
│   │  │ Components │  │  Query cache │  │ Router │  │   │
│   │  └─────┬──────┘  └──────┬───────┘  └───┬────┘  │   │
│   │        │                │              │        │   │
│   │        └────────────────┼──────────────┘        │   │
│   │                         │                        │   │
│   │            services/api.ts (Axios)                │   │
│   └──────────────────┬──────────────────────────────┘   │
│                       │ HTTP / JSON                       │
└───────────────────────┼─────────────────────────────────┘
                        │
┌───────────────────────▼─────────────────────────────────┐
│                  Express REST API                        │
│                  Node.js  (port 5000)                    │
│                                                         │
│  ┌────────────────────────────────────────────────┐     │
│  │               Middleware Stack                 │     │
│  │  CORS → Rate Limiter → JSON Body Parser →      │     │
│  │  Static Files → Router → Auth (JWT) →          │     │
│  │  Role Check → Controller → Error Handler       │     │
│  └────────────────────────────────────────────────┘     │
│                                                         │
│  ┌──────────────────┐   ┌────────────────────────┐      │
│  │  /api  (legacy)  │   │  /api/v1  (Prisma)     │      │
│  │  pg raw queries  │   │  ORM-based controllers │      │
│  └────────┬─────────┘   └───────────┬────────────┘      │
│           │                         │                    │
└───────────┼─────────────────────────┼────────────────────┘
            │                         │
┌───────────▼─────────────────────────▼────────────────────┐
│                    PostgreSQL Database                    │
│                                                          │
│  users │ departments │ persons │ achievements            │
│  achievement_categories │ funded_projects │ ipr_details  │
│  journal │ conference │ bookchapter │ academic_project    │
│  ongoing_consultancy_projects │ researchProject │ ...     │
└──────────────────────────────────────────────────────────┘
```

---

## 2. Frontend Architecture

### 2.1 Component Hierarchy

```
App.tsx
├── QueryClientProvider          ← TanStack Query global cache
│   └── BrowserRouter
│       └── AuthProvider         ← JWT + user stored in localStorage
│           ├── /login           ← Public
│           ├── /register        ← Public
│           └── ProtectedRoute
│               └── MainLayout   ← Sidebar + Top-nav shell
│                   ├── /                → Index (dashboard)
│                   ├── /awards          → Awards.tsx
│                   ├── /publications    → Publications.tsx
│                   ├── /faculty         → Faculty.tsx
│                   ├── /ipr             → IPR.tsx
│                   ├── /consultancy     → Consultancy.tsx
│                   ├── /academic-projects → AcademicProjects.tsx
│                   ├── /analytics       → Analytics.tsx
│                   └── ...
```

### 2.2 Data Fetching Pattern

Every data-heavy page follows this pattern:

```
useQuery (list + stats + filters)
    ↓
achievementsApi.getAll / getStats / getFilters
    ↓
axiosInstance (with response interceptor → unwraps response.data)
    ↓
HTTP GET /api/v1/achievements[?params]
```

- **TanStack Query** handles caching, background refresh, loading/error states.
- Query keys encode all filter/pagination state so cache is properly segmented.
- Mutations (`useMutation`) invalidate relevant query keys on success.
- Debounced search (300 ms) prevents excessive API calls while typing.
- URL params are synced via `useSearchParams` to make filtered views shareable.

### 2.3 Authentication Flow

```
Login form
    → POST /api/auth/login
    → JWT + user object returned
    → stored in localStorage (auth_token, auth_user)
    → AuthProvider initialises from localStorage on mount
    → axiosInstance attaches Bearer token via request interceptor
    → On 401 response, user is redirected to /login
```

### 2.4 Role-Based UI

```
useAuth().hasRole('admin')  ──► show Edit / Delete buttons
useAuth().hasRole('faculty') ─► show Add / Edit buttons
                              (no delete)
Public user ──────────────► read-only view
```

---

## 3. Backend Architecture

### 3.1 Dual-Route Design

The backend has two generations of route handlers:

| Layer | Prefix | ORM | Notes |
|-------|--------|-----|-------|
| Legacy | `/api` | `pg` (raw SQL) | Awards, Faculty, Publications (old), Labs, etc. |
| v1 | `/api/v1` | Prisma ORM | Achievements, Projects, IPR, Research, Persons, Publications (new) |

Both layers share the same PostgreSQL database. The plan is to migrate all routes to the Prisma-based v1 layer over time.

### 3.2 Middleware Chain

```
Request
  │
  ▼
CORS (origin allowlist)
  │
  ▼
Rate Limiter (express-rate-limit, applied to /api/*)
  │
  ▼
express.json() / urlencoded()
  │
  ▼
Router (route matching)
  │
  ▼
verifyToken (JWT validation, sets req.user)        ← protected routes only
  │
  ▼
authorizeRole(...roles) (role check)              ← write routes only
  │
  ▼
Controller (business logic + DB query)
  │
  ▼
Global Error Handler (errorHandler middleware)
```

### 3.3 Controller Pattern (v1 / Prisma)

```javascript
const getAllAchievements = async (req, res, next) => {
  try {
    const where = buildWhere(req.query);
    const [total, data] = await Promise.all([
      prisma.achievements.count({ where }),
      prisma.achievements.findMany({ where, include: INCLUDE_ALL, skip, take }),
    ]);
    res.json({ success: true, data, total, page, totalPages });
  } catch (error) {
    next(error);  // centralised error handler
  }
};
```

Key practices:
- All queries use Prisma (parameterized, safe from SQL injection).
- `Promise.all` for parallel count + data fetches.
- Centralised error forwarding via `next(error)`.
- Static `INCLUDE_ALL` object reused across handlers to avoid duplication.

---

## 4. Database Design

### 4.1 Core Schema (Achievements Module)

```
departments
  dept_id PK │ dept_code UNIQUE │ dept_name

persons
  person_id PK │ person_name │ record_type (Faculty/Student/Alumni)
  dept_id FK → departments

achievement_categories
  category_id PK │ category_name UNIQUE

achievements
  achievement_id PK (VARCHAR 10) │ person_id FK → persons
  dept_id FK → departments │ category_id FK → achievement_categories
  achievement_type │ academic_year │ achievement_title
  competition_event │ awarding_org_event │ date_period
  prize_award │ research_topic │ guide_coguide │ notes
```

**Indexes on `achievements`:**
- `idx_ach_person` on `person_id`
- `idx_ach_dept` on `dept_id`
- `idx_ach_category` on `category_id`
- `idx_ach_type` on `achievement_type`
- `idx_ach_year` on `academic_year`

### 4.2 Other Key Models

| Model | Purpose |
|-------|---------|
| `users` | Auth (email + bcrypt password + role) |
| `funded_projects` | Research funding records |
| `ipr_details` | Patent / IP filings |
| `journal`, `conference`, `bookchapter` | Publication records (legacy) |
| `academic_project` | B.Tech/M.Tech student projects |
| `ongoing_consultancy_projects` | Consultancy engagements |
| `clubs`, `club_events` | Student clubs and events |

---

## 5. API Design Conventions

### 5.1 Response Envelope

All endpoints return a consistent JSON envelope:

```json
{
  "success": true | false,
  "data": <payload>,
  "message": "<optional message>",
  "total": <number>,        // paginated lists
  "page": <number>,
  "totalPages": <number>
}
```

Error responses:
```json
{
  "success": false,
  "message": "Human-readable error",
  "error": "<stack or details — dev only>"
}
```

### 5.2 Pagination

All list endpoints accept:
```
?page=1&limit=20
```
Maximum `limit` is capped at `100` server-side to prevent large result dumps.

### 5.3 Filtering

Filters are applied server-side via `buildWhere()` using Prisma's query DSL. Only non-empty values are applied, so clients can omit unused filter params.

---

## 6. Security Design

| Concern | Implementation |
|---------|---------------|
| Authentication | JWT signed with `JWT_SECRET`, default 24 h expiry |
| Password storage | bcrypt with adaptive work factor |
| Rate limiting | `express-rate-limit` on all `/api/*` routes (prevents brute-force) |
| Input sanitisation | `express-validator` on write routes; Prisma parameterized queries everywhere |
| SQL injection | Prisma ORM (v1); pg parameterized queries (legacy) — no string interpolation |
| CORS | Allowlist via `CORS_ORIGIN` env var |
| Sensitive env vars | `.env` files excluded from version control via `.gitignore` |
| File uploads | Multer with controlled dest directory; type/size validation recommended |

---

## 7. Efficiency Improvements

### 7.1 Current Bottlenecks

| Area | Issue | Recommendation |
|------|-------|---------------|
| **Backend — dual ORM** | Two DB clients (`pg` + Prisma) for the same DB increases memory and configuration overhead | Gradually migrate all legacy `pg` controllers to Prisma for a single consistent query layer |
| **Stats endpoint** | Each page load fires 3 separate parallel API calls (list + stats + filters) | Add server-side response caching (e.g. `node-cache`, Redis) for stats and filter endpoints with a 5-minute TTL |
| **Persons search** | Each keystroke (debounced 300 ms) hits the DB directly | Cache recent person search results client-side in TanStack Query with `staleTime: 60000` |
| **CSV export** | `exportAchievements` fetches ALL records in one query | Add streaming CSV response or paginated export for large datasets |
| **Frontend bundle** | All pages imported statically in App.tsx | Use React `lazy()` + `Suspense` for route-level code splitting to reduce initial JS bundle size |
| **N+1 relations** | Each `findMany` includes nested relations via `INCLUDE_ALL` | Already mitigated by Prisma `include`; ensure DB indexes on FK columns are present (they are in the current schema) |
| **No error boundaries** | An uncaught render error (e.g. the fixed categories bug) blanks the entire app | Add React `ErrorBoundary` components at route and page level |
| **Auth token refresh** | JWT expiry results in a hard logout | Implement refresh token rotation or sliding expiry |

### 7.2 Recommended Code Splitting

```tsx
// App.tsx — lazy load heavy pages
const Awards = lazy(() => import('./pages/Awards'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Publications = lazy(() => import('./pages/Publications'));

// Wrap routes in Suspense
<Suspense fallback={<PageSkeleton />}>
  <Routes>
    <Route path="/awards" element={<Awards />} />
    ...
  </Routes>
</Suspense>
```

### 7.3 Recommended TanStack Query Tuning

```ts
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000,   // 2 min — avoid refetch on every focus
      gcTime: 10 * 60 * 1000,     // 10 min — keep cache longer
      retry: 1,
    },
  },
});
```

### 7.4 Recommended Server-Side Caching

For read-heavy, rarely-changing endpoints like `/stats` and `/filters`:

```javascript
// Simple TTL cache (already used for project dashboard stats)
const cache = {};
const TTL = 5 * 60 * 1000; // 5 min

const getStats = async (req, res, next) => {
  const key = 'achievements:stats';
  if (cache[key] && Date.now() - cache[key].ts < TTL) {
    return res.json(cache[key].data);
  }
  // ... compute stats
  cache[key] = { data: result, ts: Date.now() };
  res.json(result);
};
```

### 7.5 Add React Error Boundaries

```tsx
// src/components/ui/ErrorBoundary.tsx
import { Component, ReactNode } from 'react';

export class ErrorBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? (
        <div className="p-8 text-center text-red-600">
          Something went wrong. Please refresh the page.
        </div>
      );
    }
    return this.props.children;
  }
}

// Wrap each route page
<ErrorBoundary>
  <Awards />
</ErrorBoundary>
```

---

## 8. Scalability Considerations

| Scale Concern | Approach |
|--------------|---------|
| **High read traffic** | Add Redis caching layer for stats, filters, and list endpoints with short TTL |
| **Large datasets** | Ensure all filter columns are indexed (done for achievements); use cursor-based pagination for very large tables |
| **Multi-tenant (multi-college)** | Add `institution_id` FK to all major tables; scope all queries by institution |
| **File storage** | Move from local `uploads/` to object storage (AWS S3, Cloudflare R2) for reliability and CDN delivery |
| **Horizontal scaling** | Extract JWT session into stateless tokens (already done); use a shared Redis instance for rate-limiting state |
| **Monitoring** | Add structured logging (Winston/Pino) and integrate with an APM tool (e.g. Datadog, New Relic) |

---

## 9. Deployment Architecture (Recommended)

```
Internet
    │
    ▼
[ Cloudflare CDN / WAF ]          ← DDoS protection, TLS termination
    │
    ▼
[ Nginx Reverse Proxy ]
    ├── /  → Static React build (dist/)  ← served directly
    └── /api → Node.js backend (port 5000)
                    │
                    ▼
            [ PostgreSQL ]
            (managed DB service or self-hosted with daily backups)
```

**CI/CD pipeline (GitHub Actions):**
```
push to main
  → lint + test
  → npm run build (frontend)
  → docker build + push
  → deploy to VPS / container service
```

---

*Last updated: 2026-03-30*
