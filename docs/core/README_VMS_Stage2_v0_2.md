VMS - STAGE 2 TECHNICAL DOCUMENTATION PACK v0.2
Tanggal: 3 Desember 2026 (Diperbarui 4 Desember 2026)
Status: CANDIDATE FOR TECHNICAL REVIEW - BELUM DISETUJUI / BELUM BASELINED

Glosarium peran (teks baru): **Owner** = Ari, pemilik repo dan satu-satunya pengambil keputusan (sama dengan "Project Owner (Ari)" di dokumen); **Mentor** = peninjau hasil akhir, bukan pemberi izin; "Product Owner" pada dokumen lama = pemberi jawaban review 3 Desember 2026 dan keputusan 1.254-1.266; **Backend** = Owner; **Frontend** = teman satu tim, di luar workflow Backend; **QA/Test Lead** sisi backend = Owner kecuali Owner menulis nama lain. Kemunculan istilah lama tidak ditulis ulang.

KEPUTUSAN BAGIAN A: Disetujui Project Owner (Ari) 4 Des 2026 (1.261, 1.267-1.274 dan OI terkait, termasuk OI-33/39/40 yang ditutup). Status paket tetap CANDIDATE / belum menjadi baseline; R-01..R-10 tetap evidence-based dan coding gate tetap tertutup.

AMANDEMEN 4 DES 2026 (R-05/R-06): persetujuan tim dikonfirmasi kepada Project Owner pada 2026-12-04; R-05 dan R-06 menjadi PASS / APPROVED — Team Review Complete. Formal signatures tidak diperlukan. Rujukan: `docs/decisions/VMS_R05_R06_Team_Review_Pack_v0_1.md` §9. Amandemen ini tidak menutup Open Item, tidak mengubah technical defaults, dan tidak membuka coding gate.

CATATAN STATUS HIERARKI (BACA DAHULU)
- VMS_Stage2_AI_Agent_Handoff_README.txt (dan salinan Markdown-nya) adalah dokumen HISTORICAL / SUPERSEDED dan tidak boleh digunakan sebagai hierarki sumber aktif. Gunakan SRS v1.4, Overview v1.5, dan README kanonik ini sebagai referensi aktif.
- README_Source_Content.md adalah salinan arsip (awalnya byte-identical) dari README_VMS_Stage2_v0_2.md; README_VMS_Stage2_v0_2.md adalah versi kanonik untuk referensi aktif.
- Salinan Markdown dokumen Stage 2 berada di folder `docs/`; indeksnya ada di [`docs/README.md`](../README.md).

TUJUAN
Paket ini merupakan dokumentasi kebutuhan dan rancangan teknis untuk review Backend, Frontend, QA, dan Product Owner sebelum coding. Paket ini bukan persetujuan coding dan bukan baseline final.

ISI PAKET
1. VMS_SRS_Stage1_Candidate_v1_4.docx
2. VMS_Project_Overview_v1_5.docx
3. VMS_System_Architecture_Document_v0_2.docx
4. VMS_Database_Design_Document_v0_2.docx
5. VMS_Business_Process_State_Model_v0_2.docx
6. VMS_API_Specification_v0_2.docx
7. VMS_RBAC_Permission_Matrix_v0_2.docx
8. VMS_Integration_Deployment_Design_v0_2.docx
9. VMS_Technical_Implementation_Plan_v0_2.docx
10. VMS_Stage2_Technical_Document_Register_v0_2.docx
11. VMS_Pertanyaan_Mentor_Stage2.docx
12. VMS_Pertanyaan_Mentor_Stage1 (jawaban).docx
13. VMS_Stage2_AI_Agent_Handoff_README.txt

HIERARKI SUMBER
- SRS v1.4 Candidate adalah sumber normatif untuk kebutuhan fungsional, Business Rules, NFR, acceptance criteria, traceability, dan Open Items.
- Project Overview v1.5 adalah ringkasan informasi proyek dan tidak menggantikan SRS.
- SAD, DDD, State Model, API Specification, RBAC Matrix, Integration & Deployment Design, dan Technical Implementation Plan adalah rancangan teknis kandidat. Rancangan teknis yang memengaruhi business rules, fase, atau scope harus mengikuti status USULAN dan persetujuan pihak berwenang.
- Document Register menunjukkan penggunaan dan urutan review dokumen.
- Lembar jawaban Product Owner Stage 1 disertakan di folder `docs/sources/` sebagai bukti sumber dan tidak diubah.
- VMS_Pertanyaan_Mentor_Stage2 mengumpulkan keputusan baru 1.267-1.274 dan OI-33 sampai OI-40; kolom jawaban Product Owner sengaja kosong.

LABEL STATUS
- DIKONFIRMASI PO: keputusan yang tercatat pada Decision Log/SRS sebagai hasil review Stage 1.
- USULAN - menunggu konfirmasi Product Owner: perubahan business rule, fase, atau scope yang belum disetujui.
- PROPOSED - menunggu review Backend/QA: rancangan teknis yang belum menjadi keputusan implementasi.
- Open Item: keputusan atau detail yang masih menunggu owner.

PERUBAHAN UTAMA v0.2
- K1 / 1.267: DP direct allocation per Child Booking; full Order DP harus terpenuhi sebelum konfirmasi; proportional allocation hanya untuk ABOVE_DP.
- K2 / 1.268 / OI-33: gateway fee_share attribution dan net principal allocation.
- K3 / 1.269: pemisahan status internal CREATED dari provider-accepted PENDING; provider_initiated_at menjadi bukti timely.
- K4 / 1.270: timely initiation, grace, dan late-success detection diperluas ke Fase A; automatic refund/retry tetap Fase B.
- K5 / 1.271 / OI-34: MFA dipisah sebagai NFR-SEC-01a Fase D; kontrol non-MFA tetap cross-cutting Fase A.
- K6: katalog permission atomik dan mapping nama kritis SRS.
- K7: audit log minimum append-only Fase A.
- K8: Job Scheduler kandidat dengan tabel scheduled_jobs dan row locking.
- K9: kontrak API dua langkah quote/initiate, assisted booking find-or-create, idempotency, auth/session proposal, rate limit, dan endpoint inventory.
- K10 / 1.273 (OI-36) + 1.274 (OI-27, closed; new closed set USULAN): model data tambahan, strategi anti-double-booking kandidat, token/session/job/idempotency entities, payment pool/allocation stages, jam operasional same-day, dan granularity set terbatas.
- K11: state minimum Fase A dan tes transisi SM-09 sampai SM-18.
- K12: fase NFR sesuai kriteria cross-cutting dan target produksi.
- K13: koreksi editorial dan catatan bukti persetujuan PO.
- K14: kandidat provider, email dev/staging, toolchain rekomendasi, QA, fase A alpha/beta/gamma, dan update coding readiness.

OPEN ITEMS BARU DAN TAMBAHAN
OI-33 Gateway Fee attribution dan fee_share per Child Booking.
OI-34 cakupan dan fase MFA.
OI-35 masa berlaku dan kebijakan token verifikasi/password setup assisted.
OI-36 kebijakan jam operasional yang tidak melewati tengah malam.
OI-37 batas rate limit endpoint publik.
OI-38 pembedaan nama tabel operational sessions dan authentication sessions.
OI-39 perlakuan interim partial DP pool sebelum total DP Order terpenuhi.
OI-40 urutan aplikasi Store Credit relatif terhadap submit Order dan Gateway initiation.

CATATAN REVIEW YANG MASIH TERBUKA
- OI-33, OI-39, dan OI-40 telah Disetujui Project Owner (Ari) 4 Des 2026 dan ditutup; OI-34 sampai OI-38 masih terbuka.
- OI-39 dan OI-40 telah disetujui Product Owner, Finance, dan Backend; tindak lanjut teknis mengikuti register klarifikasi.
- OI-12/OI-13 tetap diperlukan untuk finalisasi katalog permission dan batas operasional Manager/Staff.
- Pilihan provider Payment Gateway dan provider email produksi belum final. Midtrans/Xendit hanya kandidat evaluasi, bukan keputusan vendor.
- Keputusan toolchain (pnpm, versi Node LTS, Prisma, Docker Compose, CI) masih rekomendasi sampai tim memverifikasi environment.
- DDD memuat transaction_type CASH_AT_RECEPTION, sedangkan source_type payment allocation saat ini mengacu Gateway Transaction dan Store Credit Application. Cakupan cash-at-reception pada payment pool perlu diklarifikasi saat review Backend/Finance.
- Sumber jawaban PO Stage 1 menempatkan respons pada kolom Pilihan jawaban, sementara kolom Jawaban Product Owner kosong dan baris 18 terpotong. SRS dan Document Register mempertahankan catatan bukti tersebut; konfirmasi tertulis PO tetap disarankan.
- Persetujuan tim atas review pack R-05/R-06 (4 Des 2026) tidak menutup OI-25, OI-12/OI-13, AUDIT-01, DR-AUTH-01, OI-37, OI-09, OI-01, OI-03 atau SCOPE-01; technical defaults tetap PROPOSED.

KODING READINESS
Status awal dari review teknis dipertahankan dan tidak diubah menjadi PASS hanya karena dokumen diperbarui. Pengecualian: R-05/R-06 dinaikkan 4 Des 2026 berdasarkan bukti persetujuan tim (bukan usulan); status 3 Des 2026 adalah BLOCKED:
R-01 NOT VERIFIED; R-02 PROPOSED - menunggu konfirmasi tim; R-03 NOT VERIFIED;
R-04 BLOCKED; R-05 PASS / APPROVED — Team Review Complete; R-06 PASS / APPROVED — Team Review Complete; R-07 BLOCKED;
R-08 PROPOSED - menunggu konfirmasi tim; R-09 NOT VERIFIED;
R-10 PROPOSED - menunggu konfirmasi tim.

Aturan masuk coding: tim harus meninjau prasyarat yang relevan untuk Fase A, menerima kontrak API, rancangan data dan permission, menyediakan lingkungan test, serta memiliki backlog dan estimasi yang disetujui. Paket ini sendiri tidak menyatakan coding boleh dimulai.

INTEGRITAS SUMBER JAWABAN PO
File sumber VMS_Pertanyaan_Mentor_Stage1 (jawaban).docx disertakan tanpa perubahan. SHA-256:
2636040dfa77ca99b2e07af99dc7738e5ffb97c93203008756e4a320af5f04e3

PENGGUNAAN UNTUK AI AGENT
1. Mulai dari `AGENTS.md` lalu ikuti `docs/core/WORKFLOW.md`.
2. Gunakan SRS v1.4, Overview v1.5, SAD v0.2, DDD, State Model, API Spec, RBAC Matrix, Integration Design, dan Implementation Plan sebagai rancangan kandidat yang harus direview.
3. Jangan menebak atau mengubah business rules dari rancangan teknis. Eskalasi Open Item dan konflik melalui change control.
4. Dokumen ini tidak memberi instruksi untuk membuat source code, migration, atau menjalankan implementasi.
