# AGENTS.md — `apps/api`

Scope: **DB-09/DB-10 technical spike + limited A1 database foundation**.
Ini scaffold minimal NestJS + Prisma, bukan aplikasi produksi. Otorisasi A1
hanya untuk fondasi database lokal; bukan implementasi fitur produksi.

## Yang boleh

- `src/` hanya berisi bootstrap NestJS dan endpoint `GET /health`.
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

## Yang dilarang

- Menambahkan modul booking, availability, pricing, payment, auth, RBAC, audit,
  atau endpoint produksi tanpa konfirmasi Owner (disertai bukti test).
- Memakai kredensial produksi atau data produksi.
- Mengubah constraint DB-09/DB-10 tanpa konfirmasi Owner (disertai bukti test).

## Aturan teknis

- Constraint yang tidak bisa dinyatakan Prisma (`btree_gist`, generated
  `active_blocked_range`, `EXCLUDE`, CHECK XOR) ditulis di SQL migrasi.
- Semua dependency dipin persis; gunakan lockfile root dengan `npm ci`.
- Setiap perubahan harus bisa dibuktikan melalui `npm run test:spike` dan
  log masuk ke `evidence/`.
