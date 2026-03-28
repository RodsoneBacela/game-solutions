# ⚡ Game Solutions — React + Node.js

Gaming venue management system. Monorepo with React frontend + Express API.

## Stack
- **Frontend:** React 18 · Vite · Tailwind CSS · React Query · React Router · Zustand · React Hook Form
- **Backend:** Node.js · Express · PostgreSQL · JWT Auth

## Quick Start

```bash
# 1. Install all dependencies (root + both workspaces)
npm install

# 2. Setup environment
cp server/.env.example server/.env
# Edit server/.env with your PostgreSQL credentials

# 3. Create database
psql -U postgres -c "CREATE DATABASE game_solutions_db;"

# 4. Run schema + create default users
npm run db:setup

# 5. Start both servers (API on :4000, React on :5173)
npm run dev
```

Open **http://localhost:5173**

## Default Credentials
| Username   | Password   | Role  |
|------------|------------|-------|
| `admin`    | `admin123` | Admin |
| `operator` | `user123`  | User  |

**Change passwords after first login.**

## Structure
```
game-solutions/
├── package.json          ← Monorepo root (concurrently)
├── server/               ← Express API (port 4000)
│   ├── src/
│   │   ├── server.js
│   │   ├── routes/       ← auth, stations, sessions, api
│   │   ├── middleware/   ← auth (JWT), errorHandler
│   │   ├── validators/   ← express-validator rules
│   │   └── config/       ← db, logger
│   ├── sql/schema.sql
│   └── scripts/setup-db.js
└── client/               ← React app (port 5173 in dev)
    ├── src/
    │   ├── App.jsx        ← Routes + auth guard
    │   ├── pages/         ← 12 page components
    │   ├── components/
    │   │   ├── ui/        ← Shared UI (Modal, Table, Badge…)
    │   │   ├── layout/    ← AppLayout (sidebar + topbar)
    │   │   └── modals/    ← SessionModals, PaymentModal
    │   ├── store/         ← Zustand auth store
    │   └── lib/           ← Axios client, formatters
    ├── tailwind.config.js
    └── vite.config.js     ← Proxies /api → :4000
```

## Production Build
```bash
npm run build          # builds client/dist
NODE_ENV=production npm start   # Express serves built React app
```

## API
Server runs on port 4000. Vite proxies `/api` in development.
All endpoints require `Authorization: Bearer <token>` header except `/api/auth/login`.

See server README or previous docs for full endpoint list.
