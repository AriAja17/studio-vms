# AGENTS.md — aturan repository studio-vms

## Scope

Repository ini **hanya** berisi technical setup dan technical spike DB-09/DB-10.
Fase aktif dan status coding gate: lihat [`docs/core/STATE.md`](docs/core/STATE.md).
Dilarang menambahkan fitur booking, availability, pricing, payment, auth, atau
produksi lainnya tanpa konfirmasi Owner (Ari). Perubahan atas keputusan yang
tercatat di register keputusan memerlukan konfirmasi Owner (Ari).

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

## Alur kerja

Sebelum mengubah apa pun, baca [`docs/core/WORKFLOW.md`](docs/core/WORKFLOW.md)
dan jalani fase RENCANA. Urutan baca konteks: `AGENTS.md` ini,
[`docs/core/STATE.md`](docs/core/STATE.md),
[`docs/core/README_VMS_Stage2_v0_2.md`](docs/core/README_VMS_Stage2_v0_2.md)
(hierarki kanonik),
[`docs/decisions/VMS_Stage2_Clarification_Register_v0_1.md`](docs/decisions/VMS_Stage2_Clarification_Register_v0_1.md)
(register keputusan tunggal), lalu file khusus tugas. Kerja hanya dimulai
setelah Owner memberi `ACC`. Di akhir tugas, perbarui `docs/core/STATE.md` dan
register keputusan.

## Aturan untuk OpenCode orchestrator (khusus repo ini)

- Urutan baca: `AGENTS.md` ini, [`docs/core/STATE.md`](docs/core/STATE.md),
  [`docs/core/README_VMS_Stage2_v0_2.md`](docs/core/README_VMS_Stage2_v0_2.md),
  register keputusan
  ([`VMS_Stage2_Clarification_Register_v0_1.md`](docs/decisions/VMS_Stage2_Clarification_Register_v0_1.md)),
  lalu [`docs/core/WORKFLOW.md`](docs/core/WORKFLOW.md).
- Wajib menjalani fase RENCANA (format tetap WORKFLOW §2) lalu **berhenti**
  sampai Owner membalas `ACC`.
- `.agent/handoff/task.md` wajib memuat: pembaruan `docs/core/STATE.md`,
  pembaruan register bagian G bila ada keputusan baru, dan path log bukti
  `evidence/NN-<slug>.log`.
- Commit wajib bertanda tangan; push hanya jika pesan tugas berisi
  `Push: ya`.
- Laporan akhir memakai format tetap WORKFLOW §8.

## Toolchain dan verifikasi

Sumber tunggal: [`README.md`](README.md) bagian "Toolchain yang dipin" dan
"Verifikasi" (selaras dengan `package.json` dan `.nvmrc`). Gunakan `npm ci`,
bukan `npm install` floating.

## Git

- Branch working: `spike/db09-db10-integrity`.
- Remote: `https://github.com/AriAja17/studio-vms.git`. CI: GitHub Actions
  `.github/workflows/spike.yml` (workflow `spike-verify`). Konfigurasi CI lama
  (sebelum migrasi) sudah dihapus.
- Commit wajib di-sign SSH (`commit.gpgsign=true` sudah dikonfigurasi).
- Jangan klaim PASS tanpa log di `evidence/`. Jangan klaim clean-clone dari
  remote sebelum push berhasil.
- **Jangan membuat pull request kecuali diminta.** Pesan GitHub "Create a pull
  request" setelah push adalah saran, bukan perintah.
- Branch dibuat hanya saat diminta. Jika branch sudah tidak dipakai atau isinya
  sudah dipindahkan/dibersihkan, hapus branch lokal **dan** remote.

## Aturan operasional dari Project Owner (wajib, jangan diulang)

1. **File hasil ≠ file repo.** Laporan, ringkasan, review pack, dan artefak
   keluaran lain **tidak boleh di-commit atau di-push** ke repository. Simpan
   semua file hasil di:
   `C:\Users\Ari\Downloads\Agent Generate Files\studio-vms\`
   Kecuali pengguna menentukan path lain. Repository hanya berisi dokumen
   sumber/arsip yang memang menjadi bagian proyek, kode spike, dan bukti
   `evidence/` yang disengaja di-commit.
2. **Dokumen yang dibutuhkan harus ada di dalam folder project.** Jangan
   membiarkan dokumen penting hanya berada di luar folder project. File di luar
   root yang bukan hasil/ringkasan harus dipindahkan ke dalam `docs/` sesuai
   taksonomi bila memang dibutuhkan proyek.
3. **Root tetap bersih.** Tidak ada file `.md` dokumentasi lepas di root.
   Semua dokumentasi masuk ke `docs/core/`, `docs/design/`, `docs/decisions/`,
   `docs/sources/`, atau `docs/spike/`.
4. **Jangan ubah dokumen sumber yang sudah disetujui hanya untuk membuat
   statusnya tampak approved.** Status Candidate / belum baselined dan keputusan
   bisnis 4 Desember 2026 dipertahankan apa adanya.
5. **Jangan meminta approval ulang** untuk keputusan bisnis yang sudah disetujui
   Project Owner pada 4 Desember 2026.
6. **Gunakan browser yang ditentukan pengguna.** Bila pengguna meminta Brave,
   pakai koneksi browse ke browser Brave-nya, bukan browser in-app.
7. **Bila pengguna berkata "stop", berhenti segera** dan tutup tab yang dibuka.
8. **Coding gate tetap tertutup** untuk pekerjaan dokumentasi/spike. Dilarang
   menambahkan fitur produksi tanpa konfirmasi Owner (Ari).
9. Jangan mengklaim PASS tanpa bukti yang bisa diulang. Bukti yang di-commit
   masuk `evidence/`; bukti hasil/ringkasan lain disimpan di folder Downloads
   sesuai aturan nomor 1.
10. **Jangan push setiap saat.** Kumpulkan perubahan sampai satu fase atau
   beberapa tugas sejenis selesai, baru push sekaligus. Commit boleh dibuat
   di lokal kapan saja, tetapi push dilakukan bertahap, bukan setelah setiap
   perubahan kecil.

Semua larangan di dokumen ini hanya dapat dikesampingkan oleh konfirmasi
eksplisit Owner.

