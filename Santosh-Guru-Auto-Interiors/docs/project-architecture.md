# Project Architecture

## Layers (backend)

```
HTTP request
   │
   ▼
routes/            URL → middleware chain (auth, role, validation) → controller
   │
middleware/        requireAuth · requireRole · optionalAuth · validate(Zod) · upload (Multer) · errorHandler
   │
controllers/       Thin HTTP handlers: read request, call services/Prisma, send JSON
   │
services/          Business logic: pricing, order codes, inventory deduction, analytics
   │
config/prisma.ts   Prisma client on a PostgreSQL connection pool
   │
PostgreSQL 16      16 tables (see prisma/schema.prisma)
```

## Why it is split this way

- **Routes** show every endpoint and its protection in one place.
- **Validation** (Zod) runs before any controller code, so controllers receive typed, clean data.
- **Services** hold the money logic (pricing, wastage, stock). They are the parts you explain in a Business Analyst interview, and they can be tested without HTTP.
- **Transactions** wrap every operation that changes more than one table: quotation creation, order completion, payment, stock adjustments.

## Security

- Passwords: bcrypt (bcryptjs) with cost factor 12.
- Sessions: JWT signed with `JWT_SECRET`, expiry configurable.
- Authorization: every admin route checks the role on the server. Hiding a button in the frontend is not security.
- Input: every body, query and parameter is validated; unknown settings keys are rejected.
- Uploads: type and size checked; file names are generated on the server.
- Errors: internal details are logged, never returned.
- Headers: Helmet; CORS limited to `CORS_ORIGIN`.

## Frontend (Phase 4)

Planned React + TypeScript + Vite + Tailwind + React Router + Axios + Recharts, consuming the API above. Public pages and the admin area use separate layouts and separate route guards. The folders are already in place under `frontend/src/`.
