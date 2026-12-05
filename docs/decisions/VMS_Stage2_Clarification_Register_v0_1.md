# VMS Stage 2 - Clarification & Decision Register v0.1

**Tanggal:** 4 Desember 2026  
**Status:** Working document - Candidate, belum disetujui / belum baselined  
**Basis:** VMS Stage 2 Post-Revision Technical Review v0.2 (3 Desember 2026)  
**Revisi isi 4 Desember 2026:** cakupan temuan laporan review dilengkapi; duplikat langkah tindak lanjut digabung; kolom pembuktian keputusan (nama + tanggal) ditambahkan pada kedua tabel; seluruh baris Bagian A telah disetujui Project Owner pada 4 Des 2026, seluruh baris Bagian B diisi dengan keputusan teknis, dan Bagian F ditambahkan. Pengisian lanjutan: persetujuan Bagian A dicatat dengan nama Ari (Project Owner) dan tanggal 4 Des 2026; bukan identitas PO/Finance/Manager rekaan.

## Tujuan

Dokumen ini memisahkan keputusan yang membutuhkan Product Owner/Finance/Manager dari keputusan desain yang menjadi tanggung jawab Backend, Frontend, QA, Security, atau tim. Dokumen ini bukan perubahan SRS dan tidak mengubah keputusan 1.254-1.266.

**Aturan pencatatan:** keputusan baru dianggap dikonfirmasi setelah pilihan tertulis, nama pemberi keputusan, dan tanggal dicatat. Rekomendasi teknis bukan persetujuan business rule. Baris dengan kolom kosong tetap OPEN dan tidak boleh dianggap disetujui.

**Catatan persetujuan Bagian A:** seluruh rekomendasi telah disetujui oleh Project Owner (Ari) pada 4 Des 2026. Bila tata kelola mensyaratkan tanda tangan terpisah dari PO/Finance/Manager, lampirkan bukti tersebut di Bagian E.

## A. Klarifikasi Product Owner, Finance, dan Manager

| Prioritas | ID | Masalah / keputusan yang dibutuhkan | Usulan atau konteks saat ini | Owner | Jawaban / keputusan | Nama pemberi keputusan | Tanggal |
|---|---|---|---|---|---|---|---|
| Critical | PAY-01 / OI-33 | Tetapkan satu rumus kanonik principal, Gateway Fee, fee_share, dan Store Credit saat cancellation >=24 jam. | Review menemukan kemungkinan fee dipotong dua kali: pool disebut netto fee, tetapi Store Credit juga dihitung principal allocation - fee_share. Pilih secara tertulis model gross atau net dan pastikan fee hanya diperhitungkan sekali. | PO + Finance | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — gunakan satu model gross-to-net — catat `gross_collected_amount`, `gateway_fee_amount`, dan `net_principal_amount = gross_collected_amount - gateway_fee_amount`. Alokasi Child Booking dan Store Credit menggunakan net principal; `fee_share` hanya atribut rekonsiliasi per Child Booking dan **tidak boleh dikurangkan lagi** dari nilai yang sudah net. Payment list serta response cancellation/refund wajib mengekspos ketiga field tersebut. OI-04/OI-05 tetap menentukan apakah fee ditanggung Customer atau bisnis dan bagaimana ditampilkan. Persetujuan Project Owner 4 Des 2026 tercatat; BR-CAN-02 / DDD / State Model / response API sudah diselaraskan. | Ari (Project Owner) | 4 Des 2026 |
| Critical | OI-39 | Bagaimana perlakuan DP parsial, atribusi sementara, dan timeout bila pool yang diterima kurang dari total DP? | 1.267 mengusulkan tidak ada konfirmasi parsial dan DP dialokasikan langsung ke kewajiban tiap Child Booking. Detail pembayaran parsial sebelum deadline, saat timeout, dan pembatalan tetap perlu diputuskan. | PO + Finance + Backend | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — catat pembayaran DP parsial di tingkat Order sampai total DP terpenuhi. Atribusi interim deterministik: urutkan Child Booking berdasarkan waktu mulai paling awal, lalu ID stabil sebagai tie-breaker; penuhi kewajiban DP child satu per satu. Tidak ada Child Booking dikonfirmasi sebelum total DP Order lunas. Jika deadline/grace habis dan DP belum penuh → Order tidak dikonfirmasi, slot dilepas, refund principal ke metode asal dikurangi fee yang memang tidak dapat dikembalikan (`fee_share` rekonsiliasi saja, tidak dipotong dua kali). Fase A berupa antrean tindakan manual; Fase B dapat mengotomatisasi sesuai provider. Pilihan refund vs Store Credit untuk Order yang tidak pernah confirmed telah disetujui Project Owner 4 Des 2026. | Ari (Project Owner) | 4 Des 2026 |
| High | OI-40 / API-15 | Kapan dan bagaimana Store Credit diterapkan dalam alur submit/quote/initiate? | Kontrak API mengusulkan Store Credit dapat diajukan saat submit dan, bila menutup seluruh DP, dibuat sebagai transaksi internal SUCCESS tanpa Gateway. Urutan pilihan metode, quote fee, dan sisa Gateway perlu dikonfirmasi; dua jalur yang masih ada di inventory harus dipilih salah satu. | PO + Finance + Backend | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — Store Credit **FASE B SAJA**. Pada Fase B, Customer memilih jumlah credit pada submit Order; sistem mengunci/menerapkan credit secara atomik sebelum menghitung sisa Gateway. Jika credit menutup DP penuh, buat transaksi internal `STORE_CREDIT` berstatus `SUCCESS` tanpa Gateway attempt; jika ada sisa, quote dan initiate hanya untuk sisa Gateway. Field `storeCreditApplied` hanya muncul pada response submit/quote Fase B, tidak di Fase A. OI-40 dinyatakan terselesaikan oleh persetujuan Project Owner 4 Des 2026. | Ari (Project Owner) | 4 Des 2026 |
| High | PAY-06 | Konfirmasi fase Store Credit. | SRS §10 menempatkan Store Credit di Fase B, tetapi response submit Fase A sudah mengekspos `storeCreditApplied` dan State Model memakai credit di alur utama tanpa penanda fase. Tentukan fase dan conditional field-nya. | PO + Backend + Frontend | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — tegaskan Store Credit = FASE B SAJA, selaras dengan OI-40. Field `storeCreditApplied` tidak dikirim pada response submit Fase A; field muncul hanya pada response submit/quote Fase B. Penerapan credit dilakukan atomik di submit sebelum sisa Gateway dihitung. Disetujui Project Owner 4 Des 2026. | Ari (Project Owner) | 4 Des 2026 |
| High | 1.267 | Konfirmasi alokasi DP dan ABOVE_DP. | DP tiap Child Booking dialokasikan langsung sebesar kewajiban DP child; total DP Order harus terpenuhi dalam satu checkout; tidak ada konfirmasi parsial; proporsional hanya untuk pembayaran di atas total DP; DP hangus = kewajiban DP child yang dibatalkan. | PO | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — setujui rekomendasi berikut, dengan klarifikasi bahwa tidak ada konfirmasi parsial hingga total DP terpenuhi secara agregat; DP per child dikonfirmasi melalui OI-06. | Ari (Project Owner) | 4 Des 2026 |
| High | 1.268 | Konfirmasi perlakuan Gateway Fee. | Fee dicatat per transaksi Gateway dan fee_share diatribusikan proporsional ke Child Booking. Rumus Store Credit harus diselaraskan dengan keputusan PAY-01 agar fee tidak dipotong dua kali. | PO + Finance | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — selaraskan dengan model gross-to-net PAY-01 — `net_principal_amount = gross_collected_amount - gateway_fee_amount`; `fee_share` hanya atribut rekonsiliasi per Child Booking dan tidak boleh dipotong dua kali; Store Credit = net principal yang eligible untuk dikreditkan, bukan net principal yang sudah dikurangi `fee_share` untuk kedua kalinya. | Ari (Project Owner) | 4 Des 2026 |
| High | 1.269 | Konfirmasi definisi payment initiated. | Transaksi internal CREATED dibuat saat Order submit. Attempt baru dianggap initiated setelah Gateway menerima permintaan untuk metode terpilih dan mengembalikan provider reference; simpan provider_initiated_at. | PO | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — setujui definisi payment initiated sebagaimana tertulis pada kolom ini. | Ari (Project Owner) | 4 Des 2026 |
| High | 1.270 | Konfirmasi perilaku minimum edge case pembayaran Fase A. | Timely initiation, grace 15 menit, dan deteksi late success masuk Fase A. Late success setelah slot dilepas tidak auto-confirm, tidak double-book, dan masuk kasus refund `MANUAL_ACTION_REQUIRED` untuk tindak lanjut manual; refund otomatis/retry tetap Fase B. | PO | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — setujui usulan berikut — deteksi late success di Fase A dengan kasus refund berstatus `MANUAL_ACTION_REQUIRED` untuk tindak lanjut manual; PaymentTransaction tetap `SUCCESS` saat provider sukses; refund otomatis/retry tetap di Fase B. 1.270 disetujui Project Owner 4 Des 2026. | Ari (Project Owner) | 4 Des 2026 |
| High | RT-001 | Koreksi narasi refund otomatis di Overview §7.2. | Overview L250–L251 menulis `principal refund diajukan otomatis` dan `refund memakai retry idempotent` tanpa penanda fase, bertentangan dengan FR-PAY-05 L594 dan Overview §13 sendiri. Konfirmasi bahwa Fase A hanya deteksi + kasus refund `MANUAL_ACTION_REQUIRED`. | PO + Backend + QA | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — setujui usulan berikut — koreksi narasi Fase A menjadi deteksi + antrean kasus refund `MANUAL_ACTION_REQUIRED`; hapus klaim refund otomatis dan retry idempotent pada Overview §7.2 L250–L251 tanpa mengubah FR-PAY-05. | Ari (Project Owner) | 4 Des 2026 |
| High | 1.271 / OI-34 | Konfirmasi cakupan MFA dan fase. | NFR-SEC-01a mengusulkan MFA untuk SUPER_ADMIN dan MANAGER serta step-up untuk perubahan permission kritis pada Fase D. Fase A-C mengandalkan password policy, brute-force protection, dan Audit Log. | PO + Security | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — terapkan MFA di Fase D untuk SUPER_ADMIN/MANAGER dan step-up untuk perubahan permission kritis; terima risiko sementara di Fase A-C dengan password policy, brute-force protection, dan Audit Log. | Ari (Project Owner) | 4 Des 2026 |
| High | 1.272 / OI-35 | Konfirmasi masa berlaku verification/password setup link. | Usulan 24 jam, sekali pakai, token disimpan sebagai hash. | PO / Security | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — setujui usulan berikut — link verification/password setup berlaku 24 jam, sekali pakai, token disimpan sebagai hash. | Ari (Project Owner) | 4 Des 2026 |
| Medium | 1.273 / OI-36 | Konfirmasi jam operasional studio lintas tengah malam. | Usulan versi pertama melarang jam operasional lintas tengah malam (opens_at < closes_at pada hari yang sama). | PO + Manager | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — setujui usulan berikut — v1 tidak mengizinkan jam operasional lintas tengah malam (`opens_at < closes_at` pada hari yang sama). | Ari (Project Owner) | 4 Des 2026 |
| Medium | 1.274 / OI-27 | Konfirmasi granularity yang diizinkan. | Usulan membatasi start_granularity_minutes ke {1, 15, 30, 60}. Ini mempersempit contoh sebelumnya menjadi himpunan tertutup. | PO + Manager | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — setujui usulan berikut — himpunan tertutup {1, 15, 30, 60} menit untuk `start_granularity_minutes` pada v1. | Ari (Project Owner) | 4 Des 2026 |
| High | OI-12 / SEC-05 | Konfirmasi katalog permission dan tindakan sensitif yang membutuhkan hak khusus. | SRS FR-RBAC-07 menjadi daftar kanonik enam critical permission. Matrix masih memiliki gap role:read, permission:read, payment:initiate, account:read, notification:* dan endpoint yang perlu dipetakan. | PO + Security | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — setujui kode permission atomik usulan (`role:read`, `permission:read`, `payment:initiate`, `account:read`, `notification:*`) dan pemetaan endpointnya setelah review Backend/Security; OI-12 dinyatakan terselesaikan oleh persetujuan Project Owner 4 Des 2026; review Backend/Security tetap diperlukan saat implementasi. | Ari (Project Owner) | 4 Des 2026 |
| High | OI-13 | Konfirmasi batas kewenangan Manager dan Staff. | Matrix mengusulkan Manager mengelola studio, equipment, blocks, DP config, assisted booking, dan laporan operasional; Staff menangani assisted booking dan operasi; Customer hanya mengakses data sendiri; Super Admin menangani RBAC dan sistem. | PO + Operations | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — setujui batas kewenangan default usulan sebagai dasar seed data (Manager, Staff, Customer, Super Admin), menunggu keputusan tertulis PO/Operations. | Ari (Project Owner) | 4 Des 2026 |
| Medium | OI-01 | Konfirmasi konfigurasi DP bisnis. | Rp50.000 per Child Booking hanya nilai test Fase A, bukan nilai bisnis. Nilai/default/min/max dan cakupan konfigurasi global atau per studio masih terbuka. | PO + Finance | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — pertahankan Rp50.000 hanya sebagai nilai test Fase A; PO + Finance wajib menetapkan DP bisnis aktual (nilai/default/min/max dan cakupan global/per studio) sebelum staging. | Ari (Project Owner) | 4 Des 2026 |
| Medium | OI-04 / OI-05 | Konfirmasi perlakuan legal/finance terkait pajak, biaya layanan, dan fee pass-through. | Perlu dipastikan komponen harga dan biaya yang dikenakan serta perlakuan Gateway Fee sesuai ketentuan provider dan kebijakan bisnis. | PO + Finance (+ Legal bila tersedia) | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — wajibkan validasi Legal/Finance atas fee pass-through, pajak, dan biaya layanan serta perlakuan Gateway Fee sesuai ketentuan provider sebelum pre-launch. | Ari (Project Owner) | 4 Des 2026 |
| Medium | OI-32 / 1.266 | Lengkapi konfirmasi tertulis komponen nilai Child Booking. | Jawaban sebelumnya terpotong. Usulan/keputusan yang tercatat: subtotal studio + equipment dari Price Snapshot; Gateway Fee tidak termasuk. Mohon tulis ulang jawaban lengkap. | PO + Finance | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — terbitkan ulang jawaban tertulis lengkap — nilai Child Booking = subtotal studio + equipment dari Price Snapshot; Gateway Fee, pajak, dan biaya layanan tidak termasuk; catat bahwa baris jawaban asli terpotong. | Ari (Project Owner) | 4 Des 2026 |
| Medium | RT-016 | Konfirmasi cakupan NFR yang ditunda ke Fase D. | Ringkasan SRS §10 menyebut hanya "target operasional produksi", tetapi tabel NFR menunda encryption at rest, breach/privacy, legal, backup, monitoring, dan scalability ke Fase D. | PO + Security + Backend | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — setujui enumerasi eksplisit subset NFR yang ditunda ke Fase D (encryption at rest, breach/privacy, legal, backup, monitoring, scalability) menggantikan ringkasan umum "target operasional produksi". | Ari (Project Owner) | 4 Des 2026 |
| Low | RT-018 | Konfirmasi pengecualian durasi reschedule. | Overview L298 memberi pengecualian durasi/paket/equipment internal yang tidak ada di SRS BR-RSCH-05 / FR-RSCH-01. Hapus atau buka keputusan baru. | PO + Backend | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — setujui penghapusan pengecualian durasi/paket/equipment internal yang hanya ada di Overview L298; SRS BR-RSCH-05 / FR-RSCH-01 tetap otoritatif. | Ari (Project Owner) | 4 Des 2026 |
| Medium | 1.261 | Konfirmasi prioritas Fase A-D setelah usulan 1.270. | Pembagian fase adalah usulan prioritas, bukan perubahan scope. 1.270 mengusulkan beberapa payment edge cases maju ke Fase A. | PO | DISETUJUI OLEH PROJECT OWNER (4 Des 2026) — setujui usulan berikut — pembagian prioritas Fase A-D adalah usulan penjadwalan, bukan perubahan scope. | Ari (Project Owner) | 4 Des 2026 |

## B. Keputusan teknis yang perlu dibuat pemilik teknis

| ID temuan / OI | Keputusan teknis | Rekomendasi / pekerjaan yang diminta | Owner | Hasil review | Nama reviewer / pemberi keputusan | Tanggal |
|---|---|---|---|---|---|---|
| DB-09 / OI-26 | Strategi anti-double-booking lintas resource_holds dan child_bookings. | Evaluasi satu sumber reservasi otoritatif atau strategi constraint/locking gabungan. Jalankan spike lintas tabel, lintas Customer, serta race antara hold dan confirmed booking. Jangan menutup OI-26 sebelum bukti test tersedia. | Backend + QA | Keputusan: satu tabel/view reservasi otoritatif yang mencakup holds + confirmed bookings dengan buffer 2 jam; gunakan `btree_gist` + workaround expression/active-range. OI-26 ditutup hanya setelah bukti spike lintas tabel dan lintas Customer tersedia. | AI Technical Review (delegasi user) | 4 Des 2026 |
| DB-10 | Konsistensi sumber payment allocation. | Tambahkan validasi XOR untuk sumber Gateway Transaction vs Store Credit Application; tentukan enforcement SQL bila Prisma schema tidak cukup. | Backend + QA | Keputusan: terapkan SQL CHECK XOR antara `gateway_transaction_id` dan `store_credit_application_id` yang konsisten dengan `source_type` (enforcement di database, bukan hanya di Prisma). | AI Technical Review (delegasi user) | 4 Des 2026 |
| DB-11 | Nama/kardinalitas tabel report Fase D. | `report_definitions / schedules` bukan nama tabel tunggal. Pisahkan menjadi `report_definitions`, `report_schedules`, `report_kpi_selections` atau nyatakan satu tabel secara eksplisit. | Backend + PO/QA | Keputusan: pecah menjadi tiga tabel — `report_definitions`, `report_schedules`, `report_kpi_selections`. | AI Technical Review (delegasi user) | 4 Des 2026 |
| RT-001...RT-007, RT-009 | Status leakage usulan 1.267-1.274 di dokumen normatif. | Pisahkan teks USULAN dari BR/FR/AC; tambah kolom Status; koreksi baris konfirmasi 1.259/AC-26, FR-STU-02, AD-05, API L124, dan Overview §14. Tidak mengubah makna 1.254-1.266. | PO + Team + Backend + QA | Keputusan: terapkan koreksi label di SRS/Overview/API/SAD — pisahkan teks USULAN dari BR/FR/AC dan tambah kolom Status tanpa mengubah makna 1.254-1.266. | AI Technical Review (delegasi user) | 4 Des 2026 |
| OI-38 | Penamaan tabel authentication session. | Putuskan nama kanonik yang tidak bentrok dengan sesi booking/operasional; `auth_sessions` sudah menjadi kandidat di DDD. | Backend | Keputusan: nama kanonik authentication table = `auth_sessions`; sesi booking/operasional tetap disebut `sessions`. | AI Technical Review (delegasi user) | 4 Des 2026 |
| OI-08 / SM-03 / NEW-C-04 | Pemetaan state minimum Order dan Child Booking Fase A. | Finalisasi enum terpisah, ownership state, reason code PAYMENT_TIMEOUT, dan decision table CANCELLED vs EXPIRED termasuk apakah grace berlaku saat pool partial, sebelum schema dibuat. | Backend + QA + PO | Keputusan: enum Fase A = `PENDING_PAYMENT` / `CONFIRMED` / `CANCELLED` / `EXPIRED`; buat decision table untuk timeout dan reason code `PAYMENT_TIMEOUT` sebelum schema dibuat. | AI Technical Review (delegasi user) | 4 Des 2026 |
| NEW-C-01 | Penyimpanan grace deadline. | Tambahkan `grace_expires_at` atau dokumentasikan derivasi dari `dp_deadline_at`; definisikan substate dan guard entry/exit untuk job `grace_expiry`. | Backend + QA | Keputusan: tambahkan kolom `grace_expires_at` dengan derivasi terdokumentasi dari `dp_deadline_at`; definisikan substate dan guard entry/exit job `grace_expiry`. | AI Technical Review (delegasi user) | 4 Des 2026 |
| NEW-C-02 | Definisi kasus refund `MANUAL_ACTION_REQUIRED`. | Status refund lama bukan enum SRS dan melanggar aturan SM §2. Definisikan sebagai `refund_cases.status = MANUAL_ACTION_REQUIRED` dengan actor, efek, dan owner; PaymentTransaction tetap `SUCCESS` saat provider sukses. Endpoint list/resolve memakai terminologi refund-case. Terkait 1.270 yang disetujui 4 Des 2026. | PO + Finance + Backend + QA | Keputusan: jangan jadikan status lama sebagai status PaymentTransaction; buat `refund_cases.status = MANUAL_ACTION_REQUIRED` yang dapat ditugaskan, diselesaikan, dan diaudit tanpa mengubah fakta bahwa Gateway pernah sukses (PaymentTransaction `SUCCESS`). Makna bisnis mengikuti 1.270 yang disetujui Project Owner 4 Des 2026. | AI Technical Review (delegasi user) | 4 Des 2026 |
| API-10 / API-13 | Satu alur assisted booking dan DTO tepercaya. | Pilih orkestrasi tunggal. `bookingChannel` diturunkan dari authenticated principal, tidak dipercaya dari payload; kunci DTO allowlist dan tambahkan negative tests (CUSTOMER + ASSISTED → 403, CUSTOMER + other customerId → 403). | Backend + Frontend + Security + QA | Keputusan: satu alur assisted find-or-create; `bookingChannel` diturunkan server dari principal terautentikasi; DTO allowlist + negative test (CUSTOMER + ASSISTED → 403, CUSTOMER + other customerId → 403). | AI Technical Review (delegasi user) | 4 Des 2026 |
| API-11 / OI-37 | Rate limit endpoint publik dan autentikasi. | Tentukan cakupan login, register, forgot password, assisted lookup, catalog, dan availability; angka per IP dipilih Backend/Security. | Backend + Security | Keputusan: perluas rate limit ke login/register/forgot password/assisted lookup serta catalog/availability; ambang per IP mengikuti OI-37 yang ditetapkan Backend/Security. | AI Technical Review (delegasi user) | 4 Des 2026 |
| API-12 / OI-12 | Matriks endpoint ke permission code. | Tambahkan permission code eksplisit per endpoint dan tes 401/403/ownership. Sinkronkan API Spec dengan RBAC Matrix v0.2. | Backend + Security + QA | Keputusan: tambahkan kolom permission code per endpoint dengan status PROPOSED sampai OI-12/OI-13 diputuskan tertulis; sertakan test 401/403/ownership dan sinkronkan API Spec dengan RBAC Matrix v0.2. | AI Technical Review (delegasi user) | 4 Des 2026 |
| API-14 | Idempotency applicability matrix. | Tentukan endpoint wajib, scope key, retensi, payload mismatch, request in-flight, dan aturan response basi (deadline/quote expiry). | Backend + QA | Keputusan: matriks applicability idempotency per endpoint + aturan freshness (scope key, retensi, payload mismatch, request in-flight, dan deadline/quote expiry). | AI Technical Review (delegasi user) | 4 Des 2026 |
| API-17 | Pagination dan error contract. | Finalisasi envelope pagination, kode HTTP, error code, dan dokumentasi filter. | Backend + Frontend + QA | Keputusan: satu envelope pagination `{data, meta:{page,pageSize,total}}` untuk list internal dan satu error envelope dengan kode HTTP 400/401/403/404/409/422/429, beserta dokumentasi filter. | AI Technical Review (delegasi user) | 4 Des 2026 |
| API-09 | Endpoint governance RBAC Fase D. | Tambah endpoint role request/approve/reject/revise/cancel/archive/restore/version/rollback sesuai 7 state di SM §11 dan FR-RBAC-08..24. | Backend + Frontend + PO | Keputusan: tambahkan endpoint governance RBAC Fase D — role request/approve/reject/revise/cancel/archive/restore/version/rollback sesuai 7 state di SM §11 dan FR-RBAC-08..24. | AI Technical Review (delegasi user) | 4 Des 2026 |
| API-16 | Endpoint operasional dan pelunasan resepsionis. | Tambah GET list untuk pending approval/check-in/overtime/dispute serta endpoint full-balance FR-PAY-07 (atau dokumentasikan reuse dengan discriminator). | Backend + Frontend + Operations | Keputusan: tambahkan GET list operasional (pending approval/check-in/overtime/dispute) dan endpoint pelunasan full-balance FR-PAY-07 di resepsionis. | AI Technical Review (delegasi user) | 4 Des 2026 |
| PAY-03 | Enum dan referensi refund. | Perbaiki rujukan `OI-03/OI-06` di SM §7 (OI-06 sudah ditutup); enum refund status dan retry schedule mengikuti FR-PAY-06 + OI-03. | Backend + PO/Finance | Keputusan: perbaiki rujukan menjadi `OI-03 + FR-PAY-06` (bukan OI-06, yang sudah ditutup); usulkan enum status refund mengikuti FR-PAY-06 + OI-03. | AI Technical Review (delegasi user) | 4 Des 2026 |
| PAY-04 | Status payment `EXPIRED`. | SRS §7.3 memuat EXPIRED, DDD/SM tidak. Tambahkan ke enum dan tentukan pemetaan provider (EXPIRED → FAILED/UNKNOWN atau nilai sendiri). | Backend + QA | Keputusan: tambahkan `EXPIRED` ke enum DDD/SM beserta pemetaan provider, tetap sinkron dengan SRS §7.3. | AI Technical Review (delegasi user) | 4 Des 2026 |
| PAY-05 | Aturan urutan webhook. | SM-10 mensyaratkan "sequence rule" tanpa definisi. Tentukan ranking state monotonic, kapan inquiry mengesampingkan webhook, dan data yang disimpan. | Backend + QA + Finance (OI-03) | Keputusan: ranking state monotonic; inquiry mengesampingkan webhook menurut aturan yang ditetapkan; data override disimpan untuk audit. | AI Technical Review (delegasi user) | 4 Des 2026 |
| PAY-07 | Pencatatan tender resepsionis dalam satu ledger. | QRIS/EDC/cash perlu satu pencatatan tender yang otoritatif; hindari pencatatan uang ganda di `compensation_payments`. | Backend + Finance | Keputusan: gunakan satu transaction/tender ledger — `payment_transactions` menyimpan `tender_method` (GATEWAY/CASH/QRIS/EDC); `compensation_payments` mereferensikan transaksi tersebut dan tidak membuat pencatatan uang ganda. Rekonsiliasi dilakukan sekali per tender. | AI Technical Review (delegasi user) | 4 Des 2026 |
| SEC-07 | Audit fail-closed untuk permission kritis. | Putuskan apakah perubahan permission kritis harus gagal bila Audit Log tidak berhasil ditulis; desain transaksi atomik/append-only dan test kegagalan audit. | Security + Backend + PO | Keputusan: fail-closed audit append untuk perubahan permission kritis — transaksi gagal bila Audit Log tidak berhasil ditulis; sertakan test kegagalan audit. | AI Technical Review (delegasi user) | 4 Des 2026 |
| SEC-08 | Konsistensi slug permission. | Satukan separator `_`/`-` dan dokumentasikan bundling yang disengaja (`role:manage`), tambah kode atomik bila perlu. | Backend + Security | Keputusan: slug hyphen-separated; enam nama kanonik SRS tetap tidak diubah; tambah kode atomik bila diperlukan. | AI Technical Review (delegasi user) | 4 Des 2026 |
| ARCH-01 | Operasional scheduler. | Tambahkan stale-lock recovery, lease/heartbeat, retry/backoff, max attempts, dead-letter/failed state, alert, dan correlation_id. | Backend + QA/Infra | Keputusan: lease/heartbeat, stale-lock reclaim, backoff + max attempts, dead-letter/failed state, alert, dan `correlation_id` pada scheduler. | AI Technical Review (delegasi user) | 4 Des 2026 |
| WEBHOOK | Keamanan webhook. | Definisikan raw-body signature verification, anti-replay key/timestamp window, payload size, persist-before-ack, dan retry contract. | Backend + Security + QA | Keputusan: verifikasi signature atas raw-body sebelum parse, replay window + nonce, persist-before-ack, dan kontrak ack/retry yang jelas. | AI Technical Review (delegasi user) | 4 Des 2026 |
| WEBHOOK-DEV | Tunnel webhook lokal. | Tetapkan tool yang disetujui, hanya path webhook yang diekspos, rotasi URL, dan larangan eksposur DB/admin endpoint. | Backend + Security/group owner | Keputusan: tunnel tool yang disetujui, allowlist path webhook saja, rotasi URL, dan tidak mengekspos DB/admin endpoint. | AI Technical Review (delegasi user) | 4 Des 2026 |
| INT-04 / NEW-H-05 | Baseline structured logging. | Tetapkan schema log (timestamp, level, correlationId, actor, action, target, redaction), tool, retensi, alert routing, dan test masking. | Backend + QA/Infra + Security | Keputusan: schema log (timestamp, level, correlationId, actor, action, target, redaction) dengan propagasi correlation dan test masking; retensi/alert routing menyusul (TBD). | AI Technical Review (delegasi user) | 4 Des 2026 |
| SM-19 | Race double-booking lintas Customer. | Tambah test dua submit konkuren untuk studio overlap termasuk buffer 2 jam dan equipment quantity; tepat satu yang menang, lainnya 409 tanpa partial hold. | Backend + QA | Keputusan: tambah test dua submit konkuren untuk studio overlap dengan buffer 2 jam dan equipment quantity — tepat satu menang, lainnya 409 tanpa partial hold. | AI Technical Review (delegasi user) | 4 Des 2026 |
| SM-20 | Guard tanpa transition test. | Tambah test: same-key idempotency concurrent, refund retry vs manual resolution, cancel vs PENDING_APPROVAL, LATE grace expiry, block activation dengan konflik, DP config change saat PENDING_PAYMENT, cancel vs in-flight SUCCESS webhook. | Backend + QA | Keputusan: tambah test same-key idempotency concurrent, refund retry vs manual resolution, cancel vs PENDING_APPROVAL, LATE grace expiry, block activation dengan konflik, DP config change saat PENDING_PAYMENT, dan cancel vs in-flight SUCCESS webhook. | AI Technical Review (delegasi user) | 4 Des 2026 |
| NEW-I-01...NEW-I-06 | Koreksi Technical Implementation Plan. | Sitasi 1.270→1.261 untuk alpha/beta/gamma; sisipkan A3a/A7a ke dependency map; buat estimasi usaha/capacity dua developer; beri QA owner dan WP; triage OI blocking vs deferred; tambah UI antrean kasus refund `MANUAL_ACTION_REQUIRED` atau defer eksplisit. | Backend + Frontend + QA + PO | Keputusan: terapkan koreksi rencana — sitasi 1.270→1.261, sisipkan A3a/A7a ke dependency map, estimasi usaha/capacity dua developer, QA owner + WP, triage OI blocking vs deferred, dan UI antrean kasus refund `MANUAL_ACTION_REQUIRED` (atau defer eksplisit). | AI Technical Review (delegasi user) | 4 Des 2026 |
| RT-011 | Lembar konfirmasi PO belum memuat OI-38/39/40. | Tambah baris 14-16 untuk OI-38/39/40 dengan kolom jawaban PO kosong; sinkronkan pernyataan README/Register `OI-33 sampai OI-37`. | PO + Team + Backend | Keputusan: tambah baris 14-16 untuk OI-38/39/40 dengan kolom jawaban PO kosong dan sinkronkan pernyataan `OI-33 sampai OI-37` (catatan: file Stage2 Questions sedang diperbarui worker lain; keputusan dicatat di sini). | AI Technical Review (delegasi user) | 4 Des 2026 |
| RT-012...RT-015, RT-017, RT-020...RT-022 | Kebersihan dokumen dan versi. | Tandai handoff sebagai historis/superseded; Register v0.1→v0.2; samakan status string SAD; koreksi README `1.274/OI-36`→OI-27; FEFO (bukan FIFO) di Overview; beri rujukan 1.269 di BR-RSCH-04; tambah entri manifest handoff; satukan dua README identik. | Team | Keputusan: terapkan kebersihan dokumen — tandai handoff historis/superseded, Register v0.1→v0.2, samakan status string SAD, koreksi README OI-36→OI-27, FEFO (bukan FIFO), rujukan 1.269 di BR-RSCH-04, entri manifest handoff, dan satukan dua README identik. | AI Technical Review (delegasi user) | 4 Des 2026 |
| RT-019 | Register angka FR/NFR/BR/AC/OI. | Tambah lampiran traceability berisi daftar dan jumlah ID (aktual 114 FR, 32 NFR, 48 BR, 26 AC, 40 OI) di SRS sebagai dokumen normatif. | Team + QA | Keputusan: tambah lampiran traceability di SRS dengan daftar dan jumlah ID — 114 FR, 32 NFR, 48 BR, 26 AC, 40 OI. | AI Technical Review (delegasi user) | 4 Des 2026 |
| R-01/R-02/R-03/R-09 | Bukti repository, toolchain, database setup, dan GitHub workflow. | Belum ada source/project scaffold yang direview. Catat URL/akses, versi runtime/package manager, clean-clone migration, protected main, MR, dan pipeline green setelah setup benar-benar tersedia. | Team + Backend + Frontend | Keputusan: gates bukti didefinisikan (URL/akses, versi runtime/package manager, clean-clone migration, protected main, MR, pipeline green); status R tidak diubah sampai bukti aktual tersedia. | AI Technical Review (delegasi user) | 4 Des 2026 |
| R-08/R-10 | Bukti email dan QA environment. | Buktikan mail catcher/SMTP sandbox, staging, synthetic seed, isolated integration DB, serta owner QA. | Backend + QA | Keputusan: gates bukti didefinisikan (mail catcher/SMTP sandbox, staging, synthetic seed, isolated integration DB, owner QA); status R tidak diubah sampai bukti aktual tersedia. | AI Technical Review (delegasi user) | 4 Des 2026 |

## C. Prioritas tindak lanjut

1. PO + Finance menyelesaikan PAY-01/OI-33, OI-39, OI-40/API-15, 1.267-1.268, PAY-06, OI-01, OI-04/OI-05, dan bukti lengkap OI-32.
2. PO/Security/Operations mengonfirmasi 1.269-1.274 serta OI-12/OI-13, RT-001, RT-016, dan RT-018 sesuai owner.
3. Backend + QA menjalankan spike DB-09/DB-10 dan menutup OI-26 hanya setelah hasil terdokumentasi.
4. Backend/Frontend/Security/QA menyelesaikan kontrak API, permission, scheduler, webhook, logging, test plan, koreksi rencana implementasi (NEW-I-01...06), dan kebersihan dokumen.
5. Setelah hasil keputusan tersedia, revisi SRS/Overview dan seluruh dokumen Stage 2 ke versi berikutnya, lalu lakukan second-pass review dan evaluasi ulang R-01 sampai R-10. Jangan mengubah file jawaban PO asli.
6. Catat setiap keputusan di Bagian E dengan nama pemberi keputusan, tanggal, dan referensi bukti. Temuan yang belum dijawab tetap berstatus OPEN dan tidak boleh dianggap disetujui.

## D. Status dan batasan

- Dokumen ini adalah register klarifikasi, bukan baseline requirement dan bukan pengganti laporan review v0.2; temuan yang tidak masuk ke keputusan tetap mengikuti laporan tersebut.
- Semua usulan 1.267-1.274 telah disetujui Project Owner (Ari) pada 4 Des 2026 dan tercatat di Bagian A/Bagian E.
- Keputusan 1.254-1.266 tidak diubah oleh dokumen ini.
- Belum ada persetujuan coding. Project repository/source code belum tersedia untuk audit berdasarkan laporan sebelumnya; status R tetap mengikuti bukti aktual.
- Temuan teknis tidak otomatis menjadi keputusan bisnis. Owner yang ditunjuk harus mencatat hasilnya.
- Pengisian register ini tidak memodifikasi file jawaban PO asli maupun dokumen Stage 2 lainnya.

## E. Catatan hasil konfirmasi dan bukti persetujuan

Lengkapi setelah sesi review agar keputusan dapat ditelusuri. Lampirkan notulen, email, atau catatan persetujuan tertulis yang relevan.

| Catatan | Isian |
|---|---|
| Tanggal dan waktu review | 4 Des 2026 � persetujuan seluruh Bagian A |
| Nama Product Owner / pemberi keputusan | Ari (Project Owner) |
| Peran / kapasitas | Project Owner / pemilik proyek |
| Referensi bukti (notulen, email, link, atau dokumen) | Persetujuan diberikan dalam sesi kerja proyek 4 Des 2026 |
| Keputusan yang disetujui | Seluruh 21 rekomendasi Bagian A (PAY-01/OI-33, OI-39, OI-40/API-15, PAY-06, 1.267-1.274, OI-12/13, OI-01, OI-04/05, OI-32, RT-001, RT-016, RT-018, 1.261) |
| Keputusan yang diubah / ditolak | Tidak ada |
| Open Items yang tetap terbuka | OI-03/04/05, OI-08/09/10/11, OI-14 s.d. 31, OI-35/36/37/38 (teknis), OI-26 (spike); R-01 s.d. R-10 tetap mengikuti bukti aktual |
| Owner dan target tindak lanjut | Backend + QA: spike DB-09/DB-10; Backend + Frontend + Security: kontrak API & permission; PO/Finance: lampiran formal bila disyaratkan |

## F. Keputusan teknis yang diambil

Ringkasan keputusan teknis Bagian B yang menjadi tanggung jawab tim teknis (dicatat 4 Des 2026):

- Satu tabel/view reservasi otoritatif untuk holds + confirmed bookings dengan buffer 2 jam (`btree_gist` + workaround active-range); OI-26 ditutup hanya setelah bukti spike lintas tabel dan lintas Customer.
- SQL CHECK XOR sumber alokasi pembayaran; tabel report dipecah menjadi `report_definitions` / `report_schedules` / `report_kpi_selections`; enum Order Fase A (`PENDING_PAYMENT`/`CONFIRMED`/`CANCELLED`/`EXPIRED`), `grace_expires_at`, dan status kasus refund `MANUAL_ACTION_REQUIRED` pada `refund_cases` distandardisasi; PaymentTransaction tetap `SUCCESS` saat provider sukses.
- Satu alur assisted find-or-create dengan DTO allowlist, permission code per endpoint (status PROPOSED), perluasan rate limit, idempotency matrix, pagination `{data, meta:{page,pageSize,total}}`, dan satu error envelope 400/401/403/404/409/422/429.
- Penamaan `auth_sessions`; satu transaction/tender ledger dengan `tender_method` (GATEWAY/CASH/QRIS/EDC) pada `payment_transactions` dan `compensation_payments` mereferensikannya tanpa catatan uang ganda; enum `EXPIRED` dan ranking webhook monotonic; audit fail-closed untuk permission kritis dan slug hyphen-separated.
- Scheduler memakai lease/heartbeat, stale-lock reclaim, backoff/max attempts, dead-letter, alert, dan `correlation_id`; webhook memakai verifikasi signature raw-body, anti-replay window/nonce, dan persist-before-ack.
- Logging terstruktur dengan propagasi correlation dan test masking; test race/guard ditambahkan; rencana implementasi dan kebersihan dokumen dikoreksi; lampiran traceability ditambahkan (114 FR, 32 NFR, 48 BR, 26 AC, 40 OI).
- Gates bukti R didefinisikan, tetapi status R tetap mengikuti bukti aktual sampai tersedia.

**Catatan penting:** seluruh entri Bagian A telah disetujui Project Owner (Ari) pada 4 Des 2026 dan tercatat di kolom nama/tanggal. Lampiran bukti/notulen PO/Finance/Manager, bila diperlukan, dicatat di Bagian E.

## G. Keputusan baru dan keputusan workflow

Bagian ini menjadi tempat pencatatan keputusan baru sesuai
`docs/core/WORKFLOW.md`. Baris lama di dokumen ini tidak diubah.

| ID | Keputusan | Status | Pemberi keputusan | Tanggal | Rencana asal |
|---|---|---|---|---|---|
| WF-01 | Alur kerja agent sisi Backend memakai Task Brief → Rencana → ACC/REVISI → Eksekusi → Laporan akhir; `docs/core/WORKFLOW.md` dan `docs/core/STATE.md` menjadi panduan kerja. | DECIDED | Owner (Ari) | 4 Des 2026 | Rencana v1 (ACC 4 Des 2026) |
| WF-02 | Fase aktif dan status coding gate bersumber tunggal dari `docs/core/STATE.md`; penunjuk menggantikan kalimat status kaku di README root, `docs/README.md`, `SPIKE_README.md`, dan Implementation Plan. | DECIDED | Owner (Ari) | 4 Des 2026 | Rencana v1 (ACC 4 Des 2026) |
| WF-03 | Register keputusan tunggal adalah dokumen ini (bagian G); tidak dibuat `DECISIONS.md`. | DECIDED | Owner (Ari) | 4 Des 2026 | Rencana v1 (ACC 4 Des 2026) |
| WF-04 | Butir 1-8 brief dikerjakan sebagai satu hasil karena satu TUJUAN; bila dipecah, antrean dibuat dan yang pertama direncanakan. | ASSUMPTION | Agent (belum dikonfirmasi Owner) | 4 Des 2026 | Rencana v1, Asumsi |
| WF-05 | Hasil CI terakhir disalin ke `STATE.md` dari README root; kondisi lokal ahead 1 / behind 2 dicatat sebagai fakta working tree, bukan klaim remote baru. | ASSUMPTION | Agent (belum dikonfirmasi Owner) | 4 Des 2026 | Rencana v1, Asumsi |
| WF-06 | Sign-off Backend dan QA/Test Lead sisi backend dilakukan Owner; sign-off Frontend tetap milik Frontend Developer dan tidak diisi atau dianggap sebagai Owner. | DECIDED | Owner (Ari) | 4 Des 2026 | Rencana v1 (ACC 4 Des 2026) |

Catatan: baris lama berpemberi "AI Technical Review (delegasi user)" dan "Ari
(Project Owner)" diperlakukan sebagai **DECIDED**. Status ASSUMPTION berarti
asumsi agent yang belum dikonfirmasi Owner.

Catatan D-01 (5 Des 2026): keputusan satu tabel/view reservasi otoritatif di
bagian B baris DB-09/OI-26 sudah **DECIDED** dengan pemberi "AI Technical Review
(delegasi user)" dan tidak memerlukan persetujuan ulang Owner. Tindakan yang
diambil hanya sinkronisasi DDD dengan keputusan tersebut; bukan keputusan baru.

| ID | Keputusan | Status | Pemberi keputusan | Tanggal | Rencana asal |
|---|---|---|---|---|---|
| WF-07 | Enforcement buffer 2 jam STUDIO memakai generated derived range `[starts_at, ends_at + 2 jam)` di migration spike; tidak ada jalur penulisan yang mengisi rentang buffer. Perubahan constraint ini terlindungi dan hanya dijalankan setelah ACC. | DECIDED | Owner (Ari) | 5 Des 2026 | Rencana v2 ACC (D-02) |
| WF-08 | Lingkup penutupan OI-26 kali ini dibatasi pada DB-09. Idempotensi dan partial unique PENDING_PAYMENT tetap **PROPOSED** sebagai sub-item OI-26 dengan Brief/ACC terpisah. | DECIDED | Owner (Ari) | 5 Des 2026 | Rencana v2 ACC (D-03) |
| WF-09 | Migration lama `20261204000000_db09_db10_spike` dipertahankan identik dengan HEAD; seluruh perubahan F1/F4 ditempatkan di migration lanjutan `20261205000000_oi26_db09_upgrade`. Dependent EXCLUDE/CHECK di-drop eksplisit sebelum kolom di-drop; data lama yang tidak memenuhi constraint menghentikan migration. Upgrade diuji dengan `prisma migrate deploy` asli; catatan `_prisma_migrations` tidak ditulis manual. | DECIDED | Owner (Ari) | 5 Des 2026 | RENCANA v3 ACC (F1) |
| WF-10 | Satu reservation row = satu booking untuk satu jenis equipment; `quantity Int?` nullable — STUDIO NULL, EQUIPMENT integer positif. Kapasitas = `SUM(quantity)` reservation aktif yang overlap, dengan lock semua pool row berurutan menurut `equipment_id` dan check + insert atomik. | DECIDED | Owner (Ari) | 5 Des 2026 | RENCANA v3 ACC (F4) |
| WF-11 | Otorisasi terbatas untuk A0 close-out + inkremen pertama A1 (DB foundation) di working tree lokal: migration/schema aditif untuk delapan entitas inti + tabel pendukung, satu test fondasi, dan bukti lokal. Tidak membuka Coding Gate Fase A; DDD v0.2 Candidate dipakai sebagai basis field minimum; `timestamptz` UTC instants bersifat sementara (OI-09 tetap terbuka). | DECIDED | Owner (Ari) | 5 Des 2026 | RENCANA v1 ACC (Fast-Track A0/A1) |
| WF-12 | Otorisasi terbatas untuk A2a Customer Account & Credentials **service-only** di working tree lokal: tambahan tipe/model `one_time_tokens`, service account/password/token, migration aditif `20261205020000_a2_account_foundation`, satu test fondasi, dan bukti lokal. Tanpa controller HTTP, session, invitation, OTP, email adapter, status akun baru, dependency/CI baru, atau keputusan bisnis baru. Tidak membuka Coding Gate Fase A; tidak mengubah status OI/R yang tercatat. | DECIDED | Owner (Ari) | 5 Des 2026 | Otorisasi terbatas A2a (ACC 5 Des 2026) |
| WF-13 | Otorisasi terbatas A3 RBAC **service-only** (ACC 5 Des 2026): seed empat built-in role dan 63 kode permission yang disetujui dengan flag critical-nya, **nol grant `role_permissions`**, effective permission additive tanpa cache persisten, policy restricted delegation dan last-admin dry-run, serta seluruh mutasi kritis fail-closed (`CRITICAL_AUDIT_REQUIRED`) sampai A3a. Tanpa controller/HTTP, guard, session, audit, migrasi, dependency, atau keputusan bisnis baru; enam nama kritis kanonik dipertahankan apa adanya. | DECIDED | Owner (Ari) | 5 Des 2026 | ACC eksekusi A3 RBAC Basic |
| WF-14 | Otorisasi terbatas A3a Audit Minimum (target penyelesaian Phase A-Alpha): tabel `audit_log_entries` dengan field wajib dan placeholder hash nullable, trigger penolak UPDATE/DELETE (SQLSTATE 42501 / `AUDIT_IMMUTABLE`), `AuditService` dengan `correlationId` eksplisit dan metadata teredaksi, serta mutasi RBAC kritis yang didukung model saat ini (assign role, revoke role, replace role permissions) dalam satu transaksi Prisma bersama audit append. AUDIT-01 memakai keputusan fail-closed 4 Des 2026 pada baris SEC-07; API §330 disinkronkan. Tanpa HTTP, session, hash-chain, grant/default admin, dependency baru, atau perubahan status R/OI. | DECIDED | Owner (Ari) | 5 Des 2026 | Phase A-Alpha completion target (A3a) |
| WF-15 | DR-AUTH-01 (strategi sesi autentikasi): Project Owner menyetujui **server-side opaque session cookie**; record sesi persisten di PostgreSQL tabel `auth_sessions` (nama kanonik OI-38); hanya **hash** kredensial sesi yang disimpan (bukan raw session ID); cookie memakai atribut aman (`HttpOnly`, `Secure`, kebijakan `SameSite` yang sesuai); **CSRF protection wajib**; revokasi sesi dikelola server-side; permission RBAC tetap berasal dari database (sesi bukan sumber kebenaran permission). Detail teknis tersisa (TTL absolut/idle, rotation, concurrent session limit, logout/global revocation semantics, nilai SameSite/cross-origin, mekanisme delivery+validasi CSRF, perilaku secure cookie dev vs prod, invalidasi sesi setelah reset password/deaktivasi/perubahan permission kritis) **PROPOSED / butuh review Backend+Frontend+Security**. Tidak mengimplementasi login/logout/session; tidak mengubah A2a/A3/A3a. | DECIDED (strategic) | Owner (Ari) | 5 Des 2026 | DR-AUTH-01 decision record |

Catatan pelaksanaan WF-11 (5 Des 2026): otorisasi ini tidak mengubah status
OI-26/R-04/R-05/R-06/Coding Gate; bukti di `evidence/10-a0-a1-foundation.log`.

Catatan pelaksanaan WF-12 (5 Des 2026): A2a telah **selesai lokal dan ditinjau Supervisor**.
Bukti `evidence/11-a2-account-foundation.log`: 4/4 test A2 PASS, A1 2/2 dan spike 13/13
tanpa regresi; token hanya disimpan sebagai hash SHA-256, sekali pakai, kedaluwarsa 24 jam.
A2 keseluruhan tetap **incomplete**; A3 RBAC service-only telah diimplementasikan
lokal (lihat WF-13) dan menunggu final acceptance Supervisor; A3a dan A4 tetap
**not started**. DR-AUTH-01, R-08, dan OI-37 sengaja tetap **unresolved**. Tidak ada
commit, push, merge, PR, atau GitHub write.

Catatan pelaksanaan WF-13 (5 Des 2026): A3 RBAC service-only telah
**diimplementasikan lokal dan menunggu final acceptance Supervisor**. Bukti
`evidence/12-a3-rbac-basic.log`: 9/9 test A3 PASS, regresi 13/13 spike, 2/2 A1,
4/4 A2a; nol grant `role_permissions` dipertahankan. Koreksi final Reviewer:
target assignment yang tidak ada atau diarsipkan ditolak dengan
`INVALID_ASSIGNMENT_TARGET`, bukan dianggap role dengan himpunan izin kosong.
Asumsi sementara last-admin — karena
skema A1 tidak memiliki field deaktivasi akun maupun status `ACTIVE` kanonik,
setiap baris user yang ada dianggap aktif/eligible; ini batasan yang harus
ditinjau saat account lifecycle diotorisasi. Pemeriksaan last-admin hanya
dry-run policy, bukan izin mutasi. DR-AUTH-01, R-08, OI-37, AUDIT-01, R-04,
OI-26, dan Coding Gate sengaja tidak diubah; A3a tetap terpisah.

Catatan pelaksanaan WF-14 (5 Des 2026): A3a telah **diimplementasikan lokal**.
Bukti `evidence/13-a3a-audit-minimum.log`: 12/12 test A3a PASS (fresh + upgrade
`prisma migrate deploy`, checksum lama stabil, kolom wajib, append-only, redaksi,
rollback atomik saat audit gagal, dan tanpa mutasi tanpa audit); regresi A3 9/9,
spike 13/13, A1 2/2, A2a 4/4. Sumber otoritatif AUDIT-01 adalah baris SEC-07
(4 Des 2026, fail-closed); label PROPOSED lama di API §330 disinkronkan tanpa
membuka R-05/R-06. Koneksi development memakai superuser sehingga reject trigger
menjadi enforcement utama; role aplikasi terbatas tetap defense-in-depth masa
depan. Event terimplementasi: role assignment, role revocation, dan penggantian
permission role. Deferred: account lifecycle (A2), Order, Payment, dan scheduler;
deactivate/reactivate tetap fail-closed (`CRITICAL_AUDIT_REQUIRED`). Belum ada
commit/push untuk A3a; Coding Gate CLOSED.

Koreksi review minimum A3a (5 Des 2026, lokal, belum di-commit): last-admin
diproyeksikan sebagai satu state pengganti penuh dan diperiksa dalam transaksi
SERIALIZABLE dengan advisory lock + retry konflik serialisasi; `revokeRole()`
menolak user/assignment yang tidak ada atau sudah revoked dengan
`ROLE_ASSIGNMENT_NOT_FOUND`/`TARGET_USER_NOT_FOUND` dan tidak menulis audit
sukses untuk no-op; proof rollback memperbaiki urutan sehingga mutasi dieksekusi
sebelum audit append gagal (CHECK `correlation_id`) untuk assign/revoke/replace;
redaksi metadata kini allowlist ketat berbasis tipe (tanpa `note`/`reason`
free-text), menolak nested object/array tidak sah, dan mengganti nilai string
yang terdeteksi mengandung credential material. Bukti 20/20 A3a PASS + regresi
9/9, 13/13, 2/2, 4/4 di `evidence/13-a3a-audit-minimum.log`. Tidak ada perubahan
status R-05/R-06, OI, atau Coding Gate.

Catatan keputusan DR-AUTH-01 (5 Des 2026): Project Owner menyetujui strategi
strategis sesi autentikasi (server-side opaque session cookie, `auth_sessions`
persisten PostgreSQL, hash kredensial sesi saja, HttpOnly+Secure+SameSite yang
sesuai, CSRF wajib, revokasi server-side, RBAC tetap DB-derived). Detail teknis
tersisa tetap PROPOSED dan butuh review Backend+Frontend+Security (TTL
absolut/idle, rotation, concurrent limit, logout/global revocation, nilai
SameSite/cross-origin, mekanisme CSRF, secure-cookie dev vs prod, invalidasi
sesi setelah reset/deaktivasi/perubahan permission kritis). R-08, OI-37, OI-14,
semantik status pasca-verifikasi email, detail password policy, dan kontrak
accept-invitation tetap tidak diubah/tidak ditutup.

Catatan pelaksanaan WF-09/WF-10 (5 Des 2026): migration lama diverifikasi
`git diff --exit-code HEAD -- <path>` bersih; bukti 13/13 test PASS, skenario
fresh dan upgrade memakai `prisma migrate deploy` asli, checksum lama stabil,
tercatat di `evidence/09-oi26-db09-f1-f4.log`. Tidak ada commit/push/PR.

Catatan pelaksanaan WF-07 (5 Des 2026): pertama kali migration gagal dengan
`42P17 generation expression is not immutable` karena PostgreSQL menolak
`ends_at + interval '2 hours'` langsung di generated column. Mekanisme tetap
sesuai keputusan — rangka tetap **generated derived range** — tetapi nilai 2 jam
dimaterialisasi oleh trigger `BEFORE INSERT OR UPDATE` ke `buffered_until`, lalu
generated column memakai `[starts_at, buffered_until)`. Trigger menimpa semua
jalur tulis. Bukti kegagalan dan keberhasilan ada di
`evidence/08-oi26-db09-gap-closure.log`. Tidak ada ACC baru yang diminta karena
perubahan ini masih dalam TUJUAN D-02 yang sudah disetujui.

