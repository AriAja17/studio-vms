# AGENTS.md — `apps/api`

Scope: **DB-09/DB-10 technical spike + limited A1 database foundation**,
ditambah A2a account service, A3 RBAC **service-only**, dan A3a audit minimum
sesuai otorisasi terbatas Owner. Ini scaffold minimal NestJS + Prisma, bukan
aplikasi produksi.
Otorisasi A1 hanya untuk fondasi database lokal; bukan implementasi fitur
produksi.

## Yang boleh

- `src/` hanya berisi bootstrap NestJS dan endpoint `GET /health`, ditambah
  layanan internal `auth/` (A2a), `rbac/` (A3), dan `audit/` (A3a) sesuai
  otorisasi terbatas Owner.
- `prisma/schema.prisma` memodelkan tabel spike `resource_reservations`,
  `equipment_pools`, `payment_allocations` ditambah sebelas tabel fondasi A1:
  `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `studios`,
  `equipment`, `orders`, `child_bookings`, `price_snapshots`,
  `price_snapshot_lines`.
- `prisma/migrations/` berisi SQL migrasi yang direview, bukan `db push`:
  `20261204000000_db09_db10_spike` (identik dengan HEAD),
  `20261205000000_oi26_db09_upgrade` (buffer turunan, resource identity, quantity),
  `20261205010000_a1_core_foundation` (sebelas tabel inti A1),
  `20261205020000_a2_account_foundation` (A2a), dan
  `20261205030000_a3a_audit_minimum` (audit append-only A3a).
- `test/spike.test.mjs` berisi 13 test konkurensi/XOR/migrasi
  (DB-09-01..08, DB-MIG-01, DB-10-01..04).
- `test/a1-foundation.test.mjs` berisi 2 test fondasi A1 (deploy fresh dan
  upgrade aditif); diizinkan eksplisit oleh Owner pada 5 Desember 2026.
- `src/rbac/permission-catalog.ts` dan `src/rbac/rbac.service.ts` memuat fondasi
  RBAC A3 service-only (ACC 5 Des 2026): seed peran/katalog tanpa grant,
  effective permission additive, policy delegation, last-admin projected
  (satu state pengganti) dalam transaksi/lock, dan mutation fail-closed;
  tanpa controller, HTTP, session, audit, atau migrasi baru.
- `test/a3-rbac.test.mjs` berisi 9 test A3 service-only.
- `src/audit/audit.service.ts` menyimpan audit append-only dengan correlation
  ID eksplisit, metadata teredaksi, dan TransactionClient caller; tanpa HTTP,
  middleware, hash-chain, atau async logging.
- `test/a3a-audit.test.mjs` berisi 20 test A3a (fresh/upgrade migrasi, kolom
  wajib, append-only, redaksi ketat, rollback atomik setelah mutasi yang sudah
  dieksekusi untuk assign/revoke/replace, kombinasi hapus dua permission admin,
  konkuren revokasi last-admin, revokasi no-op tanpa audit, dan regresi policy).

## Yang dilarang

- Menambahkan modul booking, availability, pricing, payment, endpoint
  produksi, login/session/guard, hash-chain, audit lanjutan, atau mutasi
  account lifecycle tanpa konfirmasi Owner (disertai bukti test). Auth service
  A2a, RBAC service-only A3, dan audit minimum A3a hanya sesuai otorisasi
  terbatas yang tercatat; semuanya tetap tanpa HTTP.
- Memakai kredensial produksi atau data produksi.
- Mengubah constraint DB-09/DB-10 tanpa konfirmasi Owner (disertai bukti test).

## Aturan teknis

- Constraint yang tidak bisa dinyatakan Prisma (`btree_gist`, generated
  `active_blocked_range`, `EXCLUDE`, CHECK XOR) ditulis di SQL migrasi.
- Semua dependency dipin persis; gunakan lockfile root dengan `npm ci`.
- Setiap perubahan harus bisa dibuktikan melalui `npm run test:spike` dan
  log masuk ke `evidence/`.
- RBAC A3 tidak menambah migrasi, dependency, cache persisten, atau HTTP;
  A3a menambah tabel `audit_log_entries` dan trigger penolak UPDATE/DELETE
  (SQLSTATE 42501 / `AUDIT_IMMUTABLE`). Koneksi development saat ini memakai
  superuser, jadi role aplikasi terbatas tetap menjadi defense-in-depth masa
  depan. Mutasi kritis berjalan dalam satu transaksi dengan audit append;
  deactivate/reactivate masih fail-closed sampai account lifecycle A2 selesai.
