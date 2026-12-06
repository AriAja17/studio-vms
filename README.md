# Studio VMS

Repository ini berisi **hanya technical setup dan technical spike DB-09/DB-10**.
Fase aktif dan status coding gate: lihat [`docs/core/STATE.md`](docs/core/STATE.md).
Tidak ada fitur booking/payment produksi.

## Aturan repository

Baca [`AGENTS.md`](AGENTS.md) sebelum bekerja di repository ini. Aturan
dokumentasi ada di [`docs/AGENTS.md`](docs/AGENTS.md), dan aturan kode API ada
di [`apps/api/AGENTS.md`](apps/api/AGENTS.md).

## Struktur

```
studio-vms/
├── AGENTS.md              # aturan repository
├── README.md              # entry point (file ini)
├── apps/api/              # scaffold NestJS + Prisma, spike only
├── docs/
│   ├── README.md          # indeks dokumentasi
│   ├── AGENTS.md          # aturan taksonomi docs/
│   ├── core/              # dokumen inti / hierarki kanonik
│   ├── design/            # desain teknis
│   ├── decisions/         # review & register keputusan
│   ├── sources/           # arsip / read-only / historis
│   └── spike/             # laporan & panduan DB-09/DB-10
├── evidence/              # log hasil perintah (committed)
├── scripts/               # helper PostgreSQL terisolasi
├── .github/workflows/     # GitHub Actions: spike-verify (bukan coding gate)
└── package*.json          # dependency dipin + lockfile committed
```

Root sengaja bersih: tidak ada file dokumentasi lepas di sini.

## Dokumen penting

- [Indeks dokumentasi](docs/README.md)
- [Alur kerja agent Backend](docs/core/WORKFLOW.md)
- [State / status kerja terkini](docs/core/STATE.md)
- [Hierarki sumber aktif (kanonik)](docs/core/README_VMS_Stage2_v0_2.md)
- [Database Design v0.2](docs/design/VMS_Database_Design_Document_v0_2.md)
- [Laporan spike DB-09/DB-10](docs/spike/VMS_Stage2_DB09_DB10_Spike_Report_20261204.md)
- [Panduan setup & repro spike](docs/spike/SPIKE_README.md)

## Toolchain yang dipin

Sumber tunggal untuk toolchain dan perintah verifikasi (selaras dengan
`package.json` dan `.nvmrc`); `AGENTS.md` dan `SPIKE_README.md` menunjuk ke
bagian ini.

Node 26.5.0 · npm 12.0.1 · TypeScript 5.9.3 · NestJS 12.6.3 · Prisma 6.19.3 ·
PostgreSQL embedded 19.0.0-beta.20 (port development 55432).

## Verifikasi

```powershell
npm ci
$env:DATABASE_URL='postgresql://vms_spike:spike-only@127.0.0.1:55432/vms_spike'
npm run prisma:validate
npm run prisma:generate
npm run typecheck
npm run build
npm run test:spike        # start + migrate + 13 test + stop PostgreSQL terisolasi
```

Branch: `spike/db09-db10-integrity` — remote saat ini:
`https://github.com/AriAja17/studio-vms.git`.
Riwayat dan hasil CI terakhir: lihat [`docs/core/STATE.md`](docs/core/STATE.md).

## Menjalankan Demo

Prasyarat: **Node 26.5.0**, **npm 12.0.1**. Tanpa dependency baru.

```powershell
npm ci
npm run db:start
$env:DATABASE_URL='postgresql://vms_spike:spike-only@127.0.0.1:55432/vms_spike'
npm run db:migrate
node apps/api/prisma/seed.mjs      # demo seed (idempotent)
npm run build
node apps/api/dist/main.js         # tidak ada script start; pakai node
```

(Seed berjalan setelah `npm run db:migrate`; memakai `apps/api/dist` bila ada,
fallback ke `apps/api/src` TypeScript.)

- API `http://localhost:3000`; OpenAPI `http://localhost:3000/docs` +
  `http://localhost:3000/docs/openapi.json`.
- `$env:APP_ORIGIN='http://localhost:3000,http://localhost:3001'` — comma-separated CSRF OriginGuard allowlist (default `http://localhost:3000`).
- `$env:CORS_ORIGINS='http://localhost:3000,http://localhost:3001'` — comma-separated CORS allowlist (default `http://localhost:3000,http://localhost:3001`).
- Akun demo (password `Demo1234!`): `superadmin@demo.vms.local`, `manager@demo.vms.local`,
  `staff@demo.vms.local`, `customer@demo.vms.local`. Seed juga membuat 4 booking demo
  untuk `customer@demo.vms.local`.
- Alur contoh: register `POST /auth/register` -> verify `POST /auth/verify-email` ->
  login `POST /auth/login` -> studios `GET /studios` -> availability `GET /studios/{id}/availability`
  -> quote `POST /quotes` -> order `POST /orders` (header `Idempotency-Key`) ->
  initiate `POST /orders/{id}/payments/initiate` -> simulasi webhook `POST /webhooks/payments`
  (HMAC-SHA256 `sha256=<hex>`, secret `PAYMENT_WEBHOOK_SECRET`; `signSimulatedPayload` untuk test)
  -> bookings `GET /me/bookings`. Respons error selalu `{ error: { code, message, traceId, details? } }`;
  header `x-request-id`.
- Test: `npm run test:spike`, dan per-file `node --test apps/api/test/a10-main-flow.test.mjs`,
  `node --test apps/api/test/a10-error-envelope.test.mjs`, `node --test apps/api/test/a9-bookings-db.test.mjs`,
  `node --test apps/api/test/a8-payments-booking.test.mjs`, `node --test apps/api/test/a5-seed.test.mjs`,
  `node --test apps/api/test/a6-openapi.test.mjs`.
