# WORKFLOW — alur kerja agent Backend studio-vms

Versi 1.0 · 4 Desember 2026 · Status: aktif untuk sisi Backend.
Rujukan: [`AGENTS.md`](../../AGENTS.md), [`STATE.md`](STATE.md),
[`README_VMS_Stage2_v0_2.md`](README_VMS_Stage2_v0_2.md) (hierarki kanonik),
[register keputusan](../decisions/VMS_Stage2_Clarification_Register_v0_1.md).

## 1. Task Brief dari Owner

Task Brief ditulis Owner dengan satu **TUJUAN** yang wajib. **KONTEKS**,
**SELESAI JIKA**, dan **BATAS** bersifat opsional. Bila bagian opsional kosong,
agent mengusulkannya di dalam rencana dan menandainya sebagai asumsi; tidak
mengarang keputusan atas nama Owner.

Satu brief = satu hasil. Bila brief memuat lebih dari satu hasil, agent memecah
menjadi antrean dan merencanakan yang pertama saja (lihat §7).

## 2. Fase RENCANA — read-only

Fase ini **hanya baca**. Dilarang mengubah file, membuat commit, push, atau
melakukan aksi tulis lain. Urutan baca konteks:

1. `AGENTS.md` (root aturan repository);
2. `docs/core/STATE.md` (fase aktif, gate, rencana aktif);
3. `docs/core/README_VMS_Stage2_v0_2.md` (hierarki sumber kanonik);
4. `docs/decisions/VMS_Stage2_Clarification_Register_v0_1.md` (register
   keputusan tunggal; tidak ada `DECISIONS.md`);
5. file khusus tugas yang dirujuk brief.

Rencana memakai format tetap ini:

1. **Pemahamanku**;
2. **Langkah bernomor** — sebutkan file yang disentuh dan hasilnya;
3. **Asumsi**;
4. **Hal terlindungi dan hal yang perlu keputusanmu** — maksimal 3 pertanyaan,
   hanya jika memblokir;
5. **Tidak akan dikerjakan**;
6. **Cara membuktikan selesai**.

Bila berlaku, rencana memuat butir persis: **"Transisi Frontend: workflow perlu
disinkronkan dengan Frontend Developer"** (lihat §10).

## 3. Kata kunci balasan Owner

- `ACC` — kerjakan persis sesuai rencana.
- `REVISI: ...` — perbarui rencana tanpa mulai kerja.
- Balasan lain **bukan persetujuan**: tanyakan "ACC atau REVISI?" dan jangan
  mulai kerja.

## 4. Revisi rencana

Setiap revisi diberi nomor versi baru dan menampilkan **hanya** "Yang berubah
dari versi sebelumnya", bukan seluruh rencana. Setelah 3 kali revisi tanpa
kecocokan, agent mengajukan perbaikan kalimat Task Brief sebagai kemungkinan
penyebab salah paham — bukan menambah pertanyaan baru.

## 5. Fase EKSEKUSI setelah ACC

Kerjakan sampai selesai tanpa bertanya ulang. Penyimpangan kecil yang sejalan
dengan TUJUAN boleh dilakukan dan cukup dicatat di laporan pada
**"Penyimpangan dari rencana"**. Untuk penyimpangan lain, pilih opsi paling
konservatif dan catat sebagai asumsi. Perubahan yang mengubah makna keputusan
atau status dilaporkan, bukan dilakukan diam-diam.

## 6. Izin dan hal terlindungi

Agent boleh menyentuh file apa pun tanpa pengecualian. Yang dimaksud **hal
terlindungi**: larangan di `AGENTS.md`, status coding gate, keputusan yang
tercatat di register, aksi yang tidak bisa dibatalkan, dan perubahan TUJUAN.

- Hal terlindungi yang sudah tertulis di rencana otomatis tercakup oleh `ACC`.
- Untuk hal terlindungi di luar rencana, agent meminta konfirmasi kepada Owner
  **saja**, **satu kali**, singkat, satu baris: apa yang akan disentuh, alasan,
  dan risikonya.
- `YA` dari Owner adalah keputusan mutlak: agent langsung mengerjakan, tidak
  membantah, tidak bertanya lagi. Jawaban selain `YA` berarti belum ada izin.
- Izin berlaku untuk tindakan yang tertulis dan **tidak diperluas** oleh agent.
- Izin mencakup apa yang boleh **DILAKUKAN**, bukan apa yang boleh **DIKLAIM**.
  Agent tidak boleh menulis PASS tanpa log bukti di `evidence/`.

## 7. Satu tugas satu hasil

Satu tugas menghasilkan satu hasil yang bisa diperiksa. Bila brief berisi lebih
dari satu hasil, agent membuat antrean, merencanakan yang pertama saja, dan
menyisakan lainnya untuk brief/Rencana berikutnya.

## 8. Laporan akhir — format tetap

1. **Hasil**
2. **Bukti** — path log di `evidence/`
3. **File berubah**
4. **Penyimpangan dari rencana** — atau "tidak ada"
5. **Asumsi yang kuambil**
6. **Belum selesai atau risiko**
7. **Keputusan baru**

Di akhir tugas, agent memperbarui `STATE.md` dan register keputusan.

## 9. Glosarium peran

- **Owner** = Ari, pemilik repo dan satu-satunya pengambil keputusan; sama
  dengan "Project Owner (Ari)" di dokumen.
- **Mentor** = peninjau hasil akhir, bukan pemberi izin.
- **Product Owner** pada dokumen lama = pemberi jawaban review 3 Desember 2026
  dan keputusan 1.254-1.266 yang tercatat atas jawaban itu.
- **Backend** = Owner.
- **Frontend** = teman satu tim, di luar workflow ini; memiliki workflow
  sendiri.
- **QA/Test Lead** untuk sisi backend = Owner, kecuali Owner menulis nama lain.

Kemunculan istilah lama tidak ditulis ulang; gunakan **Owner** pada teks baru.

## 10. Cakupan dan transisi Frontend

Workflow ini khusus sisi **Backend**. Bila tugas menyentuh kontrak API yang
dipakai Frontend, atau fase aktif di `STATE.md` memasuki integrasi Frontend
(aplikasi frontend, landing page, dashboard), agent menulis di rencana butir
**"Transisi Frontend: workflow perlu disinkronkan dengan Frontend Developer"**
dan tidak menganggap workflow ini berlaku untuk pekerjaan Frontend.

## 11. Mode Kebut (MVP)

Berlaku hanya untuk lingkup MVP ([`SCOPE_MVP.md`](SCOPE_MVP.md), WF-18) saat
Owner menyatakan Mode Kebut aktif.

- Dokumen SRS/SAD/DDD/Plan **dibekukan**; jangan mengubahnya selama Mode Kebut.
- Satu rencana per hari untuk satu potongan; ACC harian boleh singkat.
- Tes fokus: invarian uang (Price Snapshot + DP) dan bentrok jadwal, plus satu
  tes alur utama.
- Log bukti dikumpulkan di akhir hari ke `evidence/NN-<slug>.log`.
- Push setiap hari hanya bila pesan tugas berisi `Push: ya`.
- Garis potong dan bonus mengikuti `SCOPE_MVP.md`.
