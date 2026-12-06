# SCOPE MVP — satu alur utama

Diperbarui 6 Desember 2026 · Keputusan Owner (Ari) · Register: WF-18
Acuan: [`STATE.md`](STATE.md) · [`WORKFLOW.md`](WORKFLOW.md) · [`README_VMS_Stage2_v0_2.md`](README_VMS_Stage2_v0_2.md)

## Prinsip

- Waktu: 8 hari kerja, ~6 jam produktif/hari (~48 jam). Satu alur utama, bukan
  seluruh Fase A.
- Bentuk MVP: **1 Order = 1 Studio**, DP tetap, pembayaran disimulasikan.
- Frontend berjalan paralel memakai data tiruan; kontraknya adalah OpenAPI v0
  yang terbit di akhir hari 3.
- Definisi "selesai" MVP: satu tes alur utama end-to-end hijau.

## MVP (wajib)

1. Register (sudah ada) dan verify-email.
2. Login / logout / me dengan session sederhana; RBAC guard.
3. CRUD dasar Studio dan Equipment; seed data.
4. Cek ketersediaan 1 studio: jam operasional, buffer 2 jam, bentrok jadwal,
   stok equipment.
5. Booking 1 Order = 1 studio dengan Price Snapshot dan DP tetap.
6. Pembayaran DP lewat adapter gateway **SIMULASI**; webhook bertanda tangan
   buatan sendiri.
7. Kedaluwarsa booking 30 menit.
8. Customer melihat dan membatalkan booking (tanpa ledger; cukup status dan
   catatan).
9. Staff/Manager melihat daftar booking dan mengubah status.
10. OpenAPI, seed data, satu tes alur utama.

## Future Plan (di luar MVP)

Multi-studio dalam satu Order · Store Credit ledger · reschedule · refund
otomatis · gateway asli dan rekonsiliasi · undangan staff ·
deactivation · setup password (invitation) · MFA · hash-chain
audit · notifikasi lanjutan · laporan · operasional (overtime, damage,
dispute) · hardening produksi.

Selesai (bonus MVP H8, 6 Des 2026): reset password · resend verifikasi ·
blokir jadwal studio/equipment · assisted booking (dipindah keluar Future Plan).

## Bonus (berurutan bila ada sisa waktu)

Semua bonus **selesai** (MVP H8, 6 Des 2026, WF-27); dipindah keluar daftar di atas:
1. Reset password. ✅ DONE 6 Des 2026
2. Resend verifikasi. ✅ DONE 6 Des 2026
3. Blokir jadwal studio/equipment. ✅ DONE 6 Des 2026
4. Assisted booking. ✅ DONE 6 Des 2026

## Garis potong

| Titik | Syarat pemicu | Pemangkasan | Alasan |
|---|---|---|---|
| Akhir hari 3 | Ketersediaan + harga belum selesai | Hapus stok equipment | Ketersediaan waktu + harga lebih inti untuk alur booking; stok equipment bisa dicek manual/menyusul |
| Akhir hari 5 | Simulasi pembayaran belum selesai | Pangkas "ubah status Staff" ke yang paling dasar | Pembayaran DP adalah inti transaksi; manajemen status cukup minimal untuk demo |

## Alasan pemangkasan

- 48 jam tidak cukup untuk seluruh Fase A: ledger, refund, reschedule,
  multi-studio, gateway asli, MFA, dan operasional ditunda agar satu alur
  utama benar-benar jalan.
- Pembayaran boleh disimulasikan saat penilaian, jadi gateway asli dan
  rekonsiliasi tidak masuk MVP.
- Tanpa ledger, pembatalan cukup mengubah status + catatan; tidak ada mutasi
  saldo yang harus seimbang.
- Invarian yang tetap diuji walau dipangkas: uang (snapshot harga + DP) dan
  bentrok jadwal (buffer 2 jam).
