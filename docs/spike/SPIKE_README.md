# DB-09 / DB-10 technical spike — scaffold and evidence harness

**Status:** technical setup and spike only. Fase aktif dan status coding gate: lihat [`../core/STATE.md`](../core/STATE.md).
**Branch:** `spike/db09-db10-integrity`
**Remote:** `https://github.com/AriAja17/studio-vms.git` — branch
`spike/db09-db10-integrity`. GitHub Actions `spike-verify` terverifikasi
**completed successfully** (job `verify`). Clean-clone dari remote GitHub
terverifikasi 8/8 test PASS. Konfigurasi CI lama (sebelum migrasi) sudah dihapus.

Catatan 5 Desember 2026 (revisi Rencana v3): harness lokal memuat **13 test**
(DB-09-01..08, DB-MIG-01, DB-10-01..04) dengan buffer 2 jam yang diturunkan di
database, resource identity CHECK, quantity `SUM(quantity)` dengan ordered row
lock, dan validasi migrasi fresh + upgrade memakai `prisma migrate deploy` asli.
Run lokal **13/13 PASS** tercatat di
[`evidence/09-oi26-db09-f1-f4.log`](../../evidence/09-oi26-db09-f1-f4.log).
Migration lama `20261204000000_db09_db10_spike` dipertahankan identik dengan
HEAD; seluruh perubahan ada di `20261205000000_oi26_db09_upgrade`. Klaim
clean-clone 8/8 di atas tetap historis; belum diverifikasi ulang setelah
penambahan test dan tidak di-commit/push pada pekerjaan ini.

Catatan tindak lanjut non-blocking (review DB-09, 5 Desember 2026): tiga item
belum diuji/diverifikasi terpisah — (1) INSERT/UPDATE langsung yang mengirim
`buffered_until` salah, (2) perbandingan per-baris `blocked_end` lama terhadap
buffer turunan 2 jam, dan (3) pemeriksaan konflik overlap legacy sebelum
EXCLUDE dipasang pada database terisi. Rincian ada di
[`../design/VMS_Database_Design_Document_v0_2.md`](../design/VMS_Database_Design_Document_v0_2.md)
§7. Tidak mengubah status OI-26/R-04/Coding Gate maupun hasil test.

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

