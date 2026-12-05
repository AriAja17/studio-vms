# AGENTS.md — `apps/api`

Scope: **DB-09/DB-10 technical spike + limited A1 database foundation**,
ditambah A2a account service dan A3 RBAC **service-only** sesuai otorisasi
terbatas Owner. Ini scaffold minimal NestJS + Prisma, bukan aplikasi produksi.
Otorisasi A1 hanya untuk fondasi database lokal; bukan implementasi fitur
produksi.

## Yang boleh

- `src/` hanya berisi bootstrap NestJS dan endpoint `GET /health`, ditambah
  layanan internal `auth/` (A2a) dan `rbac/` (A3) sesuai otorisasi terbatas
  Owner.
- `prisma/schema.prisma` memodelkan tabel spike `resource_reservations`,
  `equipment_pools`, `payment_allocations` ditambah sebelas tabel fondasi A1:
  `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `studios`,
  `equipment`, `orders`, `child_bookings`, `price_snapshots`,
  `price_snapshot_lines`.
- `prisma/migrations/` berisi SQL migrasi yang direview, bukan `db push`:
  `20261204000000_db09_db10_spike` (identik dengan HEAD),
  `20261205000000_oi26_db09_upgrade` (buffer turunan, resource identity, quantity),
  dan `20261205010000_a1_core_foundation` (sebelas tabel inti A1).
- `test/spike.test.mjs` berisi 13 test konkurensi/XOR/migrasi
  (DB-09-01..08, DB-MIG-01, DB-10-01..04).
- `test/a1-foundation.test.mjs` berisi 2 test fondasi A1 (deploy fresh dan
  upgrade aditif); diizinkan eksplisit oleh Owner pada 5 Desember 2026.
- `src/rbac/permission-catalog.ts` dan `src/rbac/rbac.service.ts` memuat fondasi
  RBAC A3 service-only (ACC 5 Des 2026): seed peran/katalog tanpa grant,
  effective permission additive, policy delegation/last-admin, dan mutation
  fail-closed; tanpa controller, HTTP, session, audit, atau migrasi baru.
- `test/a3-rbac.test.mjs` berisi 9 test A3 service-only.

## Yang dilarang

- Menambahkan modul booking, availability, pricing, payment, audit, endpoint
  produksi, login/session/guard, atau mutasi RBAC aktif tanpa konfirmasi Owner
  (disertai bukti test). Auth service A2a dan RBAC service-only A3 hanya
  sesuai otorisasi terbatas yang tercatat; keduanya tetap tanpa HTTP.
- Memakai kredensial produksi atau data produksi.
- Mengubah constraint DB-09/DB-10 tanpa konfirmasi Owner (disertai bukti test).

## Aturan teknis

- Constraint yang tidak bisa dinyatakan Prisma (`btree_gist`, generated
  `active_blocked_range`, `EXCLUDE`, CHECK XOR) ditulis di SQL migrasi.
- Semua dependency dipin persis; gunakan lockfile root dengan `npm ci`.
- Setiap perubahan harus bisa dibuktikan melalui `npm run test:spike` dan
  log masuk ke `evidence/`.
- RBAC A3 tidak menambah migrasi, dependency, cache persisten, atau audit;
  `audit_log_entries` dan mutasi kritis tetap menjadi A3a.
