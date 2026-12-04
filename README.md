# Studio VMS

Repository untuk VMS. Saat ini berisi **hanya technical setup dan DB-09/DB-10 spike**.
**Coding gate TETAP TERTUTUP** — tidak ada fitur booking/payment produksi.

## Struktur repository

```
studio-vms/
├── apps/api/          # scaffold minimal NestJS + Prisma (spike only)
├── docs/              # semua dokumentasi proyek + laporan spike
├── evidence/          # log hasil perintah (committed)
├── scripts/           # helper PostgreSQL terisolasi
├── .gitlab-ci.yml     # pipeline verifikasi spike (bukan coding gate)
├── package.json       # dependency dipin + allowScripts
└── package-lock.json  # lockfile committed
```

Root sengaja dirapikan: tidak ada file dokumentasi yang menumpuk di sini.

## Dokumen penting

- [Indeks paket dokumentasi Stage 2](docs/README_Documentation_Pack.md)
- [Hierarki sumber aktif (kanonik)](docs/README_VMS_Stage2_v0_2.md)
- [Laporan technical spike DB-09/DB-10 (4 Des 2026)](docs/VMS_Stage2_DB09_DB10_Spike_Report_20261204.md)
- [Panduan setup & spike](docs/SPIKE_README.md)
- [Database Design Document v0.2](docs/VMS_Database_Design_Document_v0_2.md)

## Toolchain yang dipin

Node 26.5.0 · npm 12.0.1 · TypeScript 5.9.3 · NestJS 12.6.3 · Prisma 6.19.3 ·
PostgreSQL embedded 19.0.0-beta.20 (port development 55432).

## Perintah verifikasi

```powershell
npm ci
$env:DATABASE_URL='postgresql://vms_spike:spike-only@127.0.0.1:55432/vms_spike'
npm run prisma:validate
npm run prisma:generate
npm run typecheck
npm run build
npm run test:spike        # start + migrate + 8 test + stop PostgreSQL terisolasi
```

Branch: `spike/db09-db10-integrity`.
Remote: `https://gitlab.com/PKLvmsproject/studio-vms.git` (push masih memerlukan
izin Maintainer/Owner karena protected default branch).
