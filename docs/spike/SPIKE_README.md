# DB-09 / DB-10 technical spike — scaffold and evidence harness

**Status:** technical setup and spike only. **Coding gate: CLOSED.**
**Branch:** `spike/db09-db10-integrity`
**Remote:** `https://github.com/AriAja17/studio-vms.git` — branch
`spike/db09-db10-integrity`. GitHub Actions `spike-verify` terverifikasi
**completed successfully** (job `verify`). Clean-clone dari remote GitHub
terverifikasi 8/8 test PASS. Konfigurasi CI lama (sebelum migrasi) sudah dihapus.

This repository contains a minimal NestJS + Prisma scaffold, a reviewed SQL
migration and automated tests for two database integrity questions:

- **DB-09:** one authoritative reservation table for holds and confirmed
  bookings; PostgreSQL `btree_gist` exclusion with a 2-hour studio buffer;
  ordered row-lock quantity checks for equipment.
- **DB-10:** a database-level `CHECK` enforcing exactly one payment allocation
  source consistent with `source_type`.

No production booking, availability, pricing or payment feature is implemented.
No approved business decision is changed by this scaffold.

## Pinned toolchain

| Item | Version |
|---|---|
| Node.js | 26.5.0 (exact, see `.nvmrc` and `engines`) |
| npm | 12.0.1 |
| TypeScript | 5.9.3 |
| NestJS (`@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`) | 12.6.3 |
| Prisma (`prisma`, `@prisma/client`) | 6.19.3 |
| PostgreSQL binaries (`embedded-postgres`) | 19.0.0-beta.20 |
| `pg` | 8.23.1 |

`package-lock.json` is committed. Install with `npm ci`, never with a floating
`npm install` when reproducing.

## Commands

```powershell
npm ci
npm run prisma:validate
npm run prisma:generate
npm run typecheck
npm run build
npm run test:spike        # starts an isolated embedded PostgreSQL, migrates, tests, stops
npm run db:start          # optional interactive dev DB on 127.0.0.1:55432
npm run db:stop
npm run db:reset
```

The test harness creates its own disposable cluster under `.tmp/pgdata` and
uses development-only credentials from `apps/api/.env.example`. No production
secret or data is used. `.tmp/` and `.env` are git-ignored.

## Scope boundary

- Migration SQL is intentionally reviewed, hand-written SQL: Prisma cannot
  express `btree_gist` EXCLUDE, the generated active-range column or the CHECK
  XOR. `db push` is never used.
- `apps/api/src` contains only a health endpoint; it is not an application feature.
- R-03, R-04 and R-09 remain evidence-gated. Passing these tests does not open
  the coding gate or close OI-26 by itself.

