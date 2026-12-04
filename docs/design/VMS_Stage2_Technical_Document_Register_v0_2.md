> Header: VMS | STAGE 2 DOCUMENT REGISTER | CANDIDATE 0.2
> Footer: Dokumen desain kandidat - belum disetujui / belum menjadi baseline | 3 Desember 2026

**STUDIO VENUE<br>MANAGEMENT SYSTEM**

**STAGE 2 TECHNICAL DOCUMENT REGISTER**

Stage 2 - System Design & Technical Preparation

| **Informasi Dokumen** | **Nilai** |
| --- | --- |
| Versi | 0.2 Candidate |
| Tanggal | 3 Desember 2026 |
| Status | CANDIDATE FOR TECHNICAL REVIEW - BELUM DISETUJUI / BELUM BASELINED |
| Dokumen induk | SRS v1.4 Candidate; Project Overview v1.5; SAD v0.2 Candidate |
| Pemilik keputusan bisnis | Product Owner VMS |
| Pengguna | Backend Developer, Frontend Developer, QA/Test Lead, Product Owner |

| STATUS DAN INTERPRETASI<br>Dokumen ini merupakan rancangan teknis kandidat untuk membantu persiapan implementasi. SRS v1.4 masih Candidate dan belum menjadi baseline. Istilah "usulan teknis" berarti rancangan yang harus ditinjau Backend, Frontend, QA, dan/atau Product Owner sesuai dampaknya; hal ini bukan keputusan bisnis baru. |
| --- |

# Kontrol Dokumen

| **Versi** | **Tanggal** | **Perubahan** | **Status** |
| --- | --- | --- | --- |
| 0.1 Candidate | 3 Desember 2026 | Penyusunan awal berdasarkan SRS v1.4 Candidate, Overview v1.5, SAD v0.2, dan jawaban PO 3 Desember 2026. | Candidate for Technical Review |
| 0.2 Candidate | 3 Desember 2026 | v0.2: sumber SRS v1.4/Overview v1.5/SAD v0.2; register revisi teknis K1-K14 dan Stage 2 PO questions. | Candidate for Technical Review |
| 0.2 Candidate — amandemen 4 Des 2026 | 4 Desember 2026 | R-05/R-06: PASS / APPROVED — Team Review Complete berdasarkan konfirmasi persetujuan tim kepada Project Owner; status R lain, Open Items dan technical PROPOSED tidak diubah. | Candidate for Technical Review |

## Sumber dan hierarki

- VMS_SRS_Stage1_Candidate_v1.4 (Candidate; sumber normatif requirement saat penyusunan dokumen ini)

- VMS_Project_Overview_v1.5 (dokumen informatif)

- VMS_System_Architecture_Document_v0.2 (rancangan arsitektur konseptual)

- VMS_Pertanyaan_Mentor_Stage1 (jawaban) - jawaban review Product Owner 3 Desember 2026)

- Decision Log Stage 1 sampai 1.274 (1.267-1.274 Disetujui Project Owner (Ari) 4 Des 2026) sebagaimana dirujuk SRS v1.4

- SRS adalah sumber normatif untuk perilaku dan business rules. Dokumen desain ini tidak boleh mengubah business rules secara diam-diam.

- Overview adalah sumber informasi konteks proyek dan stack yang dipilih tim.

- Jika usulan teknis dalam dokumen ini berdampak pada business rules, keamanan, privasi, biaya, atau operasional, tandai untuk review dan minta keputusan pihak berwenang sebelum dianggap final.

- API, schema, permission slug, enum tambahan, vendor, runtime versions, dan deployment detail yang belum diputuskan diberi status PROPOSED atau TBD.

## Daftar Isi

Daftar isi ringkas berada pada heading dokumen. Gunakan Navigation Pane di Word untuk berpindah bagian.

# 1. Paket dokumen Stage 2

Register ini menunjukkan urutan dan fungsi dokumen yang sudah disiapkan untuk menyiapkan proyek sebelum coding. Semua dokumen desain v0.2 berstatus Candidate for Technical Review dan belum menjadi baseline.

| **Urutan** | **Dokumen** | **Fungsi** | **Status** |
| --- | --- | --- | --- |
| 1 | VMS_System_Architecture_Document_v0_2.docx | Komponen, boundary aplikasi/backend, arsitektur konseptual dan integrasi. | Candidate - tersedia |
| 2 | VMS_Database_Design_Document_v0_2.docx | Entitas, relasi, field kandidat, constraints dan transaction boundaries. | Candidate - paket ini |
| 3 | VMS_Business_Process_State_Model_v0_2.docx | Alur bisnis/state Order, Child Booking, payment/refund, operations dan RBAC. | Candidate - paket ini |
| 4 | VMS_API_Specification_v0_2.docx | Endpoint inventory, contract conventions, auth, permission, errors dan payload contoh. | Candidate - paket ini |
| 5 | VMS_RBAC_Permission_Matrix_v0_2.docx | Kandidat permission dan guard mapping per modul. | Candidate - paket ini |
| 6 | VMS_Integration_Deployment_Design_v0_2.docx | Payment/email/WhatsApp/storage/monitoring/backup, env dan CI/CD. | Candidate - paket ini |
| 7 | VMS_Technical_Implementation_Plan_v0_2.docx | Work packages, ownership, gates dan coding readiness checklist. | Candidate - paket ini |
| 8 | VMS_Pertanyaan_Mentor_Stage2.docx | Daftar keputusan 1.267-1.274 dan OI-33 sampai OI-37 untuk konfirmasi Product Owner. | Candidate - keputusan terkait Disetujui Project Owner (Ari) 4 Des 2026 |

# 2. Cara menggunakan paket

1. Baca SAD sebagai konteks arsitektur utama, lalu review DDD dan State Model bersama Backend/QA.

1. Backend dan Frontend menyepakati API Specification sebelum implementasi paralel.

1. Product Owner/Security/Operations mengonfirmasi permission boundaries melalui RBAC Matrix.

1. Tim memilih toolchain, environment, provider sandbox, and CI/CD setup using Integration & Deployment Design.

1. Gunakan Technical Implementation Plan untuk membuat backlog dan memberikan scope yang jelas kepada AI Agent.

# 3. Status coding

| **BELUM MASUK FASE CODING**<br>Paket dokumentasi Stage 2 sudah disiapkan, tetapi coding belum dinyatakan dimulai. Tim perlu melakukan review desain, menyelesaikan prasyarat coding readiness Fase A, dan menyepakati API/data contract. Open Items non-blocking dapat didefer dengan owner dan target fase yang jelas. |
| --- |

# 4. Catatan hasil review teknis dan revisi v0.2

K1-K14 diterapkan sebagai revisi kandidat. Perubahan yang memengaruhi business rules, fase atau scope diberi label USULAN - menunggu konfirmasi Product Owner dan dicatat sebagai 1.267-1.274. Perubahan desain teknis diberi label PROPOSED - menunggu review Backend/QA. Open Items OI-33 sampai OI-40 ditambahkan atau dipertajam berdasarkan technical review. Keputusan 1.254-1.266 dan dokumen jawaban Stage 1 tidak diubah.

CATATAN PERSETUJUAN 4 DES 2026: keputusan 1.267-1.274 telah Disetujui Project Owner (Ari) 4 Des 2026; OI-33, OI-39, dan OI-40 (termasuk PAY-01/PAY-06) dinyatakan ditutup pada tanggal yang sama. Persetujuan ini hanya mencakup keputusan bisnis yang tercantum dan tidak mengubah label PROPOSED untuk desain teknis yang masih menunggu review Backend/QA. Status keseluruhan paket tetap Candidate for Technical Review dan belum menjadi baseline; status R-01..R-10 tetap evidence-based dan tidak diubah.

AMANDEMEN 4 DES 2026 (R-05/R-06): konfirmasi persetujuan tim kepada Project Owner pada 2026-12-04 menjadi bukti review selesai, sehingga R-05/R-06 naik menjadi PASS / APPROVED — Team Review Complete (`docs/decisions/VMS_R05_R06_Team_Review_Pack_v0_1.md` §9). Formal signatures tidak diperlukan. Amandemen ini tidak menutup Open Item (termasuk OI-25 dan OI-12/OI-13), tidak mengubah technical defaults, dan bukan coding sign-off.

Readiness status dari review read-only, dengan amandemen 4 Des 2026 untuk R-05/R-06: R-01 NOT VERIFIED; R-02 PROPOSED - menunggu konfirmasi tim; R-03 NOT VERIFIED; R-04 BLOCKED; R-05 PASS / APPROVED — Team Review Complete; R-06 PASS / APPROVED — Team Review Complete; R-07 BLOCKED; R-08 PROPOSED - menunggu konfirmasi tim; R-09 NOT VERIFIED; R-10 PROPOSED - menunggu konfirmasi tim. Tidak ada coding sign-off dalam dokumen ini.

CATATAN BUKTI PERSETUJUAN PO - Lembar jawaban Stage 1 mencatat 18 pilihan pada kolom "Pilihan jawaban", sedangkan kolom "Jawaban Product Owner" kosong; baris 13 dan 14 menyatakan "Ikut rekomendasi" (15 menit dan maksimum satu Order telah dicatat pada SRS); baris 18 terpotong. Konfirmasi tertulis dengan nama dan tanggal disarankan. Dokumen jawaban asli tidak diubah.

Open Item OI-38 - DDD menandai perbedaan nama tabel sesi operasional dan sesi autentikasi; nama fisik auth_sessions diusulkan untuk sesi autentikasi dan menunggu review Backend. OI-39 - penanganan pembayaran DP parsial sebelum total DP Order terpenuhi telah Disetujui Project Owner (Ari) 4 Des 2026 (ditutup). OI-40 - urutan Store Credit application pada submit atau setelah submit telah Disetujui Project Owner (Ari) 4 Des 2026 (ditutup, PAY-06).
