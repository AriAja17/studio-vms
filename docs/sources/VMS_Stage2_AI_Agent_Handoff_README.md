VMS STAGE 2 - AI AGENT HANDOFF PACK v0.1
Tanggal: 3 Desember 2026

TUJUAN
Paket ini berisi baseline requirement Candidate dan dokumen desain teknis untuk persiapan review Stage 2. Paket tidak berarti coding telah dimulai atau seluruh rancangan telah disetujui.

HIERARKI SUMBER
1. VMS_SRS_Stage1_Candidate_v1_3.docx adalah sumber normatif untuk business rules dan functional/non-functional requirements. Statusnya Candidate, belum disetujui, belum baselined.
2. VMS_Pertanyaan_Mentor_Stage1 (jawaban).docx adalah bukti jawaban Product Owner pada item yang tercantum di dalamnya. Jawaban harus ditafsirkan sesuai ruang lingkup pertanyaan masing-masing.
3. VMS_Project_Overview_v1_4.docx adalah dokumen informasi konteks proyek, tim, stack, dan ruang lingkup.
4. Dokumen desain teknis v0.1 adalah usulan teknis untuk review. Isinya tidak boleh mengubah business rules secara diam-diam.
5. VMS_Stage2_Technical_Document_Register_v0_1.docx menjelaskan fungsi dan urutan penggunaan dokumen teknis.

URUTAN DOKUMEN DESAIN
1. VMS_System_Architecture_Document_v0_1.docx
2. VMS_Database_Design_Document_v0_1.docx
3. VMS_Business_Process_State_Model_v0_1.docx
4. VMS_API_Specification_v0_1.docx
5. VMS_RBAC_Permission_Matrix_v0_1.docx
6. VMS_Integration_Deployment_Design_v0_1.docx
7. VMS_Technical_Implementation_Plan_v0_1.docx

ARAHAN UNTUK AI AGENT
- Jangan mulai mengubah source code hanya karena paket dokumen tersedia. Status proyek pada saat paket ini dibuat adalah PRE-CODING / TECHNICAL REVIEW.
- Baca SRS terlebih dahulu. Jika ada konflik, SRS dan keputusan Product Owner yang terkonfirmasi mengungguli usulan teknis.
- Semua field, endpoint, route, enum, schema, index, transaction/locking strategy, runtime, package manager, deployment topology, vendor, dan provider yang ditulis sebagai Candidate/Proposed/TBD harus direview, bukan dianggap final.
- Jangan mengubah business rules, menambah state final, atau mengubah scope tanpa change request dan persetujuan yang sesuai.
- Pertahankan traceability ke FR/BR/AC/OI dan laporkan konflik/assumption yang ditemukan.
- Jika implementasi membutuhkan keputusan bisnis yang belum ada, hentikan bagian yang terdampak, laporkan kebutuhan keputusan dan lanjutkan pekerjaan non-blocking yang aman.
- Backend/API menjadi tanggung jawab Ari; Frontend menjadi tanggung jawab Frontend Developer yang ditetapkan tim. Pembagian ini tidak mengubah kebutuhan cross-review dan koordinasi kontrak API.

CODING READINESS
Coding Fase A baru boleh dinyatakan dimulai setelah tim mengonfirmasi prasyarat yang relevan pada bagian 9 VMS_Technical_Implementation_Plan_v0_1.docx, termasuk:
- GitHub repository/project path dan akses tim.
- Node/runtime, package manager, workspace dan layout monorepo.
- PostgreSQL lokal serta workflow Prisma migration yang reproducible.
- Review entity model, primary/foreign keys, transaksi/concurrency dan timezone.
- Persetujuan API contract Fase A oleh Backend dan Frontend.
- Permission RBAC Fase A dan critical permission handling.
- Nominal/konfigurasi DP uji aman dan Gateway sandbox provider.
- Email test strategy untuk verifikasi akun dan assisted booking.
- GitHub issue/branch/PR/review/CI workflow.
- QA test environment serta strategi test data.

Open Items yang tidak memblokir Fase A boleh tetap terbuka bila memiliki owner, dampak, dan target fase yang jelas. Item yang memengaruhi implementasi aktual harus diselesaikan atau disediakan keputusan sementara yang disetujui sebelum coding pada fitur tersebut.

STATUS
Seluruh dokumen SRS, Overview, SAD, dan dokumen desain teknis dalam paket ini masih Candidate / belum disetujui / belum baselined sesuai statusnya. Paket ini adalah handoff untuk technical review, bukan coding authorization.

