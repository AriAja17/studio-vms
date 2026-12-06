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
- Modul MVP `openapi/` (A6, WF-22 + A10 MVP H7): `openapi-v0.ts` (OpenAPI 3.0.3
  hand-written, **final MVP v0 `version 0.3.0`**, `ErrorEnvelope` **traceId required**,
  schemas `OrderResponse`/`QuoteResponse`/`AvailabilityResponse`/`BookingView`/`PaymentInitiateResponse`,
  semua path+method di list WF-26 incl `/docs` + `/docs/openapi.json`),
  `openapi.controller.ts` `GET /docs` (Swagger UI 5 + noscript) + `GET /docs/openapi.json`;
  registered in `AuthModule`; tanpa dependency baru.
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
- Modul MVP `payments/` (A8, MVP H5, WF-18/WF-24): `payment-gateway.ts`
  (`PaymentGateway`, `CheckoutInput/Result`, `PaymentEvent`, `PAYMENT_GATEWAY`),
  `simulated-payment-gateway.ts` (`SIMULATED`, `sim_`+UUID, `checkout_url
  https://sim.payments.local/checkout/...`, HMAC-SHA256 `sha256=<hex>`
  `timingSafeEqual` length-check-first over raw bytes, **secret env
  `PAYMENT_WEBHOOK_SECRET` only, never persisted or logged**, unset/empty ->
  `PAYMENT_WEBHOOK_SECRET_NOT_CONFIGURED`, invalid -> null -> `INVALID_SIGNATURE`
  401, malformed -> `INVALID_WEBHOOK_PAYLOAD` 400, `signSimulatedPayload`
  helper), `payments.service.ts` (`initiate` order `FOR UPDATE` + customer,
  `PENDING_PAYMENT`, `ORDER_NOT_PAYABLE` 409, `ORDER_EXPIRED` 409 + expire,
  `dpAmount=min(DP_FIXED_AMOUNT,total)` active snapshot env same rule as
  PricingService, reuse `INITIATED`, attempt `expires_at=dpDeadlineAt`;
  `handleWebhook` `payload_hash` sha256(rawBody), dedupe `(provider,event_id)`
  `duplicate`, `already_processed`, `AMOUNT_MISMATCH` 422, `FAILED`, on-time
  SUCCEEDED -> order/child `CONFIRMED` + HELD->`CONFIRMED` + attempt `SUCCEEDED`
  + `paid_at`, late -> `MANUAL_ACTION_REQUIRED` + expire never confirm,
  `NOT_FOUND` 404 event recorded; `expireOverdueOrder`; no ledger DP allocation),
  `payments.controller.ts` `POST /orders/:id/payments/initiate` `OriginGuard`
  +`SessionAuthGuard`+`PermissionsGuard('payment:initiate')` 201 + public
  `POST /webhooks/payments` `@HttpCode(200)` `req.rawBody` 400 `INVALID_REQUEST`;
  registered in `AuthModule`. `GET /orders/:id` orders (session, owner or
  `booking:read-operational`, lazy `expireOverdueOrder`, 404);
  `orders/order-expiry.job.ts` `OrderExpiryJob` 60s `unref` sanitized swallow
  registered in `AuthModule`; `main.ts` `rawBody:true`.
- Modul MVP `bookings/` (A9, MVP H6, WF-18/WF-25): `bookings.dto.ts`
  (`validateListFilter` `?status=&date=&from=&to=`, `YYYY-MM-DD` valid kalender
  `from<=to`, unknown props invalid; `validateStatusUpdate` exactly
  `{status:'CHECKED_IN'|'COMPLETED'}`), `bookings.service.ts`
  (`BookingsService` PrismaClient + `@Optional() @Inject(CLOCK)`; view model
  `{bookingId,orderId,orderStatus,studioId,studioName,startsAt,endsAt,durationHours
  (string|null),status,totalAmount,dpAmount,cancelledAt,cancelNote}` money string
  tanpa data pribadi customer; `listMine` `orders.customerId=customerId`;
  `listOperational`; `getForViewer` 404 uuid/missing + 403; `cancel`
  `prisma.$transaction` `SELECT ... FOR UPDATE` child_bookings+orders 404 + 403
  owner/`booking:cancel:manage` + 409 `BOOKING_NOT_CANCELLABLE`
  (PENDING_PAYMENT/CONFIRMED) + 409 `BOOKING_ALREADY_STARTED` (`startsAt<=now`)
  + batas 24h `DP menjadi kredit (dicatat manual, tanpa ledger)` vs `DP hangus`
  (tepat 24:00:00 kredit; 23:59:59 hangus; tanpa ledger) `CANCELLED` +
  `cancelled_at`/`cancel_note`, order `CANCELLED`, reservations HELD/CONFIRMED ->
  `CANCELLED`, return view + note; `updateStatus` hanya `CONFIRMED->CHECKED_IN` +
  `CHECKED_IN->COMPLETED` 409 `INVALID_STATUS_TRANSITION`, order sinkron,
  reservations tidak disentuh untuk CHECKED_IN / tetap `CONFIRMED` untuk
  COMPLETED; `bookings.controller.ts` `@Controller()` + `OriginGuard`
  `GET /me/bookings` (session) `GET /bookings` (`booking:read-operational`)
  `GET /bookings/:id` (owner atau `booking:read-operational` via `RbacService`)
  `POST /bookings/:id/cancel` (owner atau `booking:cancel:manage`)
  `PATCH /bookings/:id/status` (`booking:read-operational`; **MVP
  simplification; production uses checkin/checkout-specific permissions**)
  400 `INVALID_REQUEST`, registered in `AuthModule`; tanpa dependency baru).
- CORS allowlist + multi-origin CSRF OriginGuard: `apps/api/src/common/origins.ts`
  shared `parseOrigins` (comma-separated, trimmed, empty dropped);
  `main.ts` `app.enableCors` exact-origin allowlist `CORS_ORIGINS`
  (default `http://localhost:3000,http://localhost:3001`, `credentials:true`,
  no `*`, methods GET/POST/PATCH/DELETE/OPTIONS, allowed headers
  content-type/idempotency-key/x-signature/x-request-id, `maxAge` 600);
  `OriginGuard` `APP_ORIGIN` comma-separated multi-origin (default
  `http://localhost:3000`); mutating request with present `Origin` must match
  one entry exactly else 403 `CSRF_ORIGIN_REJECTED`; missing Origin allowed.
- `apps/api/src/common/http-error.ts` `HttpError` (status, code, message,
  details?) mapped in `HttpErrorFilter` `{ error: { code, message, traceId, details? } }`.
  A10 (MVP H7): **uniform error envelope with `traceId`**; `traceId` = incoming
  `x-request-id` header when non-empty printable string (max 100 chars) else
  `randomUUID()`; `x-request-id` response header set to same value; status/code
  mapping unchanged; never stack traces.
- `PricingService.computeQuote` static alias of pure `computeQuote`;
  `AvailabilityService` accepts `PrismaClient | Prisma.TransactionClient`.
- `prisma/schema.prisma` memodelkan tabel spike `resource_reservations`,
  `equipment_pools`, `payment_allocations` ditambah sebelas tabel fondasi A1:
  `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `studios`,
  `equipment`, `orders`, `child_bookings`, `price_snapshots`,
  `price_snapshot_lines`, ditambah `payment_attempts`/`payment_events` (A8,
  WF-24).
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
  `orders_one_pending_payment_per_customer`, `idempotency_keys`, no FK),
  `20261206030000_a8_payments` (A8 `payment_attempts` + `payment_events`,
  BigInt amount, `provider_ref` unique, `(provider,event_id)` unique
  `payment_events_provider_event_key`, no FK, no edit old migrations),
  `20261206040000_a9_booking_status` (A9 additive `ALTER TYPE
  fase_a_booking_status ADD VALUE IF NOT EXISTS 'CHECKED_IN'` + `'COMPLETED'`,
  `child_bookings.cancelled_at timestamptz`, `child_bookings.cancel_note text`,
  no edit old migrations; Prisma `FaseABookingStatus` + `ChildBooking.cancelledAt`
  /`cancelNote`).
- `20261206040000_a9_booking_status` meminta urutan enum Prisma `FaseABookingStatus`
  diselaraskan dengan urutan append Postgres: `PENDING_PAYMENT`, `CONFIRMED`,
  `CANCELLED`, `EXPIRED`, `CHECKED_IN`, `COMPLETED`.
- `20261206050000_a10_resource_blocks` (B3 MVP H8): tabel `studio_blocks`
  (`id uuid PK, studio_id uuid NOT NULL, starts_at, ends_at timestamptz NOT NULL,
  reason text, created_by uuid, created_at timestamptz DEFAULT now(),
  CHECK starts_at < ends_at`, index `(studio_id, starts_at)`) + `equipment_blocks`
  (`+ quantity integer NOT NULL CHECK quantity > 0`, index `(equipment_id, starts_at)`);
  no edit old migrations; Prisma `StudioBlock`/`EquipmentBlock`.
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
  setelah build (fallback TypeScript source bila dist belum ada); DATABASE_URL dari env/.env; `PasswordService` (dist `auth/password.service.js`, fallback `src/auth/password.service.ts`)
  untuk hashing; fixed UUID; upsert everywhere; empat role builtin; `studio_operating_hours`
  deleteMany+createMany; demo users password `Demo1234!` hanya di komentar, tidak dilog;
  `SEED OK studios=3 equipment=5 users=4 grants=38 bookings=4`). WF-21 (Owner ACC 6 Des 2026):
  `DEMO_ROLE_GRANTS` upsert `role_permissions` demo per role (SUPER_ADMIN 8 + MANAGER 12 +
  STAFF 8 + CUSTOMER 10 = 38; kode permission tidak dikenal throw; **no critical permission**;
  tanpa audit A3a, diterima untuk data demo saja; bukan kebijakan role produksi);
  `RbacService.ensureSeed()` **tetap nol grant**.
- `test/a5-catalog-http.test.mjs` berisi 17 test HTTP A5 (Nest fakes, no DB) dan
  `test/a5-seed.test.mjs` berisi test seed idempotent (embedded Postgres fresh
  `vms_a5`, `prisma migrate deploy`, seed dua kali; 3 studio + 20 jam + 5 equipment
  + 4 user + 4 role + 4 user_roles stabil, WF-21 `role_permissions` 38 grant stabil/idempotent;
  A10 `bookings=4` demo bookings + snapshot/line/reservation/payment stabil, `SEED OK ... bookings=4`).
- `test/a6-availability-pricing.test.mjs` berisi test HTTP A6 H3 availability +
  quote (Nest fakes, no DB; CLOCK deterministik; 19 test di tree ini) dan
  `test/a6-openapi.test.mjs` berisi 5 test OpenAPI v0 (dokumen + `/docs`;
  A10 diperluas: version `0.3.0`, semua path+method, `ErrorEnvelope` requires `traceId`, schema baru).
- `test/a7-orders-http.test.mjs` berisi 7 test HTTP A7 H4 `POST /orders`
  (Nest fakes, no DB) dan `test/a7-orders-booking.test.mjs` berisi 10 test
  embedded Postgres `vms_a7` (`prisma migrate deploy`, real Prisma + services;
  konkurensi, idempotency, one-pending, DP+deadline, snapshot, reservations,
  expire); bukti `evidence/21-a7-orders-booking.log`.
- `test/a8-payments-http.test.mjs` berisi 9 test HTTP A8 H5 (Nest fakes, no
  DB) dan `test/a8-payments-booking.test.mjs` berisi 14 test embedded Postgres
  `vms_a8` (`prisma migrate deploy`, real Prisma + services + real
  `SimulatedPaymentGateway`, test secret `PAYMENT_WEBHOOK_SECRET` set
  in-process + restored, fake value not committed; valid/wrong signature,
  duplicate, late, expiry incl. `OrderExpiryJob.tick`, lazy `GET /orders/:id`,
  FAILED, amount mismatch, already_processed, initiate reuse); regression
  A7 10/10 + A6 19/19 + A4 10/10; bukti `evidence/22-a8-payments.log`.
- `test/a9-bookings-http.test.mjs` berisi 11 test HTTP A9 H6 (Nest fakes,
  deterministic `CLOCK`; 401 `/me/bookings`, 403 other customer cancel/read,
  owner + `booking:read-operational` 200, 24:00:00 vs 23:59:59 boundary,
  invalid transitions, staff list permission + filters, invalid filter 400,
  cancel already `CANCELLED` 409, Origin mismatch `CSRF_ORIGIN_REJECTED`) dan
  `test/a9-bookings-db.test.mjs` berisi 7 test embedded Postgres `vms_a9`
  (`prisma migrate deploy`, real Prisma + services; cancel >=24h kredit /
  <24h hangus, order + reservations `CANCELLED`, invalid transition row
  unchanged, `CONFIRMED->CHECKED_IN->COMPLETED` persisted order sinkron,
  list filtering); regression A8 14/14 + A7 10/10 + A4 10/10; bukti
  `evidence/23-a9-bookings.log`.
- **A10 (MVP H7)**: `test/a10-error-envelope.test.mjs` (Nest fakes; 400/401/403/404/409/422;
  exact `{error:{code,message,traceId}}` + optional `details`; `x-request-id` header==traceId;
  two requests different traceIds; provided `x-request-id` echoed; no stack) +
  `test/a10-main-flow.test.mjs` (embedded Postgres `vms_a10`, `prisma migrate deploy`, real Prisma +
  services + `SimulatedPaymentGateway` + fake token delivery; fixed `CLOCK`; register->verify->login->
  session->listActive->availability->createOrder 201->initiate->HMAC webhook SUCCEEDED->CONFIRMED->
  staff CHECKED_IN->COMPLETED; cleanup postgres + restore env); regresi semua test error-body
  ditambah `assertTraceId`; bukti `evidence/24-a10-main-flow.log`.
- `test/a2-email-delivery.test.mjs` berisi tes integrasi Mailpit (butuh Mailpit
  berjalan) + tes failure/config/noop/fail-closed non-Mailpit.
- **MVP H8 (WF-27, `evidence/25-a10-final-handoff.log`):**
  - Bug sweep H2: public detail `GET /studios/:id` + `GET /equipment/:id` 404 untuk
    non-ACTIVE (anonymous); `?status=all` (session+permission) tetap; session +
    permission `?status=all` diekstrak ke helper bersama
    `apps/api/src/catalog/status-all-access.ts` (`requireSessionPermission`);
    H3 test A6 = **19**; header granularity + register WF-22 seconds/milliseconds;
    A7 booking test = **10**; BookingsService non-owner tanpa permission 403
    `getForViewer`/`cancel` test nyata; enum `FaseABookingStatus` urutan
    PENDING_PAYMENT/CONFIRMED/CANCELLED/EXPIRED/CHECKED_IN/COMPLETED; OpenAPI
    flagged examples + seed `cancelledAt` deterministik + no PENDING_PAYMENT +
    payment status `paid` + `MIGRATIONS_PRE_A4` (a1/a3a) + seed payment `paid`.
  - **B1** reset password `POST /auth/password/forgot` (public; always 202
    `{message:'If the account exists, instructions will be sent to the provided email address.'}`;
    `AccountService.requestPasswordReset`) + `POST /auth/password/reset`
    (`{token,password}`; `AccountService.resetPassword`; invalid -> 400 `INVALID_TOKEN`;
    revoke ALL sessions `SessionService.revokeAllForUser`; 200 `{reset:true}`;
    non-empty password <=1024; email shape; OriginGuard); tests
    `test/b1-password-reset-http.test.mjs` + `test/b1-password-reset-db.test.mjs`.
  - **B2** resend verification `POST /auth/verify-email/resend` public; always 202
    same message; `AccountService.resendVerification` issue+deliver VERIFY_EMAIL
    hanya `PENDING_VERIFICATION`; no existence/status; test `test/b2-resend-verification.test.mjs`.
  - **B3** schedule blocks modul `apps/api/src/blocks/` (`StudioBlock`/`EquipmentBlock`;
    migration `20261206050000_a10_resource_blocks`); availability `STUDIO_BLOCKED`
    (block overlap `[start,end+2h)`) + equipment block `[start,end)` reduce stock
    -> `EQUIPMENT_UNAVAILABLE`; Manager endpoints `POST /studio-blocks`
    (`studio:block:create`) + `GET/DELETE /studio-blocks` (`studio:block:resolve`, F4)
    + `POST/GET/DELETE /equipment-blocks` (`equipment:block:manage`, no
    equipment resolve code exists); OriginGuard + session + permission; validation 400;
    test `test/b3-schedule-blocks.test.mjs`.
  - **B4** assisted booking `POST /assisted/orders` (OriginGuard + SessionAuthGuard +
    `customer:lookup` + `booking:create:assisted`); `{customer:{email,fullName?,phone?},studioId,startsAt,durationHours,equipment?}`;
    `AccountService.findOrCreateAssistedCustomer` (fullName required when creating;
    optional for existing); order via same `OrdersService.createOrder`; idempotency
    key derived from `Idempotency-Key` header (invalid -> 400) else server uuid;
    response POST /orders + `customerId`; test `test/b4-assisted-booking.test.mjs`.
    `AccountService.findOrCreateAssistedCustomer` fullName now optional (only required when creating).
  - **OpenAPI `0.3.0`**: `version 0.3.0`; all final endpoints (B1/B2/B3/B4 + blocks +
    assisted); examples for every path; short `description` listing endpoints grouped
    by role for Frontend; `STUDIO_BLOCKED`; test `test/a6-openapi.test.mjs`.
  - New test `test/a9-bookings-service.test.mjs`. Tes Mailpit yang
  tidak bisa dijalankan harus dilaporkan NOT RUN/BLOCKED (bukan PASS/skip-pass).

## Yang dilarang

- Menambahkan modul availability/pricing hanya lingkup MVP H3 (WF-18/WF-22;
  lihat Yang boleh); di luar lingkup MVP tetap dilarang. **OpenAPI v0**
  (`openapi/`, WF-22) tanpa dependency; tidak ada migrasi/PriceSnapshot baru H3.
- Menambahkan modul booking, payment, endpoint
  produksi, hash-chain, audit lanjutan, atau mutasi account lifecycle tanpa
  konfirmasi Owner (disertai bukti test). Modul MVP `payments/` (A8 H5) hanya
  berdasarkan konfirmasi Owner WF-24 + lingkup MVP; gateway SIMULASI bukan
  gateway asli; tanpa ledger; tanpa perubahan DB-09/DB-10. Auth service A2a, RBAC service-only A3,
  dan audit minimum A3a hanya sesuai otorisasi terbatas yang tercatat; semuanya
  tetap tanpa HTTP. Modul MVP `bookings/` (A9 H6) hanya berdasarkan konfirmasi
  Owner WF-25 + lingkup MVP; tanpa ledger; tanpa perubahan DB-09/DB-10. Adapter SMTP A2-B2 juga tetap tanpa HTTP controller/route.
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
