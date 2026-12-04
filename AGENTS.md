# AGENTS.md — aturan repository studio-vms

## Scope

Repository ini **hanya** berisi technical setup dan technical spike DB-09/DB-10.
**Coding gate TETAP TERTUTUP.** Dilarang menambahkan fitur booking, availability,
pricing, payment, auth, atau produksi lainnya tanpa persetujuan tertulis baru.
Dilarang mengubah keputusan bisnis yang sudah disetujui Project Owner 4 Desember 2026.

## Struktur wajib

```
studio-vms/
├── .github/workflows/  # GitHub Actions spike-verify, bukan coding gate
├── apps/api/        # scaffold NestJS + Prisma, kode spike saja
├── docs/            # semua dokumentasi, lihat docs/AGENTS.md
├── evidence/        # log hasil perintah, satu file per topik
├── scripts/         # helper DB terisolasi
├── AGENTS.md        # file ini
├── README.md        # entry point repository
└── package*.json    # dependency dipin + lockfile
```

Root **tidak boleh** berisi file dokumentasi lepas. Semua `.md` dokumentasi
masuk ke subfolder yang tepat di `docs/`.

## Dokumentasi

Lihat [`docs/AGENTS.md`](docs/AGENTS.md) untuk taksonomi folder dan aturan
hierarki sumber. Indeks: [`docs/README.md`](docs/README.md).

## Toolchain dan verifikasi

Versi dipin: Node 26.5.0, npm 12.0.1, TypeScript 5.9.3, NestJS 12.6.3,
Prisma 6.19.3, embedded PostgreSQL 19.0.0-beta.20. Gunakan `npm ci`, bukan
`npm install` floating.

```powershell
npm ci
$env:DATABASE_URL='postgresql://vms_spike:spike-only@127.0.0.1:55432/vms_spike'
npm run prisma:validate
npm run prisma:generate
npm run typecheck
npm run build
npm run test:spike
```

## Git

- Branch working: `spike/db09-db10-integrity`.
- Remote: `https://github.com/AriAja17/studio-vms.git`. CI: GitHub Actions
  `.github/workflows/spike.yml` (workflow `spike-verify`). Konfigurasi CI lama
  (sebelum migrasi) sudah dihapus.
- Commit wajib di-sign SSH (`commit.gpgsign=true` sudah dikonfigurasi).
- Jangan klaim PASS tanpa log di `evidence/`. Jangan klaim clean-clone dari
  remote sebelum push berhasil.

