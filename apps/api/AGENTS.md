# AGENTS.md — `apps/api`

Scope: **spike-only**. Ini scaffold minimal NestJS + Prisma untuk DB-09/DB-10,
bukan aplikasi produksi.

## Yang boleh

- `src/` hanya berisi bootstrap NestJS dan endpoint `GET /health`.
- `prisma/schema.prisma` hanya memodelkan tabel spike:
  `resource_reservations`, `equipment_pools`, `payment_allocations`.
- `prisma/migrations/` berisi SQL migrasi yang direview, bukan `db push`.
- `test/spike.test.mjs` berisi 8 test konkurensi/XOR.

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
