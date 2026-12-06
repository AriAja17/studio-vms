# AGENTS.md — `apps/api`

Scope: **DB-09/DB-10 technical spike + limited A1 database foundation**,
ditambah A2a account service, A3 RBAC **service-only**, dan A3a audit minimum
sesuai otorisasi terbatas Owner. Ini scaffold minimal NestJS + Prisma, bukan
aplikasi produksi.
Otorisasi A1 hanya untuk fondasi database lokal; bukan implementasi fitur
produksi.
A2-B2 menambah adapter email SMTP provider-neutral (Nodemailer 10.6.3, approved)
untuk dev/CI via Mailpit; production provider tetap TBD (R-08 partially resolved).

## Yang boleh

- `src/` hanya berisi bootstrap NestJS dan endpoint `GET /health`, ditambah
  layanan internal `auth/` (A2a), `rbac/` (A3), dan `audit/` (A3a) sesuai
  otorisasi terbatas Owner, ditambah modul MVP `catalog/` (A5, WF-18/WF-20):
  `apps/api/src/catalog/studio.service.ts`, `equipment.service.ts`,
  `studio.controller.ts`, `equipment.controller.ts`, `studio.dto.ts`,
  `equipment.dto.ts` (CRUD Studio/Equipment + guards; hanya lingkup MVP).
- Modul MVP `availability/` (A6, WF-18/WF-22): `time.ts`, `availability.dto.ts`,
  `availability.service.ts`, `availability.controller.ts`
  (`GET /studios/:id/availability`, public; jam operasional same-day, buffer 2h,
  bentrok, stok equipment; `CLOCK` + `AVAILABILITY_NOW`; `APP_TIMEZONE`
  default `Asia/Jakarta`); tanpa migrasi baru; tanpa perubahan DB-09/DB-10.
- Modul MVP `pricing/` (A6, WF-22): `pricing.service.ts` (`buildQuote` +
  pure `computeQuote`, BigInt money string JSON, `DP_FIXED_AMOUNT` default
  Rp50.000 `DP_CONFIG_INVALID`, `STUDIO_RATE_NOT_CONFIGURED`, `IDR`,
  preview-only **tanpa** `price_snapshots`/`orders`/`child_bookings`,
  `pricing.controller.ts` `POST /quotes`, public; hanya lingkup MVP).
- Modul MVP `openapi/` (A6, WF-22): `openapi-v0.ts` (OpenAPI 3.0.3 hand-written,
  `ErrorEnvelope`), `openapi.controller.ts` `GET /docs` (Swagger UI 5 +
  noscript) + `GET /docs/openapi.json`; registered in `AuthModule`; tanpa dependency baru.
- Modul MVP `orders/` (A7, MVP H4, WF-18/WF-23): `orders.dto.ts`
  (`validateCreateOrderBody`, `validateIdempotencyKey`), `orders.service.ts`
  (`OrdersService.createOrder` atomic `prisma.$transaction`: idempotency replay
  + `requestHash` sha256 canonical JSON, equipment `FOR UPDATE` id-order,
  `new AvailabilityService(tx)` H3 rules, one `PENDING_PAYMENT`/customer
  (`ORDER_PENDING_EXISTS`, partial unique `orders_one_pending_payment_per_customer`),
  `PricingService.computeQuote`, order + child booking + `price_snapshots`/
  `price_snapshot_lines`, `resource_reservations` STUDIO+EQUIPMENT `HELD`,
  `currency=IDR`, `channel=ONLINE`, `dpDeadlineAt=submittedAt+DP_DEADLINE_MINUTES`
  default 30 (`DP_DEADLINE_CONFIG_INVALID`), `dpAmount=min(DP_FIXED_AMOUNT,total)`,
  `SLOT_UNAVAILABLE`, `CONFLICT`, `IDEMPOTENCY_KEY_REUSED` 422; race handling
  `P2034` retry once, `23505`, `23P01`, idempotency concurrent re-read;
  `expireOverdueOrders` `FOR UPDATE SKIP LOCKED` -> `EXPIRED`; no scheduler),
  `orders.controller.ts` `POST /orders` + `OriginGuard` + `SessionAuthGuard` +
  `PermissionsGuard('order:create')`, `Idempotency-Key` required
  (`IDEMPOTENCY_KEY_REQUIRED` 400), `INVALID_REQUEST` 400, `@Res` 201/replay
  status; registered in `AuthModule`.
- `apps/api/src/common/http-error.ts` `HttpError` (status, code, message,
  details?) mapped in `HttpErrorFilter` `{ error: { code, message, details? } }`.
- `PricingService.computeQuote` static alias of pure `computeQuote`;
  `AvailabilityService` accepts `PrismaClient | Prisma.TransactionClient`.
- `prisma/schema.prisma` memodelkan tabel spike `resource_reservations`,
  `equipment_pools`, `payment_allocations` ditambah sebelas tabel fondasi A1:
  `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `studios`,
  `equipment`, `orders`, `child_bookings`, `price_snapshots`,
  `price_snapshot_lines`.
- `prisma/migrations/` berisi SQL migrasi yang direview, bukan `db push`:
  `20261204000000_db09_db10_spike` (identik dengan HEAD),
  `20261205000000_oi26_db09_upgrade` (buffer turunan, resource identity, quantity),
  `20261205010000_a1_core_foundation` (sebelas tabel inti A1),
  `20261205020000_a2_account_foundation` (A2a),
  `20261205030000_a3a_audit_minimum` (audit append-only A3a),
  `20261206000000_a4_auth_sessions` (auth_sessions A4),
  `20261206010000_a5_studio_equipment` (A5 `studios.facilities` +
  `studio_operating_hours`, same-day hours unique per day, FK cascade),
  `20261206020000_a7_orders_booking` (A7 partial unique
  `orders_one_pending_payment_per_customer`, `idempotency_keys`, no FK).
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
- `src/auth/smtp-token-delivery.ts` adalah adapter SMTP provider-neutral
  (`TokenDeliveryPort`) untuk `VERIFY_EMAIL`/`SET_PASSWORD`/`RESET_PASSWORD`.
  Config env: `SMTP_HOST` (default `127.0.0.1`), `SMTP_PORT` (default `1025`),
  `SMTP_SECURE` (default `false`, strict parse: hanya `true/false/1/0/yes/no`,
  invalid non-empty => `EMAIL_DELIVERY_CONFIG_INVALID`), `SMTP_FROM` (default
  `VMS <no-reply@vms.local>`), `SMTP_USER`/`SMTP_PASS` opsional (keduanya wajib
  bila salah satu diisi). Fail closed pada config invalid; tidak ada fallback
  Noop; tidak log token/body/credential. Bounded retry: max **3** total attempts
  (hard max, no silent clamp), backoff singkat; retry 4xx/network transient,
  no retry 5xx permanent. Error stabil: `EMAIL_DELIVERY_FAILED` /
  `EMAIL_DELIVERY_CONFIG_INVALID`. Belum ada durable outbox/queue/scheduler;
  outcome SMTP uncertain dapat berarti duplicate delivery (terbatas, didokumentasikan).
  `AccountService.requestPasswordReset()` tetap enumeration-safe saat delivery
  gagal untuk akun yang ada (shape `{accepted:true}` identik; sinyal operasional
  internal tersanitasi, kode stabil saja; error non-delivery tidak ditelan).
- `docker-compose.mailpit.yml` (isolated) menjalankan Mailpit untuk dev/CI test:
  SMTP `127.0.0.1:1025`, Web UI/API `http://127.0.0.1:8025`, image pinned
  `axllent/mailpit:v1.34.1`, healthcheck `/mailpit readyz`, tanpa kredensial prod.
- `prisma/seed.mjs` (A5, WF-20 + WF-21): seed demo idempotent (`node apps/api/prisma/seed.mjs`
  setelah build; DATABASE_URL dari env/.env; `require('../dist/auth/password.service.js')`
  untuk hashing; fixed UUID; upsert everywhere; empat role builtin; `studio_operating_hours`
  deleteMany+createMany; demo users password `Demo1234!` hanya di komentar, tidak dilog;
  `SEED OK studios=3 equipment=5 users=4 grants=38`). WF-21 (Owner ACC 6 Des 2026):
  `DEMO_ROLE_GRANTS` upsert `role_permissions` demo per role (SUPER_ADMIN 8 + MANAGER 12 +
  STAFF 8 + CUSTOMER 10 = 38; kode permission tidak dikenal throw; **no critical permission**;
  tanpa audit A3a, diterima untuk data demo saja; bukan kebijakan role produksi);
  `RbacService.ensureSeed()` **tetap nol grant**.
- `test/a5-catalog-http.test.mjs` berisi 17 test HTTP A5 (Nest fakes, no DB) dan
  `test/a5-seed.test.mjs` berisi test seed idempotent (embedded Postgres fresh
  `vms_a5`, `prisma migrate deploy`, seed dua kali; 3 studio + 20 jam + 5 equipment
  + 4 user + 4 role + 4 user_roles stabil, WF-21 `role_permissions` 38 grant stabil/idempotent).
- `test/a6-availability-pricing.test.mjs` berisi test HTTP A6 H3 availability +
  quote (Nest fakes, no DB; CLOCK deterministik; 19 test di tree ini) dan
  `test/a6-openapi.test.mjs` berisi 5 test OpenAPI v0 (dokumen + `/docs`).
- `test/a7-orders-http.test.mjs` berisi 7 test HTTP A7 H4 `POST /orders`
  (Nest fakes, no DB) dan `test/a7-orders-booking.test.mjs` berisi 8 test
  embedded Postgres `vms_a7` (`prisma migrate deploy`, real Prisma + services;
  konkurensi, idempotency, one-pending, DP+deadline, snapshot, reservations,
  expire); bukti `evidence/21-a7-orders-booking.log`.
- `test/a2-email-delivery.test.mjs` berisi tes integrasi Mailpit (butuh Mailpit
  berjalan) + tes failure/config/noop/fail-closed non-Mailpit. Tes Mailpit yang
  tidak bisa dijalankan harus dilaporkan NOT RUN/BLOCKED (bukan PASS/skip-pass).

## Yang dilarang

- Menambahkan modul availability/pricing hanya lingkup MVP H3 (WF-18/WF-22;
  lihat Yang boleh); di luar lingkup MVP tetap dilarang. **OpenAPI v0**
  (`openapi/`, WF-22) tanpa dependency; tidak ada migrasi/PriceSnapshot baru H3.
- Menambahkan modul booking, payment, endpoint
  produksi, hash-chain, audit lanjutan, atau mutasi account lifecycle tanpa
  konfirmasi Owner (disertai bukti test). Auth service A2a, RBAC service-only A3,
  dan audit minimum A3a hanya sesuai otorisasi terbatas yang tercatat; semuanya
  tetap tanpa HTTP. Adapter SMTP A2-B2 juga tetap tanpa HTTP controller/route.
  Login/session/guard (`auth_sessions`) kini diotorisasi untuk MVP (WF-18/WF-19,
  Owner ACC 6 Des 2026): implementasi H1 (session server-side + RBAC guard +
  login/logout/me + CSRF Origin) sesuai keputusan WF-19 sudah ada di working tree
  lokal; di luar lingkup MVP tetap dilarang.
- Memakai kredensial produksi atau data produksi.
- Mengubah constraint DB-09/DB-10 tanpa konfirmasi Owner (disertai bukti test).
- Menambah dependency selain `nodemailer@10.6.3` (approved A2-B2) tanpa
  persetujuan Supervisor terpisah.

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
