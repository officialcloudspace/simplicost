# SIMPLICOST — Enterprise Cost Intelligence SaaS

> Multi-tenant cost simulation platform for manufacturing.  
> Built with React + Node.js + PostgreSQL + WebSockets.

---

## Quick Start (Local)

```bash
# 1. Clone
git clone https://github.com/yourorg/simplicost.git
cd simplicost

# 2. One-command setup
chmod +x setup.sh && ./setup.sh

# 3. Start (two terminals)
cd backend  && npm run dev   # → http://localhost:5000
cd frontend && npm run dev   # → http://localhost:5173
```

**Demo accounts:**
| Email | Password | Role |
|-------|----------|------|
| arjun@simplicost.com | Password123! | Owner (Enterprise) |
| priya@simplicost.com | Password123! | Member |
| ravi@steelworks.com | Password123! | Owner (Pro) |
| demo@simplicost.com  | Demo1234!    | Member |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite + React Router |
| Styling | CSS Variables (DM Sans + DM Mono) |
| Charts | Chart.js + react-chartjs-2 |
| Backend | Node.js + Express |
| Database | PostgreSQL 16 |
| ORM | Prisma |
| Auth | JWT (access + refresh tokens) |
| Real-time | WebSockets (ws library) |
| Deploy | Docker + AWS EC2 + RDS + ALB |

---

## Project Structure

```
simplicost/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma       ← Full DB schema (14 models)
│   │   └── seed.js             ← Demo data seeder
│   ├── src/
│   │   ├── server.js           ← HTTP + WebSocket entry
│   │   ├── app.js              ← Express app + all middleware
│   │   ├── config/
│   │   │   └── prisma.js       ← Singleton Prisma client
│   │   ├── controllers/
│   │   │   ├── auth.controller.js
│   │   │   ├── part.controller.js
│   │   │   ├── bom.controller.js
│   │   │   ├── routing.controller.js
│   │   │   ├── version.controller.js
│   │   │   ├── lme.controller.js
│   │   │   ├── analytics.controller.js
│   │   │   ├── org.controller.js
│   │   │   ├── export.controller.js
│   │   │   └── user.controller.js
│   │   ├── routes/             ← One file per domain
│   │   ├── middleware/
│   │   │   ├── auth.js         ← JWT + org resolver + RBAC
│   │   │   ├── rateLimiter.js
│   │   │   ├── errorHandler.js
│   │   │   └── validate.js
│   │   ├── services/
│   │   │   └── lmeService.js   ← Price cache + poller
│   │   ├── utils/
│   │   │   ├── jwt.js
│   │   │   └── response.js
│   │   └── ws/
│   │       └── wsServer.js     ← WebSocket + presence
│   ├── Dockerfile
│   ├── package.json
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── main.jsx
│   │   ├── App.jsx             ← Router + protected routes
│   │   ├── index.css           ← Design system
│   │   ├── context/
│   │   │   └── AuthContext.jsx ← Global auth state
│   │   ├── hooks/
│   │   │   └── useWebSocket.js ← WS hook
│   │   ├── services/
│   │   │   └── api.js          ← All API calls + interceptors
│   │   ├── layouts/
│   │   │   └── AppLayout.jsx   ← Sidebar + topbar
│   │   ├── components/
│   │   │   └── ui/index.jsx    ← Shared component library
│   │   └── pages/
│   │       ├── AuthPage.jsx    ← Login + Register
│   │       ├── Dashboard.jsx   ← Stats + charts
│   │       ├── Simulator.jsx   ← Full part editor
│   │       ├── Analytics.jsx   ← Cost analytics
│   │       ├── Versions.jsx    ← Version history
│   │       ├── Team.jsx        ← Org management
│   │       └── Settings.jsx    ← Profile + billing
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── vite.config.js
│   └── package.json
│
├── docker-compose.yml
├── setup.sh
├── AWS_DEPLOYMENT.md
└── README.md
```

---

## Database Schema (14 models)

```
Organization ──┬── OrganizationMember ── User
               ├── Part ──────────────── BomItem ── MaterialMaster
               │              └───────── RoutingItem ── WorkCenterMaster
               │              └───────── PartVersion
               ├── LmePriceOverride
               ├── OrgInvite
               └── AuditLog

User ─────────── RefreshToken
LmePriceSnapshot (standalone — global price history)
```

---

## API Reference

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Create account + org |
| POST | /api/auth/login | Login → tokens |
| POST | /api/auth/refresh | Rotate tokens |
| POST | /api/auth/logout | Revoke refresh token |
| GET  | /api/auth/me | Current user + orgs |

### Parts (requires `X-Org-Id` header)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | /api/parts | List parts (paginated, searchable) |
| GET    | /api/parts/:id | Get part with BOM + routing |
| POST   | /api/parts | Create part |
| PATCH  | /api/parts/:id | Update part |
| DELETE | /api/parts/:id | Archive part |
| POST   | /api/parts/:id/recalculate | Live cost recalculation |

### BOM
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | /api/bom/materials | Material master list |
| GET    | /api/bom/:partId | Get BOM items |
| POST   | /api/bom/:partId/items | Add materials |
| PATCH  | /api/bom/:partId/items/:id | Update quantity |
| DELETE | /api/bom/:partId/items/:id | Remove material |

### Routing
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | /api/routing/work-centers | Work center master |
| GET    | /api/routing/:partId | Get operations |
| POST   | /api/routing/:partId/items | Add operation |
| PATCH  | /api/routing/:partId/items/:id | Toggle/update |
| DELETE | /api/routing/:partId/items/:id | Remove op |

### Analytics
| GET | /api/analytics/dashboard | Stats + recent parts |
| GET | /api/analytics/cost-breakdown | Per-part costs |
| GET | /api/analytics/material-usage | Material frequency |
| GET | /api/analytics/operation-usage | Op frequency |
| GET | /api/analytics/cost-trend | Version-based trend |

### Export
| GET | /api/export/bom/:partId?format=csv | BOM as CSV |
| GET | /api/export/routing/:partId?format=csv | Routing as CSV |
| GET | /api/export/cost-analysis/:partId | Full JSON for PDF |
| GET | /api/export/parts?format=csv | All parts summary |

---

## WebSocket Protocol

**Connect:** `ws://localhost:5000/ws?token=ACCESS_TOKEN&orgId=ORG_ID`

**Client → Server:**
```json
{ "type": "JOIN_PART",     "partId": "abc123" }
{ "type": "LEAVE_PART",    "partId": "abc123" }
{ "type": "PART_UPDATED",  "partId": "abc123", "change": { "field": "bom" } }
{ "type": "PING" }
```

**Server → Client:**
```json
{ "type": "LME_PRICE_UPDATE", "prices": {...}, "lastUpdated": "..." }
{ "type": "PRESENCE_UPDATE",  "partId": "abc123", "viewers": [...] }
{ "type": "PART_UPDATED",     "partId": "abc123", "updatedBy": {...} }
{ "type": "PONG" }
```

---

## Database Commands

```bash
cd backend

# Development migration
npm run db:migrate:dev

# Production migration (safe)
npm run db:migrate

# Open Prisma Studio (DB GUI)
npm run db:studio

# Re-seed demo data
npm run db:seed

# Full reset (⚠️ destroys all data)
npm run db:reset
```

---

## Docker

```bash
# Local full stack
cp .env.example .env    # Fill in JWT secrets
docker compose up -d

# With seeder
docker compose --profile seed up

# View logs
docker compose logs -f backend

# Rebuild after code changes
docker compose build backend && docker compose up -d backend

# Production build
docker compose -f docker-compose.yml up -d
```

---

## Security Features

- ✅ Bcrypt password hashing (12 rounds)
- ✅ JWT access token (15min) + refresh token (7d) rotation
- ✅ Refresh token stored in DB — can be revoked on logout/password change
- ✅ Multi-tenant data isolation via `orgId` scoping on every query
- ✅ Role-based access (SUPER_ADMIN > OWNER > ADMIN > MEMBER)
- ✅ Feature flag gating per plan
- ✅ Rate limiting (10 auth/req per 15min, 100 API/req per 15min)
- ✅ Helmet security headers
- ✅ express-validator on all mutation endpoints
- ✅ Prisma parameterized queries (SQL injection protected)
- ✅ CORS whitelist
- ✅ Soft delete (parts are archived, not deleted)
- ✅ Audit log for all mutations

---

## Adding Real LME Prices

Replace the simulation in `backend/src/services/lmeService.js`:

```js
const fetchLivePrices = async () => {
  const res = await fetch(`${process.env.LME_API_URL}?key=${process.env.LME_API_KEY}`);
  const data = await res.json();
  return {
    copper:   data.XCU_USD,
    brass:    data.XBR_USD,
    steel:    data.STL_USD,
    aluminum: data.XAL_USD,
  };
};
```

Compatible APIs: metals-api.com, metalpriceapi.com, quandl.com

---

## License

MIT — Built with ❤️ by the SimpliCost team
