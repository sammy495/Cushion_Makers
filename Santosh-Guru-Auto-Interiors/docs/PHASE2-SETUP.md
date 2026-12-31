# Phase 2 – Backend and Database Setup

This guide takes you from an empty computer to a running API with a PostgreSQL database and a passing end-to-end test.

Tested in this project with **PostgreSQL 16.16**, **Node.js 22**, **Prisma 6.19.3**. Windows and macOS steps are standard; the commands below were verified on Linux.

---

## 1. Install PostgreSQL

| OS      | How |
|---------|-----|
| Windows | Download **PostgreSQL 16** from https://www.postgresql.org/download/windows/ (EDB installer). Keep the default port **5432**. Remember the password you set for the `postgres` user. |
| macOS   | `brew install postgresql@16 && brew services start postgresql@16` (or use the EDB installer). |
| Ubuntu / Debian | `sudo apt update && sudo apt install -y postgresql postgresql-contrib && sudo service postgresql start` |

Check it works:

```bash
psql --version
```

## 2. Create the database and a dedicated user

Open a terminal, connect as the administrator, and run:

```bash
psql -U postgres
```

Inside `psql` (replace the password with your own strong one):

```sql
CREATE USER sgai WITH PASSWORD 'choose-a-strong-password';
CREATE DATABASE sgai_db OWNER sgai;
\q
```

Verify the new login:

```bash
psql -h localhost -U sgai -d sgai_db -c "select version();"
```

(On Windows, use the SQL Shell (psql) that came with the installer, or pgAdmin → Query Tool.)

## 3. Install Node.js

Install **Node.js 20 or 22 LTS** from https://nodejs.org. Check:

```bash
node -v
npm -v
```

## 4. Configure the backend

```bash
cd backend
cp .env.example .env          # on Windows: copy .env.example .env
```

Edit `backend/.env`:

| Variable | What to put |
|----------|-------------|
| `DATABASE_URL` | `postgresql://sgai:choose-a-strong-password@localhost:5432/sgai_db?schema=public` |
| `JWT_SECRET` | A random string of at least 32 characters. Generate one: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `ADMIN_EMAIL` | The owner's login email (used only by the seed) |
| `ADMIN_PASSWORD` | A strong password for the owner (used only by the seed, at least 8 characters) |

Never commit `.env`. It is already listed in `.gitignore`.

## 5. Install dependencies

```bash
cd backend
npm install
```

`npm install` also runs `prisma generate` automatically, which builds the typed database client.
If you ever need it again: `npm run prisma:generate`.

## 6. Create the tables

```bash
npm run prisma:migrate
```

This runs `prisma migrate deploy`, which applies `prisma/migrations/0001_init/migration.sql` (16 tables, enums, indexes, foreign keys).

Check in psql:

```bash
psql -h localhost -U sgai -d sgai_db -c '\dt'
```

## 7. Seed reference data and the owner account

```bash
npm run db:seed
```

This creates:
- 5 product categories and 4 vehicle categories (two-wheeler, auto-rickshaw, tempo/van, four-wheeler).
- The 6 example vehicles (TVS Jupiter, Honda Activa, Bajaj RE Auto, Force Traveller, Maruti Swift, Mahindra Bolero).
- Site settings with **empty** phone, WhatsApp, hours and social links. Public prices are **hidden** by default.
- 5 inventory items (Rexine, Waterproof Fabric, Foam, MS Pipe, LED Accessories).
- The owner account from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
- 6 **DEMO** products (SKUs start with `DEMO-`) with sample prices so the API can be tested. **Replace or delete them before publishing.**

The seed is safe to run again: it does not create duplicate demo products.

## 8. Start the API

```bash
npm run dev
```

You should see:

```
Santosh and Guru API running at http://localhost:4000/api
```

Open http://localhost:4000/api/health in a browser. You should see `"database":"connected"`.

## 9. Run the end-to-end tests

Keep the API running. In a **second terminal**:

```bash
cd backend
npm run test:api
```

Expected result: `40 passed, 0 failed`. The tests cover public catalogue, hidden prices, login, compatibility checks, server-side pricing, order codes, POS completion, inventory deduction with wastage, rollback on insufficient stock, Udhaar, cancellation, uploads, settings, expenses and analytics.

## 10. Production build (optional)

```bash
npm run build      # compiles TypeScript into dist/
npm start          # runs dist/src/server.js
```

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `Could not start the API … connect ECONNREFUSED` | PostgreSQL is not running. Start the service (Windows: Services → postgresql-x64-16; macOS: `brew services start postgresql@16`; Linux: `sudo service postgresql start`). |
| `password authentication failed for user "sgai"` | The password in `DATABASE_URL` does not match step 2. Re-run `ALTER USER sgai WITH PASSWORD '…';` in psql. |
| `database "sgai_db" does not exist` | Run `CREATE DATABASE sgai_db OWNER sgai;` (step 2). |
| `Invalid environment configuration` | A value in `backend/.env` is missing or too short (JWT_SECRET needs 32+ characters). |
| `Set ADMIN_EMAIL and ADMIN_PASSWORD …` during seed | Add both to `backend/.env`, then run `npm run db:seed` again. |
| Port 4000 already in use | Change `PORT` in `.env`, and `API_URL` when running `npm run test:api`. |
| Prisma tries to download engines on your PC | Normal on a home PC with internet access; it happens once during `npm install`. |

## Where things live

| Thing | Location |
|-------|----------|
| API code | `backend/src/` |
| Database schema (source of truth) | `backend/prisma/schema.prisma` |
| SQL migration | `backend/prisma/migrations/0001_init/migration.sql` |
| Seed script | `backend/prisma/seed/index.ts` |
| Uploaded images | `backend/uploads/<category>/` (served at `/uploads/...`). The database stores only the path. |
| Connection settings | `backend/.env` (never committed) |
| Smoke tests | `backend/scripts/smoke-test.ts` |
