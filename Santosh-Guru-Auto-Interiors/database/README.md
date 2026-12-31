# Database

| File | Purpose |
|---|---|
| `schema.sql` | Full schema dump from PostgreSQL 16 (tables, types, keys, indexes) |
| `analytical-queries.sql` | 15 business queries for the owner dashboard and BA demonstrations |

Source of truth: `backend/prisma/schema.prisma` and `backend/prisma/migrations/`.
Design write-up with the ER diagram and data dictionary: `docs/database-design.md`.

Run all analytical queries:

```powershell
psql -h localhost -U sgai -d sgai_db -f database\analytical-queries.sql
```
