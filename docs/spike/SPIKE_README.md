# DB-09 / DB-10 technical spike — scaffold and evidence harness

**Status:** technical setup and spike only. Fase aktif dan status coding gate: lihat [`../core/STATE.md`](../core/STATE.md).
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

## Toolchain dan verifikasi

Versi pin dan perintah verifikasi (`npm ci`, `prisma:validate`,
`prisma:generate`, `typecheck`, `build`, `test:spike`) bersumber tunggal di
[`README.md`](../../README.md) bagian "Toolchain yang dipin" dan "Verifikasi"
(selaras dengan `package.json` dan `.nvmrc`). Gunakan `npm ci`, bukan
`npm install` floating.

## Commands (khusus spike lokal)

```powershell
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

