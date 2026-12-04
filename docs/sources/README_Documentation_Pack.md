# VMS Stage 2 - Technical Documentation Pack v0.2 (Markdown)

**Status:** Candidate for Technical Review - belum disetujui dan belum menjadi baseline.

**Keputusan Bagian A:** Disetujui Project Owner (Ari) 4 Des 2026 (1.261, 1.267-1.274, OI-01/04/05/12/13/32/33/39/40, PAY-01/PAY-06, RT-001/016/018/019; OI-33/39/40 ditutup). Status paket tetap Candidate / belum menjadi baseline dan coding gate tetap tertutup.

Paket ini berisi versi Markdown dari seluruh 11 dokumen hasil revisi Stage 2 v0.2, sumber read-only, laporan review, dan register keputusan. **Semua file dokumentasi berada di folder `docs/`** (root repository hanya berisi entry point, konfigurasi, `apps/`, `docs/`, `evidence/` dan `scripts/`). Konten diturunkan dari DOCX/TXT sumber. Markdown memudahkan AI Agent melakukan pencarian teks, membaca tabel, dan meninjau requirement.

> Catatan pemindahan 4 Desember 2026: dokumentasi dipindahkan dari root ke `docs/` lalu dikelompokkan per jenis ke subfolder (`core`, `design`, `decisions`, `sources`, `spike`). Isi dokumen tidak diubah; tautan relatif sudah diperbarui. Indeks aktif ada di `docs/README.md`.

> **CATATAN HIERARKI - BACA DAHULU:** `VMS_Stage2_AI_Agent_Handoff_README.md` adalah dokumen **HISTORICAL / SUPERSEDED** dan **tidak boleh dipakai sebagai hierarki sumber aktif**. Hierarki aktif berada pada `README_VMS_Stage2_v0_2.md` (kanonik) bersama SRS v1.4. `README_Source_Content.md` adalah salinan arsip; gunakan file kanonik untuk referensi aktif.

## Dokumen hasil revisi v0.2

1. [VMS_SRS_Stage1_Candidate_v1_4.md](../core/VMS_SRS_Stage1_Candidate_v1_4.md)
2. [VMS_Project_Overview_v1_5.md](../core/VMS_Project_Overview_v1_5.md)
3. [VMS_System_Architecture_Document_v0_2.md](../design/VMS_System_Architecture_Document_v0_2.md)
4. [VMS_Database_Design_Document_v0_2.md](../design/VMS_Database_Design_Document_v0_2.md)
5. [VMS_Business_Process_State_Model_v0_2.md](../design/VMS_Business_Process_State_Model_v0_2.md)
6. [VMS_API_Specification_v0_2.md](../design/VMS_API_Specification_v0_2.md)
7. [VMS_RBAC_Permission_Matrix_v0_2.md](../design/VMS_RBAC_Permission_Matrix_v0_2.md)
8. [VMS_Integration_Deployment_Design_v0_2.md](../design/VMS_Integration_Deployment_Design_v0_2.md)
9. [VMS_Technical_Implementation_Plan_v0_2.md](../design/VMS_Technical_Implementation_Plan_v0_2.md)
10. [VMS_Stage2_Technical_Document_Register_v0_2.md](../design/VMS_Stage2_Technical_Document_Register_v0_2.md)
11. [VMS_Pertanyaan_Mentor_Stage2.md](../core/VMS_Pertanyaan_Mentor_Stage2.md)

## Sumber read-only

- [Jawaban Product Owner Stage 1](VMS_Pertanyaan_Mentor_Stage1_jawaban.md)
- [README handoff AI Agent Stage 2](VMS_Stage2_AI_Agent_Handoff_README.md) - **HISTORICAL / SUPERSEDED; bukan hierarki aktif. Gunakan README_VMS_Stage2_v0_2.md (kanonik).**
- [README paket Stage 2](../core/README_VMS_Stage2_v0_2.md)
- [README arsip salinan sumber](README_Source_Content.md)
- [conversion_manifest.json](conversion_manifest.json)

## Dokumen review dan register keputusan

- [VMS_Stage2_PostRevision_Technical_Review_v0_2.md](../decisions/VMS_Stage2_PostRevision_Technical_Review_v0_2.md) — laporan technical review read-only.
- [VMS_Stage2_Clarification_Register_v0_1.md](../decisions/VMS_Stage2_Clarification_Register_v0_1.md) — **dokumen yang dikirim ke PO/Finance/Manager; Bagian A berisi rekomendasi yang perlu diisi kolom jawaban, nama, dan tanggal.**
- [VMS_Stage2_Recommendation_Register_v0_1.md](../decisions/VMS_Stage2_Recommendation_Register_v0_1.md) — sumber kanonik rekomendasi teknis dan rencana tindak lanjut.

## Catatan konversi

- Isi tekstual, heading, daftar, dan tabel diekstrak dari DOCX.
- Struktur visual Word (warna, page layout, header/footer bergaya, margin, dan pagination) tidak direpresentasikan secara identik dalam Markdown.
- Tabel dikonversi menjadi tabel Markdown; sel gabungan, jika ada, diratakan karena Markdown standar tidak mendukung colspan/rowspan.
- Tidak ditemukan gambar tertanam pada dokumen DOCX sumber yang dikonversi.
- DOCX tetap menjadi referensi format resmi; Markdown adalah representasi teks untuk workflow AI Agent.
- File jawaban PO asli di paket DOCX tidak diubah; versi Markdown di root hanya salinan teks untuk dibaca.
- Semua dokumen kini berada di subfolder `docs/` dari repository; tidak ada lagi file dokumentasi yang menumpuk di root proyek.

