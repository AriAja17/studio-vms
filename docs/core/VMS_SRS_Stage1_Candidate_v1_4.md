> Header: VMS | SOFTWARE REQUIREMENTS SPECIFICATION | CANDIDATE v1.4
> Footer: Dokumen kerja untuk review lintas tim •

**STUDIO VENUE<br>MANAGEMENT SYSTEM**

**SOFTWARE REQUIREMENTS SPECIFICATION**

Stage 1 - Requirements & Business Rules

| **Informasi Dokumen** | **Nilai** |
| --- | --- |
| Versi | 1.4 Candidate |
| Tanggal | 3 Desember 2026 (pembaruan 4 Desember 2026) |
| Status | CANDIDATE FOR REVIEW - BELUM DISETUJUI / BELUM BASELINED |
| Cakupan sumber | Pesan awal Stage 1, tiga Decision Log yang diunggah, keputusan lanjutan sampai 1.274, jawaban review Product Owner tanggal 3 Desember 2026, dan persetujuan Project Owner (Ari) 4 Desember 2026 atas 21 rekomendasi Bagian A |
| Pemilik keputusan | Product Owner VMS |
| Pengguna dokumen | Product Owner, Backend, Frontend, QA/Testing, Manager operasional |

| Status penting: Dokumen menggabungkan keputusan sumber dari awal Stage 1 sampai 1.274, jawaban Product Owner atas 18 item Stage 1 review (3 Des 2026), dan persetujuan Project Owner (Ari) 4 Desember 2026 atas seluruh 21 rekomendasi Bagian A (1.261, 1.267-1.274, PAY-01/OI-33, OI-39, OI-40/API-15, PAY-06, OI-01, OI-04/05, OI-12/13, OI-32, RT-001/016/018/019). Keputusan 1.254-1.266 tidak diubah. Dokumen tetap Candidate for Review dan belum disetujui sebagai baseline/belum baselined; review konsistensi Backend/Frontend/QA dan persetujuan baseline masih diperlukan. |
| --- |

**CANDIDATE FOR CROSS-TEAM REVIEW - VERSION 1.4**

# Kontrol Dokumen

| **Versi** | **Tanggal** | **Perubahan** | **Status** |
| --- | --- | --- | --- |
| 0.1 | 2 Des 2026 | Draft review awal berdasarkan keputusan yang tersedia saat itu. | Review Draft |
| 0.2 | 2 Des 2026 | Penambahan edge case pembayaran, Multi-Studio Order, refund, dan reschedule sampai 1.253. | Review Draft |
| 1.0 Candidate | 3 Des 2026 | Integrasi ulang sumber keputusan awal 1.001-1.162, pembagian Manager/Staff, RBAC, operasional, notifikasi, reports, audit, NFR, dan keputusan 1.253. | Candidate for Review |
| 1.1 Candidate | 3 Des 2026 | Menutup celah hasil review: walk-in, tier pembatalan, timer DP, Child Booking studio sama, granularity jam mulai, alokasi pembayaran, label NFR, kolom fase | Candidate for Review |
| 1.2 Candidate | 3 Des 2026 | Pembaruan fase NFR cross-cutting, fase lima FR, aturan sementara RBAC kritis, verifikasi email assisted booking, pembayaran cancellation >=24 jam, komponen nilai Child Booking, dan daftar item menunggu konfirmasi. | Candidate for Review |
| 1.3 Candidate | 3 Desember 2026 | Mengintegrasikan jawaban Product Owner: DP per Child Booking, timezone Asia/Jakarta, default granularity 15 menit, batas satu Order PENDING_PAYMENT aktif per Customer, no walk-in exception untuk minimum 2 jam, konfirmasi RBAC sementara, cancellation tier, dan alokasi pembayaran. | Candidate for Review |
| 1.4 Candidate | 3 Desember 2026 | Review teknis Stage 2: alokasi DP vs above-DP, Gateway Fee per Child Booking, payment initiated, edge case pembayaran Fase A, MFA, RBAC, audit minimum, scheduler, API contract, model data, state model, fase NFR, integration/setup, dan bukti persetujuan PO. | Candidate for Review |
| 1.4 Candidate (pembaruan) | 4 Desember 2026 | Propagasi persetujuan Project Owner (Ari) atas 21 rekomendasi Bagian A: 1.261, 1.267-1.274, PAY-01/OI-33, OI-39, OI-40/API-15, PAY-06, OI-01, OI-04/05, OI-12/13, OI-32, RT-001/016/018/019. OI-33/OI-39/OI-40 ditutup; keputusan 1.254-1.266 tidak diubah. | Candidate for Review |

## Aturan interpretasi

- **Diputuskan: **pilihan yang secara eksplisit dikonfirmasi pengguna dalam Decision Log atau percakapan sumber.

- **Superseded: **keputusan awal yang kemudian diperbarui oleh keputusan lebih baru. SRS mengikuti keputusan yang lebih baru dan mencatat jejaknya.

- **TBD / Open Item: **parameter yang belum dipilih atau detail teknis yang belum ditentukan; tidak boleh diasumsikan oleh implementer.

- **Rekomendasi: **saran yang pernah diberikan tetapi tidak dianggap keputusan kecuali pengguna memilihnya.

## Daftar Isi

- 1. Tujuan, Konteks, dan Ruang Lingkup

- 2. Gambaran Sistem dan Aktor

- 3. Business Rules Terpadu

- 4. Functional Requirements

- 5. Workflow dan Skenario Konsistensi

- 6. Non-Functional Requirements

- 7. Data Requirements dan Auditability

- 8. Integrasi Eksternal

- 9. Acceptance Criteria

- 10. Open Items dan Pembagian Stage

- 11. Traceability Decision Log

Perubahan teknis K6-K14 yang tidak mengubah business meaning tetap ditandai PROPOSED - menunggu review Backend/QA. Perubahan business rule/phase/scope 1.261/1.267-1.274 telah DISETUJUI PROJECT OWNER (Ari) 4 Des 2026; tidak ada lagi penungguan persetujuan business rule.

- 12. Kriteria Penutupan Stage 1 dan Persetujuan

| Catatan sumber: Keputusan awal dari lampiran Pasted text (20261203-011554).txt, Pasted text (2)(2).txt, dan Pasted text (3).txt telah digunakan sebagai sumber primer; keputusan 1.163-1.253 juga dipertahankan dari percakapan aktif. |
| --- |

# 1. Tujuan, Konteks, dan Ruang Lingkup

## 1.1 Tujuan dokumen

SRS ini menetapkan kebutuhan fungsional, aturan bisnis, batasan akses, kebutuhan non-fungsional, alur lintas modul, dan kriteria penerimaan Studio Venue Management System (VMS). Dokumen menjadi acuan bersama untuk desain database, kontrak API, pembagian pekerjaan, UI/UX, implementasi, dan pengujian.

## 1.2 Tujuan produk

VMS mendukung penyewaan studio/venue dan operasionalnya dari tahap informasi publik, registrasi, pemesanan, pembayaran, pemakaian studio, pengelolaan equipment, sampai checkout dan penyelesaian kompensasi. Sistem mengakomodasi Customer self-service dan assisted booking oleh Staff/Manager.

## 1.3 Ruang lingkup modul

| **Modul** | **Cakupan kebutuhan** |
| --- | --- |
| Landing Page & Studio Catalog | Informasi publik studio, tarif, jam operasional, fasilitas bawaan, dan informasi yang membantu Customer memilih studio. Pengunjung dapat melihat informasi tanpa login. |
| Authentication & Account | Registrasi Customer, verifikasi email, login, pemulihan password, akun internal berbasis invitation, deactivation/reactivation. |
| RBAC & Role Governance | Role bawaan, Custom Role, permission, assignment, approval workflow untuk Critical Permission, archive/restore, version history dan rollback. |
| Studio Management | Profil studio, tarif, jam operasional, built-in facilities, availability blocking dan penyelesaian konflik booking. |
| Equipment Management | Inventaris global berbasis kuantitas, tarif per equipment, add-on rental, status kondisi, blocking, handover, return dan inspection. |
| Booking & Order | Flexible hourly booking, advance notice, buffer, Multi-Studio Order, availability, booking status, cancellation, reschedule. |
| Payment & Store Credit | DP, pelunasan Order, Payment Gateway, gateway fee, Store Credit ledger, refund, kompensasi dan rekonsiliasi. |
| Staff Operations | QR check-in request, staff validation, session monitoring, overtime, equipment handling, damage assessment dan check-out. |
| Notification | In-App Notification Center, Email/WhatsApp untuk kejadian penting, retry/fallback, preference dan scheduled delivery. |
| Reports & Dashboard | Role-based fixed dashboard, KPI, operational reports, drill-down, export dan scheduled report. |
| Audit & Technical Logs | Immutable Audit Log, hash chain, audit explorer, security incident handling, centralized application logs. |

## 1.4 Batas ruang lingkup

- SRS menetapkan kebutuhan dan perilaku sistem; tidak menetapkan desain layar terperinci, wireframe, skema database fisik, endpoint/payload API final, atau implementasi library.

- Pemilihan vendor Payment Gateway, Email, WhatsApp, hosting, database engine, observability stack, dan layanan backup diselesaikan pada desain teknis/pengadaan.

- Kepatuhan hukum merupakan requirement desain dan operasional; interpretasi final, kewajiban spesifik, dan penerapan tarif/fee harus divalidasi terhadap regulasi dan kontrak provider yang berlaku.

# 2. Gambaran Sistem dan Aktor

## 2.1 Aktor sistem

| **Aktor** | **Tanggung jawab utama** | **Batas/ketentuan** |
| --- | --- | --- |
| Customer | Melihat studio; registrasi/login; membuat Order dan Booking; membayar DP/pelunasan; menggunakan Store Credit; cancellation/reschedule; mengajukan check-in, overtime/equipment, damage dispute dan checkout request; mengelola hak data pribadi. | Wajib login sebelum booking. Permintaan operasional tertentu harus divalidasi Staff. Semua akses data mengikuti pemilik data dan aturan RBAC. |
| Staff | Menjalankan operasional harian: assisted booking, customer assistance, memantau jadwal, menyiapkan studio, menyerahkan/menerima equipment, memeriksa pembayaran saat check-in, menyetujui permintaan operasional, pemeriksaan studio/equipment, mencatat kerusakan dan checkout. | Tidak otomatis mengelola tarif, kebijakan DP, konfigurasi studio atau RBAC. Kewenangan tambahan diberikan melalui RBAC permission. |
| Manager | Mengelola bisnis dan sumber daya: studio, jam operasional, fasilitas, inventaris, harga, DP, kebijakan, akun Staff, booking oversight, exception handling, laporan, sengketa/kompensasi, scheduled reports dan penerima/channel notifikasi. | Tidak otomatis memiliki semua kewenangan sistem; setiap tindakan tetap berdasarkan permission. Manager tidak dapat mendelegasikan hak melebihi effective permission miliknya. |
| Super Admin | Pengelola tingkat sistem: membuat/mengelola akun Manager, konfigurasi global, administrasi RBAC dan dukungan akses sistem. | Bukan operator operasional harian. Role built-in tetap tunduk pada model RBAC dan perlindungan Critical Permission. |
| System / Service Account | Menjalankan timeout, webhook reconciliation, retry, notifikasi, data lifecycle, backup, monitoring, scheduled reports dan proses otomatis. | Least privilege; aktivitas otomatis harus dapat ditelusuri dan dibedakan dari aktivitas manusia. |

## 2.2 Pembagian Manager dan Staff

Pembagian tanggung jawab bersifat business-level vs operational-level. Manager mengelola konfigurasi dan pengawasan bisnis; Staff menjalankan layanan di lapangan. Keduanya dapat melihat/membuat booking bila memiliki permission. Staff menangani check-in/out dan equipment; Manager menangani kebijakan, harga, pengelolaan sumber daya dan kasus pengecualian/kompensasi. Hak aktual tidak boleh disimpulkan hanya dari nama role.

| **Aktivitas** | **Manager** | **Staff** |
| --- | --- | --- |
| Mengelola studio, tarif, jam operasional, built-in facilities | Pemilik proses; dengan permission | Tidak menjadi kewenangan default |
| Inventaris global, tarif equipment, blocking | Mengelola konfigurasi dan blocking | Penanganan operasional, laporan kondisi; perubahan stok/konfigurasi hanya bila diizinkan |
| Membuat booking untuk Customer | Boleh sesuai permission | Boleh sesuai permission |
| Check-in, handover, return, check-out | Dapat menjalankan bila diberi permission | Pelaksana operasional utama |
| Damage assessment dan dispute | Memeriksa bukti dan menentukan keputusan final | Pemeriksaan awal, dokumentasi bukti, pencatatan dispute |
| Harga/DP/Payment setting | Mengelola konfigurasi bisnis | Tidak default |
| RBAC / Role / Permission | Hanya jika permission/approval mengizinkan | Tidak default |
| Laporan bisnis/keuangan | Dapat mengakses sesuai permission | Akses operasional terbatas sesuai permission |

## 2.3 Prinsip akses

- RBAC permission-based. Built-in roles: SUPER_ADMIN, MANAGER, STAFF, CUSTOMER; built-in role tidak boleh dihapus, tetapi permission-nya dapat dikonfigurasi. Custom Role dapat dibuat oleh pengguna berwenang.

- Satu pengguna dapat memiliki beberapa Role. Effective Permission adalah union/additive dari permission seluruh Role yang ditetapkan. Tidak ada deny override.

- Permission hanya diberikan melalui Role (Role Only); tidak ada direct permission grant ke pengguna.

- Pengguna hanya dapat memberikan Role yang effective permission-nya tidak melebihi kewenangan efektif pemberi Role (Restricted Delegation).

- Perubahan Role/Permission berlaku segera untuk semua pengguna terkait. Permission cache wajib di-invalidate; JWT bukan satu-satunya sumber kebenaran.

# 3. Business Rules Terpadu

CATATAN STATUS: Keputusan 1.254-1.266 yang dikonfirmasi 3 Desember 2026 tidak diubah. Ketentuan yang semula berlabel USULAN 1.261/1.267-1.274 telah DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 dan berlaku sebagai keputusan bisnis. Label PROPOSED pada detail teknis tetap menandakan review Backend/QA; tidak ada lagi teks yang menunggu persetujuan business rule.

## 3.1 Studio, jadwal, dan availability

| **ID** | **Aturan bisnis** | **Referensi** |
| --- | --- | --- |
| BR-STU-01 | Setiap studio memiliki jam buka/tutup dan hari operasional sendiri yang dapat dikonfigurasi Manager. Booking harus berada di dalam jam operasional dan tidak melewati jam tutup. | 1.29 |
| BR-STU-02 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.274). Manager mengatur granularity jam mulai per studio. Default granularity 15 menit tetap mengikuti jawaban PO OI-27. Nilai yang diizinkan ditetapkan terbatas pada {1, 15, 30, 60} menit; backend memvalidasi jam mulai terhadap nilai konfigurasi studio. Presisi menit adalah batas teknis terkecil. Durasi minimum 1 jam dan kelipatan jam penuh. | 1.25-1.27; 1.258; 1.274; OI-27 |
| BR-STU-03 | Advance booking minimum 2 jam dari waktu pemesanan ke waktu mulai sesi. Immediate booking untuk mulai sekarang tidak didukung. Staff tidak boleh mengesampingkan minimum advance booking 2 jam untuk walk-in. | 1.28; OI-29 (jawaban PO 3 Des 2026) |
| BR-STU-04 | Buffer time 2 jam setelah sesi pada studio yang sama untuk cleaning/preparation. Buffer bukan durasi sewa dan tidak ditagihkan. | 1.30 |
| BR-STU-05 | Manager dapat memblokir studio satu hari penuh atau rentang waktu tertentu, dengan alasan. Customer/Staff tidak dapat booking selama block aktif. | 1.31 |
| BR-STU-06 | Jika blocking bentrok dengan confirmed booking, sistem menampilkan konflik. Manager harus menyelesaikan tiap konflik melalui reschedule/pembatalan bersama Customer sebelum block aktif. Tidak ada auto-cancellation. | 1.32 |
| BR-STU-07 | Dikonfirmasi Product Owner pada 3 Desember 2026. Setiap Child Booking untuk tepat satu studio. Studio yang sama boleh muncul pada lebih dari satu Child Booking dalam satu Order selama jadwalnya tidak overlap, termasuk buffer 2 jam setelah sesi pada studio tersebut. | 1.43-1.45, 1.52, 1.257 |
| BR-STU-08 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.273): untuk versi awal, operating hours suatu hari kalender tidak melintasi tengah malam; opens_at harus lebih kecil dari closes_at dalam hari yang sama. | 1.273; OI-36 |

## 3.2 Fasilitas dan equipment

| **ID** | **Aturan bisnis** | **Referensi** |
| --- | --- | --- |
| BR-EQP-01 | Built-in Facilities melekat pada studio, termasuk dalam harga sewa, dapat dikelola per studio oleh Manager, tidak memakai stok global, dan terlihat oleh Customer. | 1.39-1.42 |
| BR-EQP-02 | Rentable Equipment Add-ons adalah inventaris global/bersama, tidak melekat pada studio tertentu dan hanya dapat disewa sebagai tambahan booking studio; tidak ada standalone equipment rental. | 1.36-1.41 |
| BR-EQP-03 | Inventaris berbasis kuantitas. Manager mengatur stok setiap jenis equipment; Customer memilih jumlah unit. Sistem menghitung permintaan pada rentang waktu bertumpang tindih. Permintaan total tidak boleh melebihi stok tersedia. | 1.35-1.36, 1.52 |
| BR-EQP-04 | Equipment rusak/maintenance/blocked tidak dihitung sebagai stok tersedia. Manager dapat memblokir equipment global per periode dan alasan; jika ada booking terdampak, konflik diselesaikan manual sebelum block berlaku. | 1.33, 1.36 |
| BR-EQP-05 | Durasi rental equipment mengikuti durasi Child Booking studio, bukan durasi terpisah. Buffer 2 jam adalah buffer studio, bukan tambahan waktu sewa equipment. | 1.37 |
| BR-EQP-06 | Manager mengatur tarif per equipment: HOURLY atau PER_BOOKING. PER_BOOKING adalah biaya tetap per unit per booking; jumlah unit dikalikan tarif. | 1.34, 1.222 |

## 3.3 Booking, Order, DP dan pelunasan

| **ID** | **Aturan bisnis** | **Referensi** |
| --- | --- | --- |
| BR-BKG-01 | Booking tersedia melalui dua jalur: Customer self-service dan assisted booking oleh Manager/Staff. Kedua jalur memakai availability validation yang sama. | Initial scope / 1.3 |
| BR-BKG-02 | Dikonfirmasi Product Owner pada 3 Desember 2026. Untuk self-service, Customer harus memiliki akun, email terverifikasi, dan login untuk membuat booking. Pada assisted booking, Manager/Staff yang berwenang dapat membuat akun Customer dalam alur pemesanan dan booking boleh diselesaikan saat akun masih PENDING_VERIFICATION. Customer menerima tautan verifikasi dan pengaturan password; Customer baru dapat login setelah email diverifikasi. Keputusan PO 6 Des 2026: verifikasi email Customer yang berhasil (token valid/belum kedaluwarsa/sekali pakai) mengaktifkan akun secara atomik ke `ACTIVE` (lihat FR-AUTH-02); verifikasi tidak mengaktifkan kembali akun yang sudah dinonaktifkan. Notifikasi booking tetap dikirim ke alamat email tersebut. Guest booking tetap tidak didukung; setiap booking harus terhubung ke akun Customer. Superseded: kewajiban registrasi mandiri dan verifikasi email sebelum semua kanal booking diganti oleh pengecualian assisted booking pada 1.254 dan 1.264. | 1.53, 1.254, 1.264; jawaban PO 3 Des 2026; PO Decision 6 Des 2026 |
| BR-BKG-03 | Satu Order menampung banyak Child Booking. Setiap Child Booking menyimpan studio, jadwal, durasi, harga, add-on dan status sendiri. | 1.43-1.45 |
| BR-PAY-01 | Booking dikonfirmasi otomatis setelah DP terpenuhi dan diverifikasi backend. Payment Gateway adalah metode pembayaran DP; redirect halaman sukses bukan bukti final. | Initial scope / 1.4-1.5 |
| BR-PAY-02 | DP dapat dikonfigurasi Manager sebagai nominal tetap atau persentase. Hal yang masih terbuka hanya nilai aktual, nilai default, minimum/maksimum, dan apakah konfigurasi berlaku global atau per studio; DP fixed amount berlaku per Child Booking sesuai jawaban PO OI-06. | 1.6; OI-01; OI-06 (jawaban PO 3 Des 2026) |
| BR-PAY-03 | DP dihitung per Child Booking berdasarkan harga studio dan equipment pada Child Booking tersebut. Total DP Order adalah jumlah kewajiban DP seluruh Child Booking dan harus terpenuhi melalui satu checkout. DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.267): tidak ada konfirmasi parsial per Child Booking; pada tahap DP, alokasi setiap Child Booking sama dengan kewajiban DP Child Booking itu sendiri, bukan proporsional. Jika pool pada deadline kurang dari total DP Order, tidak ada Child Booking yang dikonfirmasi. Pembayaran di atas total DP mengikuti alokasi proporsional BR-PAY-09. Pada cancellation <24 jam, DP hangus sebesar kewajiban DP Child Booking yang dibatalkan. | 1.48, 1.233, 1.259; jawaban PO OI-06; 1.267 DISETUJUI PROJECT OWNER (Ari) 4 Des 2026; temuan DB-01/SM-04 |
| BR-PAY-04 | Dikonfirmasi Product Owner pada 3 Desember 2026. Resource hold dan timer DP 30 menit dimulai bersamaan saat Order disubmit dan berstatus PENDING_PAYMENT. Transaksi pembayaran pertama dibuat otomatis pada saat yang sama. Tidak ada resource hold tanpa timer DP aktif. Maksimal satu Order berstatus PENDING_PAYMENT aktif per Customer; sistem tidak boleh membuat Order PENDING_PAYMENT kedua selama Order aktif tersebut masih ada. Reschedule tidak me-reset timer. Superseded: awal timer dari pembuatan transaksi pembayaran pertama diganti oleh waktu submit Order pada 1.256. | 1.7, 1.218, 1.246, 1.256; OI-28 (jawaban PO 3 Des 2026) |
| BR-PAY-05 | Order-level settlement disatukan berdasarkan sesi Child Booking aktif paling awal. H-24 dan H-2 reminders mengacu pada jadwal paling awal; seluruh sisa Order dibayar dalam satu checkout. | 1.50 |
| BR-PAY-06 | Pelunasan wajib dilakukan sebelum Customer menggunakan studio. Jika belum lunas pada waktu mulai, status sementara PENDING_CHECK_IN; Staff meminta pelunasan di resepsionis melalui QRIS, EDC atau cash sebelum akses. | 1.20-1.22 |
| BR-PAY-07 | Jika Customer menolak/tidak mampu melunasi pada check-in pertama, seluruh Multi-Studio Order dibatalkan, seluruh DP hangus, slot/equipment dilepas, reason UNPAID_AT_CHECK_IN dicatat. | 1.23-1.24, 1.51 |
| BR-PAY-08 | Order settlement deadline dihitung dari Child Booking aktif paling awal. Jika booking paling awal dibatalkan atau di-reschedule, deadline dan H-24/H-2 reminders dihitung ulang dari jadwal aktif paling awal. | 1.223 |
| BR-PAY-09 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.267), dengan tetap mempertahankan prinsip 1.259: semua nominal uang adalah rupiah integer tanpa desimal. Nilai Child Booking = subtotal studio + equipment dari Price Snapshot; Gateway Fee, pajak, dan service fee tidak termasuk basis nilai. Alokasi kewajiban DP dilakukan langsung sesuai DP masing-masing Child Booking menurut BR-PAY-03. Aturan proporsional dan sisa pembulatan 1.259 hanya berlaku pada bagian payment pool di atas total DP Order. Sisa pembulatan diberikan kepada Child Booking bernilai terbesar; jika sama, jadwal paling awal. Jumlah alokasi ABOVE_DP tepat sama dengan pool ABOVE_DP. Contoh 1.259 Rp100.000 untuk 3 Child Booking bernilai sama tetap 33.334 / 33.333 / 33.333 ketika pool tersebut merupakan bagian di atas total DP. | 1.259, 1.266; 1.267 DISETUJUI 4 Des 2026; temuan DB-01; OI-30/OI-32 (jawaban PO) |

## 3.4 Store Credit dan cancellation

| **ID** | **Aturan bisnis** | **Referensi** |
| --- | --- | --- |
| BR-CRED-01 | Store Credit adalah alat pembayaran, bukan diskon. Harga asli dan basis perhitungan DP tidak berubah. Store Credit memenuhi kewajiban DP terlebih dahulu; sisa tagihan tetap dihitung dari harga asli. | 1.16-1.19 |
| BR-CRED-02 | Store Credit berlaku 60 hari sejak diterbitkan, non-cashable, dapat dipakai sebagian/berulang untuk DP maupun pelunasan. Sisa saldo tetap aktif selama masa asalnya; pemakaian tidak me-reset expiry. | 1.15-1.17 |
| BR-CRED-03 | Store Credit dikelola menggunakan ledger per grant/transaction, mencatat penerbitan, penggunaan, expiry dan saldo. Penggunaan memprioritaskan grant yang paling dekat kedaluwarsa (FEFO). | 1.18 |
| BR-CRED-04 | Store Credit dapat digunakan untuk DP secara penuh atau sebagian. Jika seluruh DP tertutup oleh Store Credit, DP dianggap lunas dan booking auto-confirm tanpa Payment Gateway. Jika parsial, sisa DP diproses Gateway. | 1.221 |
| BR-CAN-01 | Customer dapat membatalkan mandiri. Slot studio dan alokasi equipment dilepaskan setelah cancellation berhasil; history tetap ada. | 1.8-1.9 |
| BR-CAN-02 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.268/PAY-01/OI-33; OI-33 ditutup), melengkapi 1.255/1.265 tanpa mengubahnya: model **GROSS-TO-NET**. Payment record menyimpan `gross_collected_amount`, `gateway_fee_amount`, dan `net_principal_amount = gross_collected_amount - gateway_fee_amount`. Gateway Fee dipotong **satu kali** saat membentuk net principal pool. Child allocation dan Store Credit memakai `net_principal_amount` yang sudah netto; `fee_share` adalah **atribut rekonsiliasi saja** per Child Booking (rupiah integer; sisa pembulatan mengikuti BR-PAY-09) dan **TIDAK boleh dikurangkan lagi** dari nilai yang sudah netto. Pada cancellation >=24 jam, Store Credit Child Booking = **net principal yang dialokasikan ke Child Booking** (Gateway Fee sudah dikurangi sekali saat pembentukan pool); `fee_share` dicatat untuk rekonsiliasi saja. Pada <24 jam, DP kewajiban Child Booking hangus dan pembayaran tambahan di atas DP menjadi Store Credit dari net principal yang dialokasikan; `fee_share` tetap rekonsiliasi saja. Gateway Fee tidak dikembalikan dan tidak menjadi Store Credit. Acuan waktu tetap latest confirmed schedule dan Asia/Jakarta (WIB). **OI-33/PAY-01 DITUTUP/TERSELESAIKAN** oleh persetujuan Project Owner (Ari) 4 Des 2026; rumus GROSS-TO-NET berikut bersifat kanonik (detail teknis tetap review Backend/QA). | 1.255, 1.265; 1.268/PAY-01 DISETUJUI PROJECT OWNER (Ari) 4 Des 2026; temuan DB-02; OI-33 ditutup |
| BR-CAN-03 | Dikonfirmasi Product Owner (1.236-1.237): jika Customer sudah membayar lebih dari DP, seluruh amount paid selain Gateway Fee menjadi dasar settlement cancellation; untuk <24 jam, DP forfeited sedangkan pembayaran tambahan di atas DP dikembalikan sebagai Store Credit. **DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (PAY-01/OI-33):** frasa "selain Gateway Fee" diterapkan sekali saat pembentukan net principal pool (`gross − fee`); Store Credit memakai net principal yang sudah netto dan `fee_share` hanya rekonsiliasi, tanpa pemotongan kedua. OI-33 ditutup oleh persetujuan Project Owner (Ari) 4 Des 2026. | 1.236-1.237; PAY-01 DISETUJUI 4 Des 2026; OI-33 ditutup |
| BR-CAN-04 | Payment Gateway Fee terpisah dari DP, tidak dikembalikan dan tidak menjadi Store Credit pada cancellation. | 1.228 |
| BR-CAN-05 | Partial cancellation hanya membatalkan Child Booking terpilih; Child Booking lain tetap aktif. Setiap Child Booking dihitung mandiri berdasarkan waktu cancellation dan alokasi pembayaran. Jika seluruh Child Booking dibatalkan, Order menjadi CANCELLED. | 1.232-1.235 |

## 3.5 Reschedule dan pricing

| **ID** | **Aturan bisnis** | **Referensi** |
| --- | --- | --- |
| BR-RSCH-01 | Maksimal satu reschedule per Child Booking, termasuk reschedule yang disetujui Manager. | 1.10, 1.220, 1.243 |
| BR-RSCH-02 | Customer dapat self-reschedule jika permintaan dilakukan minimal 24 jam sebelum sesi. Kurang dari 24 jam memerlukan Manager approval. | 1.220 |
| BR-RSCH-03 | Reschedule boleh dilakukan setelah Order lunas maupun ketika DP masih outstanding, selama masih dalam payment window. | 1.241, 1.245 |
| BR-RSCH-04 | Reschedule tidak me-reset atau memperpanjang DP 30-minute timer. Payment initiation yang diterima Gateway sebelum deadline dianggap tepat waktu meskipun konfirmasi terlambat. Lihat 1.269 (provider_initiated_at) - DISETUJUI PROJECT OWNER (Ari) 4 Des 2026. | 1.246-1.247; 1.269 disetujui 4 Des 2026 |
| BR-RSCH-05 | Jadwal baru harus tersedia pada studio dan inventory global; durasi baru tidak boleh lebih pendek dari durasi booking awal. Jadwal lama dipertahankan sampai proses reschedule berhasil (atomic reschedule). | 1.10-1.12 |
| BR-RSCH-06 | Jika jadwal baru lebih mahal, Customer membayar selisih. Jika lebih murah, selisih menjadi Store Credit 60 hari. Harga/snapshot jadwal baru diperbarui, histori lama tetap tersimpan. | 1.239, 1.224 |
| BR-RSCH-07 | Jika DP masih outstanding dan jadwal baru lebih mahal, outstanding DP + price difference digabung dalam satu transaksi. Jadwal baru dikunci hanya setelah payment verified; deadline tetap deadline awal. | 1.253 |
| BR-RSCH-08 | Cancellation window setelah reschedule dihitung dari latest confirmed schedule. | 1.244 |
| BR-RSCH-09 | Dalam Multi-Studio Order, reschedule independen per Child Booking; Child Booking lain tidak berubah. Order settlement deadline menyesuaikan earliest active Child Booking. | 1.240, 1.223 |

## 3.6 Payment Gateway Fee

| **ID** | **Aturan bisnis** | **Referensi** |
| --- | --- | --- |
| BR-FEE-01 | Gateway Fee dibebankan kepada Customer dan ditampilkan terpisah sebelum konfirmasi pembayaran, tunduk pada kontrak provider dan peraturan yang berlaku. | 1.226 |
| BR-FEE-02 | Fee dihitung berdasarkan tarif aktual provider dan metode pembayaran (fixed, percentage atau kombinasi). Rate/amount yang berlaku disimpan pada transaction record. | 1.227 |
| BR-FEE-03 | Fee dihitung per Payment Gateway transaction, hanya dari amount yang benar-benar diproses Gateway; bagian Store Credit tidak termasuk dasar. | 1.229-1.230 |
| BR-FEE-04 | Customer hanya dikenakan fee untuk transaksi Gateway berhasil. Kegagalan/expired attempt tidak menghasilkan customer-facing fee; biaya provider yang ditanggung bisnis dicatat internal. | 1.231 |

# 4. Functional Requirements

Requirement berikut ditulis dalam bentuk “sistem harus” agar dapat diturunkan menjadi API, data model, UI, dan acceptance test. Permission spesifik untuk setiap tindakan tetap harus dipetakan pada matriks RBAC saat desain teknis.

## 4.1 Public Landing Page dan Studio Catalog

### FR-PUB-01 - Public studio information [Fase: A]

Sistem harus menampilkan informasi studio yang dapat diakses tanpa login, sekurang-kurangnya identitas/nama studio, deskripsi/informasi layanan, tarif yang berlaku, jam operasional, fasilitas bawaan, dan informasi ketersediaan yang aman untuk dipublikasikan.

Jejak keputusan: Initial scope; 1.29, 1.39-1.42

### FR-PUB-02 - Login gate for booking [Fase: A]

Dikonfirmasi Product Owner pada 3 Desember 2026. Sistem harus mengizinkan pengunjung melihat informasi publik. Untuk self-service, Customer wajib memiliki akun terverifikasi dan login sebelum membuat Order atau Booking. Pada assisted booking, Manager/Staff dengan permission yang sesuai dapat menyelesaikan booking untuk akun Customer yang masih PENDING_VERIFICATION; Customer tetap tidak dapat login sampai email diverifikasi. Guest booking tetap tidak didukung.

Jejak keputusan: 1.53-1.55, 1.254, 1.264; jawaban PO 3 Des 2026. Status: dikonfirmasi Product Owner.

### FR-PUB-03 - Bilingual user interface [Fase: A]

Antarmuka harus memiliki Bahasa Indonesia sebagai bahasa default/utama dan menyediakan pilihan Bahasa Inggris.

Jejak keputusan: 1.191

## 4.2 Authentication dan Account Lifecycle

### FR-AUTH-01 - Customer registration [Fase: A]

Form registrasi mandiri Customer wajib menerima nama lengkap, email unik, password dan nomor telepon. Untuk assisted booking, Manager/Staff yang memiliki permission terkait dapat membuat akun Customer dengan nama lengkap, email dan nomor telepon; Customer menetapkan password sendiri melalui tautan yang dikirimkan. Email verification tetap dikirim dan akun berada pada PENDING_VERIFICATION sampai email diverifikasi.

Respons publik registrasi Customer self-service harus bersifat anti-enumeration: permintaan registrasi baru yang diterima dan permintaan dengan email yang sudah terasosiasi ke akun mengembalikan HTTP status dan response body yang identik secara eksternal (HTTP 202 Accepted dengan pesan generik yang disetujui Owner; lihat WF-17 / API spec), tanpa mengungkap keberadaan akun, status akun, user ID, token, atau detail hasil registrasi. Batasan ini tidak mengubah semantik assisted Customer creation.

Jejak keputusan: 1.53-1.55; WF-17 (Owner decision 2026-12-06, anti-enumeration register response)

### FR-AUTH-02 - Email verification [Fase: A]

Dikonfirmasi Product Owner pada 3 Desember 2026. Sistem harus mengirim verification link ke alamat email Customer. Pada self-service, booking hanya dapat dilakukan setelah email terverifikasi. Pengecualian assisted booking: booking boleh diselesaikan ketika akun masih PENDING_VERIFICATION; Customer menerima tautan verifikasi dan pengaturan password, dan login Customer baru dapat dilakukan setelah verifikasi email. Notifikasi booking tetap dikirim ke alamat email tersebut. Verifikasi email tidak dianggap sebagai verifikasi kepemilikan nomor telepon.

**Keputusan Project Owner (6 Desember 2026) — aktivasi Customer otomatis setelah verifikasi email:** untuk akun Customer, verifikasi email yang berhasil memakai token verifikasi valid, belum kedaluwarsa, dan sekali pakai harus secara **atomik** mengonsumsi token, mengisi `emailVerifiedAt`, dan mengubah `accountStatus` dari `PENDING_VERIFICATION` menjadi `ACTIVE` (nilai existing). Token tidak valid/kedaluwarsa/sudah dipakai tidak mengaktifkan akun. Verifikasi tidak boleh mengaktifkan kembali akun yang sudah dinonaktifkan. Aktivasi Customer setelah verifikasi berhasil tidak memerlukan persetujuan Manager/Super Admin. Login Customer hanya eligible bila `accountStatus = ACTIVE`, `emailVerifiedAt` terisi, dan password sudah berhasil ditetapkan. Semantik ini **tidak** diterapkan pada lifecycle aktivasi internal Staff/Manager via invitation (tetap terpisah).

Jejak keputusan: 1.54-1.55, 1.264; PO Decision 6 Des 2026 (Customer auto-activation after email verification)

### FR-AUTH-03 - Password recovery [Fase: A]

Sistem harus menyediakan Email Reset Link dan Email OTP menggunakan email terdaftar.

Jejak keputusan: 1.56

### FR-AUTH-04 - Internal account provisioning [Fase: A]

Super Admin dapat membuat akun Manager; Manager dapat membuat akun Staff; Staff tidak membuat akun internal; Customer melakukan registrasi mandiri.

Jejak keputusan: 1.57

### FR-AUTH-05 - Internal invitation activation [Fase: A]

Akun Manager/Staff diaktifkan melalui email invitation. Penerima membuat password sendiri; pembuat akun tidak menetapkan/mengetahui password.

Jejak keputusan: 1.58

### FR-AUTH-06 - Invitation token lifecycle [Fase: A]

Invitation token unik, sekali pakai dan berlaku 5 menit. Resend hanya oleh pihak yang berwenang; token lama harus langsung invalid dan token baru berlaku 5 menit.

Jejak keputusan: 1.59-1.60

### FR-AUTH-07 - Internal account deactivation [Fase: A]

Akun internal dinonaktifkan, bukan permanent delete. Nonaktif berarti tidak dapat login; histori aktivitas/booking/audit tetap tersimpan. Deactivate/reactivate ditentukan oleh RBAC permission.

Jejak keputusan: 1.61, 1.65

### FR-AUTH-08 - Customer account deactivation [Fase: A]

Customer dapat menonaktifkan akun sendiri; Manager juga dapat menonaktifkan Customer sesuai kewenangannya. Deactivation oleh Manager tidak otomatis membatalkan confirmed booking.

Jejak keputusan: 1.62

### FR-AUTH-09 - Self-deactivation prerequisites [Fase: A]

Self-deactivation hanya dapat diselesaikan setelah Customer menyelesaikan atau membatalkan seluruh active bookings dan seluruh kewajiban pembayaran. Store Credit yang belum kedaluwarsa tetap ada; expiry tidak diperpanjang.

Jejak keputusan: 1.63

### FR-AUTH-10 - Customer reactivation [Fase: A]

Jika Customer menonaktifkan sendiri, ia dapat melakukan self-reactivation dengan verifikasi. Jika Manager yang menonaktifkan, Customer mengajukan reaktivasi kepada Manager yang berpermission. Transaksi/Store Credit tidak dihapus.

Jejak keputusan: 1.64

## 4.3 RBAC, Critical Permission Approval, dan Custom Role Lifecycle

### FR-RBAC-01 - Built-in and custom roles [Fase: A]

Sistem harus menyediakan built-in roles SUPER_ADMIN, MANAGER, STAFF, CUSTOMER. Built-in roles tidak boleh dihapus, tetapi permission-nya dapat dikonfigurasi. Pengguna berwenang dapat membuat Custom Role.

Jejak keputusan: 1.67; role discussion

### FR-RBAC-02 - Multiple roles and effective permissions [Fase: A]

Satu pengguna dapat memiliki beberapa Role; Effective Permissions merupakan gabungan additive dari permission seluruh Role. Tidak ada deny override.

Jejak keputusan: 1.68-1.69

### FR-RBAC-03 - Role-only permission assignment [Fase: A]

Permission hanya diberikan melalui Role, bukan diberikan langsung kepada user.

Jejak keputusan: 1.70

### FR-RBAC-04 - Restricted role delegation [Fase: A]

Pemberi Role hanya dapat menugaskan Role yang effective permission-nya tidak melebihi kewenangan efektif pemberi.

Jejak keputusan: 1.71

### FR-RBAC-05 - Immediate permission changes and cache invalidation [Fase: A]

Perubahan permission pada Role berlaku langsung ke seluruh pengguna yang memilikinya. Cache harus di-invalidate saat Role/Permission berubah; pengguna aktif harus mengikuti konfigurasi terbaru dan JWT bukan satu-satunya sumber kebenaran.

Jejak keputusan: 1.72-1.73

### FR-RBAC-06 - Last administrator protection [Fase: A]

Sistem harus menolak perubahan yang mengakibatkan tidak ada lagi pengguna aktif yang berwenang mengelola Role/Permission.

Jejak keputusan: 1.74

### FR-RBAC-07 - Critical permission controls [Fase: A]

Daftar awal Critical Permissions: role:manage, permission:manage, user:assign_role, user:deactivate, user:reactivate, role:rollback. Daftar dapat diperluas melalui governance yang sah.

Dikonfirmasi Product Owner pada 3 Desember 2026. Selama alur approval pada FR-RBAC-08 sampai FR-RBAC-16 belum diimplementasikan (Fase A sampai C), perubahan permission kritis hanya boleh dilakukan oleh Super Admin secara langsung, wajib tercatat di Audit Log, dan tidak menggunakan alur approval. Ketika FR-RBAC-08 sampai FR-RBAC-16 diimplementasikan, alur approval tersebut menggantikan aturan sementara ini sepenuhnya. Aturan sementara ini bukan perubahan atas aturan final.

Jejak keputusan: 1.263; jawaban PO 3 Des 2026. Status: dikonfirmasi Product Owner.

Jejak keputusan: 1.75, 1.122

### FR-RBAC-08 - Critical permission approver roles [Fase: D]

Approval ditentukan berdasarkan Role yang dikonfigurasi, bukan permission approval yang berdiri sendiri. Role approver dapat dikonfigurasi; pemohon tidak boleh menyetujui permintaannya sendiri.

Jejak keputusan: 1.76-1.77

### FR-RBAC-09 - Approval policy configuration [Fase: D]

Jumlah approval dapat dikonfigurasi (mis. 1 atau 2 approver berbeda). Permintaan berakhir setelah 24 jam; expired request auto-cancel dan tidak menerapkan perubahan.

Jejak keputusan: 1.78-1.80

### FR-RBAC-10 - Approval rejection and justification [Fase: D]

Satu penolakan dari approver berwenang langsung menolak permintaan. Approver wajib memberikan alasan penolakan; pemohon wajib memberikan justification ketika membuat permintaan Critical Permission.

Jejak keputusan: 1.81-1.82, 1.92

### FR-RBAC-11 - Request revision and cancellation [Fase: D]

Approver dapat meminta revisi sebelum persetujuan selesai; pemohon memperbaiki dan submit ulang, approval dimulai ulang, histori revisi dipertahankan. Setelah approved, request tidak dapat diedit; kesalahan memerlukan request baru. Pemohon dapat membatalkan request yang masih berjalan; pembatalan menghentikan approval dan dicatat.

Jejak keputusan: 1.83-1.84

### FR-RBAC-12 - Approval notification and recipient authorization [Fase: D]

Status request (new, revision, approved, rejected, cancelled, expired) menghasilkan In-App dan Email notification. Penerima dapat dikonfigurasi berdasarkan event/Role, tetapi wajib mempunyai kewenangan terkait; validasi dilakukan saat konfigurasi dan pengiriman.

Jejak keputusan: 1.85-1.86

### FR-RBAC-13 - Approver current authorization [Fase: D]

Kewenangan approver diperiksa terhadap RBAC terbaru setiap kali mengambil keputusan. Jika approver kehilangan kewenangan, ia tidak dapat melanjutkan. Persetujuan yang sudah diberikannya menjadi invalid jika proses belum selesai.

Jejak keputusan: 1.87-1.88

### FR-RBAC-14 - Approver replacement [Fase: D]

Sistem mengirim permintaan kepada pengguna dengan Role approver yang memenuhi syarat. Pengguna pertama yang eligible mengambil posisi approval; satu posisi hanya satu pengganti; pemohon bukan calon pengganti. Deadline asli tidak di-reset.

Jejak keputusan: 1.89-1.91

### FR-RBAC-15 - Full impact preview and automatic execution [Fase: D]

Sebelum approval, sistem menampilkan Role, permission before/after, additions/removals, pengguna terdampak, dan alasan/tujuan. Setelah seluruh approval sah, perubahan diterapkan otomatis dan cache di-invalidate.

Jejak keputusan: 1.93-1.94

### FR-RBAC-16 - Atomic execution failure and requester retry [Fase: D]

Penerapan perubahan harus atomic. Jika gagal, rollback seluruh perubahan parsial. Pemohon dapat menekan Submit Again menggunakan konfigurasi yang sama tanpa approval ulang jika isi tidak berubah; perubahan isi memerlukan request baru dan approval baru. Maksimal 3 retry; setelah habis status RETRY_EXHAUSTED.

Jejak keputusan: 1.95-1.98

### FR-RBAC-17 - Custom role deletion/reassignment [Fase: D]

Custom Role yang masih dipakai tidak dapat langsung dihapus. Sistem menampilkan pengguna terdampak, mengharuskan replacement Role untuk setiap user (aktif maupun deactivated), mendukung bulk assignment dengan individual override, mempertahankan Role lain, mendeteksi replacement yang sudah dimiliki, serta menampilkan Full Impact Preview.

Jejak keputusan: 1.99-1.107

### FR-RBAC-18 - Critical vs non-critical reassignment [Fase: D]

Perubahan Effective Critical Permission (bertambah atau berkurang) akibat reassignment harus melalui Critical Permission Approval. Perubahan Non-Critical Permission cukup melalui Full Impact Preview dan konfirmasi administrator berwenang.

Jejak keputusan: 1.101-1.103

### FR-RBAC-19 - Custom role archive [Fase: D]

Setelah reassignment selesai, Custom Role diarsipkan (soft archive), bukan hard delete. Role archived tidak dapat diberikan kepada user dan tidak berkontribusi pada effective permissions; konfigurasi dan histori tetap tersimpan.

Jejak keputusan: 1.108

### FR-RBAC-20 - Custom role restore [Fase: D]

Role archived dapat dipulihkan oleh pengguna berwenang. Restore tidak otomatis mengembalikan assignment; pengguna yang sebelumnya dialihkan dapat dipilih secara selektif. Sistem validasi permission sebelum restore; konfigurasi invalid harus diperbaiki.

Jejak keputusan: 1.109-1.115

### FR-RBAC-21 - Archived role edit and approval [Fase: D]

Role archived dapat diedit melalui Standard RBAC Workflow. Non-critical changes perlu otorisasi/konfirmasi admin; perubahan Critical Permission tetap membutuhkan approval walaupun tidak ada user assigned; setelah approved, perubahan langsung diterapkan dan Role tetap archived.

Jejak keputusan: 1.116-1.118

### FR-RBAC-22 - Role version history and rollback [Fase: D]

Setiap perubahan konfigurasi aktual menghasilkan versi baru; versi lama tidak ditimpa. Perpindahan active pointer ke versi historis melalui rollback tidak membuat versi baru. Perubahan aktual setelah rollback membuat versi baru.

Jejak keputusan: 1.119-1.126

### FR-RBAC-23 - Rollback authorization and impact [Fase: D]

Rollback membutuhkan permission role:rollback yang hanya dapat diberikan melalui Role dan termasuk Critical Permission. Full Impact Preview wajib; perubahan effective Critical Permission tetap memerlukan approval. Rollback boleh untuk Archived Role dan tidak mengubah status Archived.

Jejak keputusan: 1.121-1.124

### FR-RBAC-24 - Full impact-based restoration [Fase: D]

Role restoration wajib menampilkan konfigurasi terbaru, permission yang diberikan, effective permissions before/after per user, dan Critical Permission deltas; approval ditentukan per pengguna. Pengguna yang sudah memiliki Critical Permission sama dari Role lain tidak perlu approval jika effective permissions tidak berubah. Restoration diproses independen per user; rejection hanya membatalkan assignment user tersebut.

Jejak keputusan: 1.110-1.114, 1.127

## 4.4 Studio Management

### FR-STU-01 - Studio profile and hourly price [Fase: A]

Manager harus dapat membuat/mengelola studio, profil, tarif sewa per jam, serta informasi yang ditampilkan pada landing page. Tarif yang benar-benar berlaku pada booking harus disimpan sebagai Price Snapshot.

Jejak keputusan: Initial scope; 1.224

### FR-STU-02 - Per-studio operating hours [Fase: A]

DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.274): Manager dapat mengatur hari dan jam operasional per studio serta nilai granularity jam mulai per studio. Default granularity 15 menit mengikuti rekomendasi yang diadopsi Product Owner. Nilai yang diizinkan ditetapkan terbatas pada {1, 15, 30, 60} menit. Backend memvalidasi jam mulai terhadap nilai konfigurasi studio; presisi menit menjadi batas teknis terkecil. Booking tidak dapat melewati jam tutup atau berada di luar hari operasional. DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.273): untuk versi awal, jam operasional pada satu hari kalender tidak melewati tengah malam; opens_at harus lebih kecil dari closes_at pada hari yang sama.

Jejak keputusan: 1.29, 1.258; jawaban PO OI-27 (3 Des 2026). Status: dikonfirmasi Product Owner 3 Des 2026 untuk granularity per studio dan default 15 menit (1.258/OI-27); 1.273 (operating hours same-day) dan 1.274 (set nilai granularity terbatas {1,15,30,60}) DISETUJUI PROJECT OWNER (Ari) 4 Des 2026.

### FR-STU-03 - Studio availability block [Fase: A]

Manager dapat membuat full-day atau partial time block dengan reason; Customer/Staff tidak dapat booking selama block. Existing confirmed bookings must be manually resolved first; system lists conflicts and does not auto-cancel them.

Jejak keputusan: 1.31-1.32

### FR-STU-04 - Built-in facility management [Fase: A]

Manager mengelola fasilitas bawaan per studio secara independen; fasilitas termasuk harga studio dan tidak mengurangi global equipment inventory.

Jejak keputusan: 1.39-1.42

## 4.5 Equipment Management

### FR-EQP-01 - Global inventory catalog [Fase: A]

Manager mengelola katalog equipment dan stok global, bukan stok yang terikat pada satu studio. Customer dapat memilih equipment sebagai add-on saat membuat studio booking; standalone equipment rental tidak didukung.

Jejak keputusan: 1.33-1.38

### FR-EQP-02 - Quantity-based availability [Fase: A]

Availability dihitung berdasarkan jumlah unit yang sedang terpakai/direservasi pada rentang waktu yang tumpang tindih; blocked/maintenance/damaged units tidak tersedia.

Jejak keputusan: 1.35-1.36

### FR-EQP-03 - Equipment price configuration [Fase: A]

Setiap equipment memiliki metode HOURLY atau PER_BOOKING; Manager mengatur metode dan tarifnya. PER_BOOKING dikenakan per unit per booking.

Jejak keputusan: 1.34, 1.222

### FR-EQP-04 - Equipment blocking and conflict resolution [Fase: A]

Manager dapat block equipment global berdasarkan periode dan reason. Jika ada confirmed booking yang menggunakan unit terdampak, Manager harus menyelesaikan melalui replacement/reschedule/cancellation sebelum block berlaku. Tidak ada auto-cancel.

Jejak keputusan: 1.33

### FR-EQP-05 - Equipment rental period [Fase: A]

Durasi equipment mengikuti durasi Child Booking studio. Buffer studio tidak menambah waktu equipment rental.

Jejak keputusan: 1.37

## 4.6 Booking, Order, Availability, Payment

### FR-BKG-01 - Dual booking channel [Fase: A]

Customer membuat booking melalui landing page; Manager/Staff dapat membuat assisted booking melalui dashboard. Availability validation harus identik untuk kedua kanal dan mencatat creator/actor.

Jejak keputusan: Initial scope

### FR-BKG-01a - Staff membuat akun Customer pada assisted booking [Fase: A]

Dikonfirmasi Product Owner pada 3 Desember 2026. Pada assisted booking, Manager/Staff dengan permission yang sesuai dapat membuat akun Customer sebelum Order/Booking direkam. Data yang diminta adalah nama lengkap, email dan nomor telepon. Sistem mengirim tautan verifikasi dan pengaturan password; Customer menetapkan password sendiri. Booking boleh diselesaikan saat akun berstatus PENDING_VERIFICATION. Customer baru dapat login setelah email diverifikasi, sedangkan notifikasi booking tetap dikirim ke email tersebut. Booking harus terhubung ke akun Customer dan guest booking tidak didukung.

Jejak keputusan: 1.254, 1.264; jawaban PO 3 Des 2026. Status: dikonfirmasi Product Owner.

### FR-BKG-02 - Flexible hourly schedule [Fase: A]

Dikonfirmasi Product Owner pada 3 Desember 2026. Customer memilih studio, tanggal, jam mulai yang mengikuti granularity studio, dan durasi kelipatan satu jam (minimum 1 jam). Presisi menit tetap menjadi batas teknis terkecil. Superseded: kebijakan jam mulai bebas pada setiap menit diganti oleh granularity yang dapat dikonfigurasi Manager pada 1.258.

Jejak keputusan: 1.25-1.27, 1.258; jawaban PO OI-27 (3 Des 2026). Superseded: unrestricted minute-level start. Status: dikonfirmasi Product Owner.

### FR-BKG-03 - Advance booking and buffer [Fase: A]

Start time sekurang-kurangnya 2 jam setelah booking dibuat; Staff tidak boleh mengesampingkan minimum advance booking 2 jam untuk walk-in (jawaban PO OI-29, 3 Desember 2026). Setelah sesi Child Booking selesai, studio memiliki 2 jam buffer untuk cleaning/preparation sebelum booking berikutnya. Buffer berlaku per studio dan tidak ditagih.

Jejak keputusan: 1.28-1.30

### FR-BKG-04 - Atomic availability [Fase: A]

Sistem harus memvalidasi dan mengunci availability studio dan equipment secara konsisten, mencegah double booking dan over-allocation.

Jejak keputusan: 1.12, 1.35-1.36

### FR-ORD-01 - Multi-studio Order [Fase: A]

Dikonfirmasi Product Owner pada 3 Desember 2026. Setiap Child Booking terhubung ke tepat satu studio dan memiliki jadwal serta durasi sendiri. Studio yang sama dapat muncul pada lebih dari satu Child Booking dalam satu Order selama jadwalnya tidak overlap, termasuk buffer 2 jam setelah sesi. Jadwal Child Booking dapat berbeda atau bersamaan bila resource constraints terpenuhi. Superseded: asumsi satu Child Booking unik per studio diganti oleh 1.257.

Jejak keputusan: 1.43-1.45, 1.52, 1.257; jawaban PO 3 Des 2026. Superseded: one Child Booking per studio. Status: dikonfirmasi Product Owner.

### FR-ORD-02 - Order-level settlement [Fase: A]

Dikonfirmasi Product Owner pada 3 Desember 2026: DP dihitung per Child Booking. Seluruh unpaid balance dalam Order memiliki satu settlement deadline berdasarkan Child Booking aktif paling awal dan dibayar melalui satu checkout. DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.267): seluruh kewajiban DP semua Child Booking harus terpenuhi melalui checkout yang sama sebelum ada Child Booking yang dikonfirmasi; tidak ada konfirmasi parsial. Alokasi DP langsung sebesar kewajiban DP masing-masing Child Booking; hanya pembayaran di atas total DP yang dialokasikan proporsional menurut BR-PAY-09.

Jejak keputusan: 1.48-1.50; 1.267 disetujui 4 Des 2026

### FR-PAY-01 - Payment Gateway integration [Fase: A]

DP dibayar melalui Payment Gateway. Backend harus memverifikasi status via webhook/provider API; redirect browser tidak boleh menjadi sumber keberhasilan.

Jejak keputusan: 1.5

### FR-PAY-02 - DP configuration and expiration [Fase: A]

Dikonfirmasi Product Owner pada 3 Desember 2026. Saat Order disubmit, sistem membuat Order berstatus PENDING_PAYMENT, melakukan resource hold, memulai timer DP 30 menit dan otomatis membuat transaksi pembayaran pertama secara bersamaan. Tidak ada hold tanpa timer DP aktif. Maksimal satu Order PENDING_PAYMENT aktif per Customer; sistem tidak boleh membuat Order PENDING_PAYMENT kedua selama Order aktif tersebut masih ada (jawaban PO OI-28, mengadopsi rekomendasi). Manager mengatur DP sebagai fixed amount atau percentage. Jika timer berakhir dan tidak ada status unresolved yang perlu diverifikasi, Order otomatis cancelled dan seluruh slot hold dilepas.

Jejak keputusan: 1.6-1.7, 1.218, 1.256; jawaban PO OI-28 (3 Des 2026). Superseded: timer dimulai saat payment transaction pertama dibuat. Status: dikonfirmasi Product Owner.

### FR-PAY-03 - On-time payment initiation [Fase: A]

DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.269). Transaksi pembayaran internal dibuat CREATED saat Order disubmit. Payment attempt baru dianggap initiated ketika Gateway menerima permintaan pembayaran untuk metode yang dipilih dan mengembalikan provider reference; pada titik ini status menjadi PENDING dan provider_initiated_at dicatat. Hanya provider_initiated_at sebelum deadline yang dianggap timely. Booking belum CONFIRMED sampai status provider diverifikasi.

Jejak keputusan: 1.247; 1.269 disetujui 4 Des 2026

### FR-PAY-04 - Pending/unknown payment grace [Fase: A]

DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.270) untuk prioritas Fase A. Jika Gateway telah menerima payment attempt sebelum deadline dan provider status PENDING/UNKNOWN pada deadline 30 menit, studio/equipment tetap ditahan maksimal 15 menit tambahan; Job Scheduler menjalankan grace expiry/reconciliation. Jika tidak ada provider acceptance sebelum deadline, Order dibatalkan dan hold dilepas. Setelah grace habis dan status masih unresolved, hold dilepas; kasus tetap direkonsiliasi.

Jejak keputusan: 1.248-1.249; 1.270 disetujui 4 Des 2026

### FR-PAY-05 - Late success after slot release [Fase: A - detection only; automated refund Fase B]

DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.270). Deteksi late success setelah slot dilepas berlaku sejak Fase A: jangan auto-confirm, jangan double-book. **DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (NEW-C-02/1.270; menggantikan istilah lama `REFUND_REQUIRED`):** PaymentTransaction **tetap SUCCESS** bila provider melaporkan SUCCESS — fakta pembayaran tidak ditulis ulang. Status `MANUAL_ACTION_REQUIRED` (atau padanan kanonik) ditempatkan pada **refund case/record terpisah**; case dapat di-assign, diselesaikan, dan diaudit tanpa mengubah PaymentTransaction. Tampilkan case pada daftar tindak lanjut internal untuk penanganan manual Fase A. Pengajuan refund otomatis, retry dan rekonsiliasi refund tetap Fase B. Gateway Fee tidak dikembalikan. Makna ini mengikuti **1.270 yang disetujui Project Owner (Ari) 4 Des 2026**.

Jejak keputusan: 1.250-1.251; 1.270 disetujui 4 Des 2026

### FR-PAY-06 - Refund retry and escalation [Fase: B]

Refund sementara gagal di-retry otomatis dengan idempotency; jika provider menolak permanen atau retry habis, kasus dieskalasikan kepada pihak berwenang untuk penyelesaian manual.

Jejak keputusan: 1.252

### FR-PAY-07 - Full balance and check-in collection [Fase: C]

Sistem mengirim pengingat H-24 dan H-2. Jika belum lunas pada waktu sesi, Staff memvalidasi di resepsionis dan menerima QRIS/EDC/cash sebelum memberi akses. Jika Customer menolak/tidak mampu bayar, semua Order dibatalkan dan DP hangus.

Jejak keputusan: 1.20-1.24, 1.50-1.51

### FR-PAY-08 - Combined reschedule payment [Fase: B]

Jika DP masih outstanding dan reschedule ke slot lebih mahal, outstanding DP + price difference dapat dibayar dalam satu transaksi Gateway. Pembayaran harus masuk sebelum original 30-minute deadline; new schedule dikunci setelah success verified.

Jejak keputusan: 1.245-1.246, 1.253

## 4.7 Store Credit, Cancellation, Reschedule, Pricing

### FR-CRED-01 - Store Credit ledger [Fase: B]

Setiap issuance, use, partial use, expiry dan balance harus tercatat sebagai ledger grant/transaction; grant memiliki expiry sendiri; consumption memakai yang paling dekat expiry.

Jejak keputusan: 1.15-1.18

### FR-CRED-02 - Store Credit application [Fase: B]

Store Credit merupakan payment tender, bukan discount; bisa mengurangi DP atau full balance, dipakai sebagian/berulang, non-cashable dan berlaku 60 hari. Sisa saldo mempertahankan expiry awal.

Jejak keputusan: 1.16-1.19

### FR-CAN-01 - Self-service cancellation rules [Fase: B]

Dikonfirmasi Product Owner pada 3 Desember 2026. Customer dapat cancel sendiri. Jika cancellation dilakukan 24 jam atau lebih sebelum waktu mulai sesi, seluruh pembayaran yang sudah diterima (DP dan pembayaran tambahan), dikurangi Gateway Fee, menjadi Store Credit. Jika kurang dari 24 jam, DP hangus dan pembayaran tambahan di atas DP menjadi Store Credit. Tepat 24:00:00 masuk kategori 24 jam atau lebih; 23:59:59 masuk kategori kurang dari 24 jam. Acuan waktu adalah latest confirmed session setelah reschedule, dalam timezone sistem Asia/Jakarta (WIB). Gateway Fee tetap tidak dikembalikan. Superseded: tier terpisah >48 jam dan 24-48 jam digabung oleh 1.255; cakupan pembayaran >=24 jam diperjelas oleh 1.265. **DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (PAY-01/OI-33):** frasa "dikurangi Gateway Fee" adalah pemotongan tunggal saat membentuk net principal pool (`gross_collected_amount - gateway_fee_amount`); Store Credit per Child Booking memakai net principal yang sudah netto dan `fee_share` hanya atribut rekonsiliasi, bukan pemotongan kedua.

Jejak keputusan: 1.8-1.9, 1.219, 1.244, 1.255, 1.265; jawaban PO OI-07 dan OI-09 (3 Des 2026). Superseded: cancellation tiers >48h and 24-48h. Status: dikonfirmasi Product Owner. PAY-01/OI-33 DITUTUP oleh persetujuan Project Owner (Ari) 4 Des 2026; rumus GROSS-TO-NET bersifat kanonik.

### FR-CAN-02 - Cancellation beyond DP [Fase: B]

Jika Customer telah membayar lebih dari DP, semua payment yang sudah diterima selain Gateway Fee menjadi basis cancellation settlement. Untuk cancellation <24h, DP forfeited dan payment additional di luar DP dikembalikan sebagai Store Credit.

Jejak keputusan: 1.236-1.237

### FR-CAN-03 - Partial and full Order cancellation [Fase: B]

Customer dapat membatalkan satu/beberapa Child Booking atau seluruh Order. Setiap Child Booking diproses independen berdasarkan cancellation timestamp dan alokasi payment. Jika semua Child Booking dibatalkan, Order status CANCELLED.

Jejak keputusan: 1.46-1.47, 1.232-1.235

### FR-RSCH-01 - Reschedule constraints [Fase: B]

Maksimal satu kali per Child Booking, termasuk yang Manager-approved. Self-service jika >=24h sebelum sesi; <24h memerlukan Manager approval. Slot harus available, durasi tidak boleh lebih pendek dan equipment harus tersedia.

Jejak keputusan: 1.10-1.11, 1.220, 1.243

### FR-RSCH-02 - Reschedule price adjustment [Fase: B]

Higher price: Customer pays difference before new slot locked. Lower price: difference becomes Store Credit 60 days. Existing booking Price Snapshot is retained; reschedule creates updated snapshot/history.

Jejak keputusan: 1.239, 1.224

### FR-RSCH-03 - Independent child reschedule [Fase: B]

Only selected Child Booking changes in Multi-Studio Order; other Child Bookings remain unchanged. Order settlement deadline and reminders are recalculated from earliest active Child Booking.

Jejak keputusan: 1.223, 1.240

### FR-RSCH-04 - Reschedule after payment / unpaid DP [Fase: B]

Reschedule allowed after Order is paid and also when DP outstanding within original payment window. Reschedule does not reset DP timer. For more expensive schedule with outstanding DP, combined payment is accepted.

Jejak keputusan: 1.241, 1.245-1.246, 1.253

### FR-PRICE-01 - Price snapshot and itemized charges [Fase: A]

Dikonfirmasi Product Owner pada 3 Desember 2026. Confirmed booking stores snapshot of studio, equipment, applicable tax/service fee and line items. Later catalogue price changes affect future bookings only. Customer sees itemized studio, equipment, applicable tax/service fee and final amount. Untuk alokasi pembayaran Child Booking, lihat BR-PAY-09: nilai yang digunakan adalah subtotal studio ditambah equipment dari Price Snapshot Child Booking; Gateway Fee, pajak, dan service fee tidak termasuk (jawaban PO OI-32).

Jejak keputusan: 1.224-1.225, 1.266

### FR-FEE-01 - Provider-based gateway fee [Fase: A]

Customer pays actual provider-based fee, shown before payment; calculation may be fixed/percentage/mixed, per payment transaction, on amount actually processed by Gateway; Store Credit portion excluded. Fee charged only on successful transaction.

Jejak keputusan: 1.226-1.231

## 4.8 Staff Operations, Session, Damage and Compensation

### FR-OPS-01 - Hybrid operational workflow [Fase: C]

Customer may submit QR check-in request, additional equipment, overtime, issue/damage report and checkout request. Staff validates/executes these actions; requests do not take effect until Staff resolves them.

Jejak keputusan: 1.128-1.129

### FR-OPS-02 - Schedule-based session [Fase: C]

Staff validates QR request, identity, booking and payment. Access is granted after Staff validation. Session time remains anchored to schedule; early arrival does not start early; late arrival does not shift end.

Jejak keputusan: 1.130

### FR-OPS-03 - Late arrival / no-show [Fase: C]

Manager configures grace period. After session start without check-in, status becomes LATE; Staff contacts Customer. Staff may mark NO_SHOW; system does not auto-cancel solely on grace expiry. Cancellation/release requires Staff confirmation.

Jejak keputusan: 1.131

### FR-OPS-04 - Overtime and extra equipment [Fase: C]

Customer submits request through VMS. Staff checks availability, next booking and 2h buffer, system calculates cost, Staff approves/rejects; approved charges are attached to Order and paid before leaving venue.

Jejak keputusan: 1.132

### FR-OPS-05 - Equipment handover and return [Fase: C]

Staff fully controls equipment lifecycle: pre-handover condition and quantity, timestamp, return quantity and condition, discrepancies, losses, damages and associated charge.

Jejak keputusan: 1.133

### FR-OPS-06 - Evidence-based damage assessment [Fase: C]

Condition before/after is supported by photo, checklist and notes. Staff makes initial assessment; Customer may inspect and object. Disputed/special cases go to Manager; compensation amount is set after liability/value assessment.

Jejak keputusan: 1.135

### FR-OPS-07 - Formal dispute resolution [Fase: C]

Customer may dispute with reasons; Staff records dispute; Manager reviews evidence and determines outcome. Customer receives result before payment. If unresolved, checkout remains pending.

Jejak keputusan: 1.136

### FR-OPS-08 - Strict settlement of compensation [Fase: C]

Confirmed compensation obligations must be paid before checkout completion. Booking remains CHECKOUT_PENDING while obligation unpaid; no automatic deferment is permitted.

Jejak keputusan: 1.137

### FR-OPS-09 - Compensation payment methods [Fase: C]

Compensation may be paid via existing venue methods QRIS, EDC or cash, recorded as additional transaction on the related Order by Staff.

Jejak keputusan: 1.138

### FR-OPS-10 - Strict checkout completion [Fase: C]

Booking is complete only after session end, studio inspection, equipment return/inspection, damage/loss follow-up, additional charge calculation/confirmation, customer payment and Staff completion of checkout in dashboard. No Manager exception lane was selected.

Jejak keputusan: 1.134

## 4.9 Notification System

### FR-NOT-01 - Hybrid channel model [Fase: D]

In-App is the primary notification center; Email and WhatsApp are used for important events. Not every event must be sent through all channels.

Jejak keputusan: 1.139

### FR-NOT-02 - Manager-configurable channels [Fase: D]

Manager selects channels per notification category, but mandatory notifications (e.g., payment and booking status) cannot be disabled.

Jejak keputusan: 1.140

### FR-NOT-03 - Role/context recipients [Fase: D]

Recipients are based on role and involvement: Customer gets own booking/transactions, Staff gets relevant operational tasks, Manager receives oversight/decision events.

Jejak keputusan: 1.141

### FR-NOT-04 - Retry and fallback [Fase: D]

Important notification delivery retries initial channel; if still failing, use configured/active alternative channel; attempts and failures are stored.

Jejak keputusan: 1.142

### FR-NOT-05 - Full business event catalogue [Fase: D]

Important events across registration, booking, payment, schedule changes, cancellation, check-in, equipment, complaints, compensation and checkout produce notifications. Manager configures channels, not event definitions.

Jejak keputusan: 1.143

### FR-NOT-06 - Priority delivery [Fase: D]

Critical notifications are immediate; non-critical can be scheduled or summarized.

Jejak keputusan: 1.144

### FR-NOT-07 - Persistent Notification Center [Fase: D]

In-App notifications persist with Unread/Read states and history. Users can mark Read/Unread, archive and remove from their personal view. User action does not delete Audit Log or transaction records.

Jejak keputusan: 1.145-1.147

### FR-NOT-08 - Interactive notification links [Fase: D]

Relevant notifications link to related page (booking, payment, complaint, compensation); destination still enforces login and RBAC.

Jejak keputusan: 1.148

### FR-NOT-09 - Hybrid preferences [Fase: D]

Manager sets available channels and mandatory categories; Customer/Staff may configure non-critical preferences; mandatory notifications cannot be disabled.

Jejak keputusan: 1.149

### FR-NOT-10 - Critical permission workflow notifications [Fase: D]

Critical Permission request status events are sent In-App + Email to configured, authorized recipients; request-specific access rules apply.

Jejak keputusan: 1.85-1.86

## 4.10 Reports and Dashboard

### FR-RPT-01 - Full operational/business reports [Fase: D]

Reports cover booking, revenue/payment, studio utilization, equipment/inventory, customers, cancellations, Store Credit, complaints, damage and compensation. Access is RBAC-limited.

Jejak keputusan: 1.150

### FR-RPT-02 - Role-based dashboard [Fase: D]

Each role has a fixed dashboard layout. Customer sees own booking/payment/store credit; Staff operational schedule/check-in/equipment/tasks; Manager business KPI, revenue, occupancy/complaints; Super Admin system administration.

Jejak keputusan: 1.151, 1.157-1.158

### FR-RPT-03 - Interactive report filter and export [Fase: D]

Authorized users can filter by period, studio, booking status, payment status and categories; export PDF, Excel and CSV.

Jejak keputusan: 1.152

### FR-RPT-04 - Hybrid report generation/distribution [Fase: D]

Reports may be generated on demand and scheduled by Manager. Scheduled reports are available in VMS dashboard; email contains a secure link, not sensitive attachment. Recipients must have RBAC permission.

Jejak keputusan: 1.153-1.155

### FR-RPT-05 - Real-time dashboard updates [Fase: D]

Operational dashboard data updates after key changes (booking, payment, availability, check-in/out, equipment). Heavy analytics may use cache/aggregation if source operational data remains accurate.

Jejak keputusan: 1.156

### FR-RPT-06 - Standard KPIs [Fase: D]

System owns KPI formulas. Manager may choose which standard KPIs to show in dashboard/reports but cannot change calculation formula.

Jejak keputusan: 1.160

### FR-RPT-07 - Full drill-down [Fase: D]

Authorized user can open source transactions/activities behind KPI and charts, subject to RBAC.

Jejak keputusan: 1.161

### FR-RPT-08 - Single timezone [Fase: D]

All operational times, dashboard and reports use the confirmed system timezone Asia/Jakarta (WIB). Detailed storage, serialization, and display policy remains for technical design in Stage 2 (partial closure of OI-09).

Jejak keputusan: 1.159

## 4.11 Audit Log and Application Logs

### FR-AUD-01 - Comprehensive audit events [Fase: D]

Audit Log covers important activity: login, data changes, transactions, permission changes, Staff/Manager actions and system configuration.

Jejak keputusan: 1.162

### FR-AUD-02 - Immutable append-only records [Fase: D]

Audit entries cannot be edited or deleted, including by Super Admin. Corrections are new entries referencing the prior entry.

Jejak keputusan: 1.163

### FR-AUD-03 - Comprehensive event details [Fase: D]

Entry stores actor, timestamp, event type, target, before/after values where relevant, reason if required, request metadata such as IP/User-Agent. Passwords, tokens and secrets are never logged.

Jejak keputusan: 1.164

### FR-AUD-04 - RBAC access and Audit Explorer [Fase: D]

Audit viewing/search/filter/export governed by permission. Explorer supports period, actor, event, target/category filters and CSV/PDF export.

Jejak keputusan: 1.165-1.166

### FR-AUD-05 - Enhanced tracking and permanent retention [Fase: D]

Sensitive actions capture extra context and linked events. Audit Log is retained permanently with no automatic expiry.

Jejak keputusan: 1.167-1.168

### FR-AUD-06 - Access tracking [Fase: D]

Viewing, searching, filtering and exporting Audit Logs are themselves logged immutably and permanently.

Jejak keputusan: 1.169

### FR-AUD-07 - Risk-based audit failure [Fase: D]

Critical/sensitive action is blocked if its required audit event cannot be durably recorded. Non-critical actions may proceed with failure tracking/recovery.

Jejak keputusan: 1.170

### FR-AUD-08 - Durable retry [Fase: D]

Failed audit events enter durable queue surviving restart and retry automatically with idempotency to prevent duplicate records.

Jejak keputusan: 1.171

### FR-AUD-09 - Cryptographic integrity [Fase: D]

Entries use cryptographic hash-chain linkage. Tampering or deletion must be detectable through integrity verification.

Jejak keputusan: 1.172

### FR-AUD-10 - Integrity verification [Fase: D]

Automated periodic hash-chain verification and authorized manual verification are available; inconsistencies trigger alerts.

Jejak keputusan: 1.173

### FR-AUD-11 - Security incident response and recovery [Fase: D]

Integrity compromise creates Security Incident, preserves evidence, notifies authorized parties and temporarily suspends dependent critical operations. Restoration requires investigation, re-verification, recorded recovery decision, permission-based separation of duties, and independent approver different from investigator/verifier.

Jejak keputusan: 1.174-1.177

### FR-LOG-01 - Centralized technical logs [Fase: A]

Application/technical logs use structured centralized format; searchable/filterable; consistent timestamps; sensitive data/secret masking.

Jejak keputusan: 1.208

### FR-LOG-02 - Technical log retention and access [Fase: D]

Technical logs have policy-based retention, separate from permanent Audit Log. Viewing/search/filter/export are RBAC-protected with sensitive-data masking. All access is audited.

Jejak keputusan: 1.209-1.211

### FR-LOG-03 - Severity alerting [Fase: D]

Technical logs use DEBUG, INFO, WARNING, ERROR, CRITICAL; CRITICAL alerts authorized technical recipients.

Jejak keputusan: 1.212

# 5. Workflow dan Skenario Konsistensi

## 5.1 Booking, DP dan automatic confirmation

- Customer login atau Staff/Manager memulai assisted booking.

- Customer memilih satu atau lebih studio, jadwal fleksibel, durasi satu jam penuh, serta add-on equipment. Sistem memvalidasi jam operasional, advance notice, buffer, studio block dan global inventory.

- Sistem membuat Order/Child Booking, menyimpan rincian harga dan DP yang dihitung per Child Booking, lalu memulai DP payment timer 30 menit.

- Store Credit diterapkan sebagai alat pembayaran. Jika menutup seluruh DP, booking dapat auto-confirm tanpa Gateway. Jika parsial, sisa diproses Gateway.

- Gateway status harus diverifikasi oleh backend. Setelah DP terpenuhi dan verified, Child Booking/Order mengikuti konfirmasi otomatis.

## 5.2 Payment timeout, pending, late success dan refund

| **Kondisi** | **Perilaku wajib** |
| --- | --- |
| DP tidak dibayar pada 30 menit; tidak ada unresolved provider status | Order otomatis cancelled; slot studio/equipment dilepaskan. |
| Payment attempt diinisiasi sebelum deadline | 1.269 (DISETUJUI PROJECT OWNER (Ari) 4 Des 2026): hanya provider acceptance yang mengembalikan provider reference dan mengisi provider_initiated_at sebelum deadline dianggap timely; record internal CREATED saat submit tidak cukup. |
| PENDING/UNKNOWN pada deadline | Tahan resource maksimal 15 menit tambahan; terus inquiry/reconcile. |
| Tetap UNKNOWN setelah grace period | Release slot; transaksi tetap dipantau dan dieskalasikan/reconciled. |
| Late success setelah slot dilepas | Fase A: tidak auto-confirm/double-book; PaymentTransaction tetap SUCCESS bila provider sukses. **DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (NEW-C-02/1.270):** refund case ditandai `MANUAL_ACTION_REQUIRED` dan tampil untuk penanganan manual; bukan status PaymentTransaction. Refund otomatis dan retry tetap Fase B. |
| Refund temporary fail | Retry otomatis idempotent. Permanent rejection/retry exhausted -> escalation manual. |

## 5.3 Multi-Studio Order cancellation and allocation

- DP obligation awal dihitung per Child Booking; total DP Order merupakan agregat. Store Credit/payment yang digunakan pada Order harus dapat ditelusuri per Child Booking.

- Pembayaran tambahan di atas DP juga harus dialokasikan proporsional ke Child Booking berdasarkan nilai Child Booking relatif terhadap total nilai Order.

- Jika satu Child Booking dibatalkan, hanya Child Booking tersebut yang diproses; Child Booking lain tetap aktif. Cancellation policy dan alokasi pembayaran Child Booking target menjadi dasar settlement.

- Jika semua Child Booking dibatalkan, Order berstatus CANCELLED. Total, outstanding settlement dan deadline dihitung ulang berdasarkan Child Booking aktif (jika masih ada).

| ALOKASI DAN PEMBULATAN - KEPUTUSAN PO 1.259/1.266 DAN 1.267 (DISETUJUI PROJECT OWNER (Ari) 4 DES 2026). Basis nilai Child Booking tetap subtotal studio + equipment dari Price Snapshot; Gateway Fee, pajak dan service fee tidak termasuk (1.266). DP dihitung per Child Booking dan total DP Order adalah jumlah seluruh kewajiban DP (OI-06 dikonfirmasi PO). DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.267): alokasi DP langsung sebesar kewajiban DP setiap Child Booking, tanpa proporsional; tidak ada konfirmasi parsial sampai total DP Order terpenuhi. Aturan proporsional dan sisa pembulatan 1.259 hanya berlaku pada pool pembayaran di atas total DP. Sisa pembulatan diberikan ke Child Booking bernilai terbesar; jika sama, jadwal paling awal. Total alokasi tahap ABOVE_DP harus tepat sama dengan pool ABOVE_DP. Contoh 1.259 Rp100.000 dibagi rata ke 3 Child Booking bernilai sama tetap Rp33.334 / Rp33.333 / Rp33.333 bila pool itu adalah pembayaran di atas DP. Gateway Fee per transaksi dicatat; PAY-01/OI-33 (DISETUJUI PROJECT OWNER (Ari) 4 Des 2026): fee_share per Child Booking hanya atribut rekonsiliasi, dan net principal pool (`gross - fee`, dipotong sekali) yang dialokasikan — fee_share TIDAK dikurangkan lagi dari nilai netto. |
| --- |

## 5.4 Reschedule

- Self-service hanya jika permintaan >=24 jam sebelum sesi; jika <24 jam, perlu Manager approval. Maksimal satu reschedule per Child Booking, termasuk yang di-approve Manager.

- Validasi slot, studio, equipment dan durasi baru. Jadwal lama tidak dilepas sampai reschedule sukses (atomic transition). Jadwal terbaru menjadi acuan cancellation window.

- Jika lebih mahal, selisih dibayar sebelum jadwal baru dikunci. Jika lebih murah, selisih diterbitkan sebagai Store Credit 60 hari.

- Reschedule pada Order lunas diperbolehkan. Reschedule saat DP belum lunas diperbolehkan selama original 30-minute timer masih aktif. Timer tidak di-reset.

- Jika DP outstanding dan harga baru lebih tinggi, outstanding DP + price difference dapat dibayar dalam satu transaksi. Pembayaran harus diverifikasi sebelum jadwal baru dikunci dan tetap tunduk pada original deadline.

## 5.5 Session, checkout dan compensation

- Customer mengajukan QR check-in. Staff memeriksa identitas, booking dan pembayaran; akses baru diberikan setelah validasi Staff.

- Waktu sesi mengikuti jadwal (bukan actual check-in). Late arrival tidak menggeser jam selesai. Grace period ditentukan Manager; Staff menandai LATE/NO_SHOW setelah menghubungi Customer.

- Overtime/extra equipment request dicek oleh Staff terhadap availability dan buffer, dihitung biayanya, disetujui/ditolak, dan ditambahkan ke Order.

- Staff mencatat equipment sebelum/sesudah, mengumpulkan bukti kondisi, dan memperbarui return status. Damage dispute ditinjau Manager.

- Checkout hanya selesai ketika waktu sesi berakhir, studio/equipment diperiksa, semua biaya tambahan/kompensasi ditetapkan dan dibayar, lalu Staff menyelesaikan checkout. Jika kewajiban kompensasi belum dibayar, status tetap CHECKOUT_PENDING.

# 6. Non-Functional Requirements

| **ID** | **Kategori** | **Persyaratan/target** | **Referensi** | Fase |
| --- | --- | --- | --- | --- |
| NFR-SEC-01 | Defense-in-Depth | Defense-in-Depth non-MFA: encrypted communication, secure password hashing, RBAC/least privilege, brute-force protection, input validation dan secret management. MFA tidak menjadi bagian dari baseline Fase A-C; lihat NFR-SEC-01a sebagai ketentuan Fase D yang disetujui 4 Des 2026 (1.271/OI-34). | 1.178 | A (cross-cutting) |
| NFR-SEC-01a | Multi-Factor Authentication | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.271/OI-34): MFA diwajibkan untuk akun SUPER_ADMIN dan MANAGER serta step-up authentication untuk perubahan permission kritis. Selama Fase A-C, risiko diterima dengan perlindungan berupa password policy, brute-force protection, dan Audit Log. | 1.271 | D - DISETUJUI 4 Des 2026 (OI-34) |
| NFR-SEC-02 | Encryption at Rest | Data sensitif database dan file storage dienkripsi saat tersimpan; key dikelola terpisah; backup terlindungi. | 1.179 | D |
| NFR-SEC-03 | Security Testing | Setiap release menjalani vulnerability scanning, authentication/authorization, input validation dan RBAC tests. Penetration test berkala dan sebelum major release. Vulnerability scanning di CI Fase A; penetration test tetap Fase D. | 1.214 | A (cross-cutting; pen test Fase D) |
| NFR-OPS-01 | Backup | Backup otomatis terjadwal, salinan dilindungi, prosedur pemulihan dan restore testing berkala. | 1.180 | D |
| NFR-OPS-02 | Recovery | RPO maksimal 1 jam; RTO maksimal 4 jam. | 1.181 | D |
| NFR-AVL-01 | Availability | Target uptime 99,5%, planned maintenance yang diumumkan dikecualikan. | 1.185 | D |
| NFR-AVL-02 | Graceful Degradation | Bagian yang tidak terdampak tetap berjalan bila aman; fitur terganggu diberi status unavailable; operasi yang membutuhkan layanan unavailable harus diblokir. | 1.182 | D |
| NFR-PERF-01 | Performance | Operasi umum maksimal 3 detik; operasi kompleks maksimal 5 detik pada kondisi normal. Pengukuran baseline dilakukan pada A10; target produksi/skala besar tetap mengikuti fase hardening. | 1.183 | A |
| NFR-PERF-02 | Capacity | Target hingga 100 concurrent users; response-time targets divalidasi bersama lewat realistic Load Testing dan Stress Testing. | 1.184, 1.213 | D |
| NFR-MON-01 | Monitoring | Monitor API, database, server/resource, response time, error, failure dan anomali; kirim alert otomatis ke pihak teknis berwenang. | 1.186 | D |
| NFR-SCALE-01 | Scalability | Arsitektur dapat meningkatkan kapasitas server/database tanpa redesign menyeluruh; tidak wajib overprovision sejak awal. | 1.187 | D |
| NFR-UX-01 | Responsive | Antarmuka mendukung Desktop, Tablet dan Smartphone. | 1.188 | A |
| NFR-COMP-01 | Browser | Browser modern yang masih menerima security update: Chrome, Edge, Firefox dan Safari; versi minor/test matrix TBD. | 1.189 | A |
| NFR-A11Y-01 | Accessibility | Keyboard navigation, contrast memadai, label form jelas, focus indicator terlihat, pesan error mudah dipahami. WCAG 2.2 AA penuh tidak dipilih sebagai baseline wajib. | 1.190 | A |
| NFR-I18N-01 | Language | Bahasa Indonesia sebagai default/utama; Bahasa Inggris tersedia sebagai pilihan UI. Cakupan email, PDF dan template TBD. | 1.191 | A |
| NFR-PRIV-01 | Privacy by Design | Data minimization, need-to-know access, protection dan customer data lifecycle dengan legal/operational retention. | 1.192-1.193 | A |
| NFR-PRIV-02 | Data Breach | Deteksi, klasifikasi, investigasi, containment, evidence, alert dan notifikasi sesuai hukum yang berlaku. | 1.194-1.195 | D |
| NFR-MAINT-01 | Maintainability | Modular architecture, technical docs, automated tests, coding standards, version control dan controlled deployment. | 1.196 | A |
| NFR-DATA-01 | Data Integrity | Database transactions, constraints, validation, concurrency control dan idempotency mencegah data inconsistency, double booking dan duplicate transactions. | 1.197 | A (cross-cutting) |
| NFR-API-01 | API Architecture | Format request/response konsisten, dokumentasi, validation, versioning dan consistent error handling. | 1.198 | A (cross-cutting) |
| NFR-QA-01 | Quality Gates | Setiap perubahan harus lulus automated tests, code quality dan build validation sebelum merge/deploy. | 1.199 | A |
| NFR-REL-01 | Release Management | Environment Development, Staging, Production; release diuji dan disetujui sebelum Production; rollback tersedia. Development/staging/CI Fase A; rilis produksi Fase D. | 1.200 | A (dev/staging/CI; production release D) |
| NFR-OPS-03 | Maintenance | Planned maintenance dijadwalkan, diumumkan, estimasi durasi diberikan, history dicatat; emergency maintenance dapat dilakukan untuk security/recovery. | 1.201 | D |
| NFR-DATA-02 | Operational Retention | Data operasional selain Audit Log mengikuti policy per kategori, business need dan legal obligation. | 1.202 | D |
| NFR-DATA-03 | Automated Lifecycle | Archive/delete otomatis hanya setelah memeriksa legal hold dan kebutuhan. Aktivitas dicatat dalam permanent Audit Log. | 1.203 | D |
| NFR-DATA-04 | Archival/Anonymization | Data inactive yang harus dipertahankan masuk restricted archive; PII yang tidak diperlukan dapat dianonimkan tanpa merusak bukti/record wajib. | 1.204 | D |
| NFR-DATA-05 | Restoration | Archive restoration berdasarkan permission; investigasi read-only, kebutuhan operasi dapat dikembalikan aktif setelah validasi/otorisasi; archive asli tetap dipertahankan. | 1.205-1.206 | D |
| NFR-INT-01 | Third-party resilience | Timeout, retry, idempotency, provider status verification dan recovery. Unknown transaction outcome tidak boleh diperlakukan sukses/gagal sebelum verifikasi. | 1.207 | A (cross-cutting) |
| NFR-LOG-01 | Technical logs | Structured centralized searchable logs; policy retention; RBAC/masking; access tracking; severity DEBUG/INFO/WARNING/ERROR/CRITICAL; CRITICAL alerts. Baseline structured log dan correlation ID Fase A; retensi/alerting lanjutan Fase D. | 1.208-1.212 | A (baseline structured logging; advanced retention/alerts D) |
| NFR-LEGAL-01 | Regulatory compliance | Desain/operasi mengikuti regulasi Indonesia yang relevan (PDP, transaksi elektronik, perlindungan konsumen, record retention); review berkelanjutan. | 1.215-1.216 | D |
| NFR-PORT-01 | Environment portability | Aplikasi dapat berjalan di lingkungan hosting kompatibel tanpa perubahan besar source; config/env vars/database connection terpisah. | 1.217 | A |

Target uptime 99,5% serta RPO/RTO berlaku untuk lingkungan produksi. Pada fase PKL, target divalidasi di staging dan melalui restore drill.

# 7. Data Requirements dan Auditability

## 7.1 Entitas konseptual

Daftar berikut merupakan entitas konseptual untuk Stage 2, bukan skema tabel final.

| **Entitas** | **Data/tujuan utama** |
| --- | --- |
| User / Customer Profile | Identitas, status akun, nama, email, phone, verifikasi, preference bahasa. |
| Role / Permission / Role Version | Built-in/custom role, permission grants, assignments, version history, active version pointer, archive status, approvals. |
| Role Change Request / Approval | Requestor, justification, target changes, full impact, approver slots, decisions, revisions, expiry, execution attempts. |
| Studio / Studio Hours / Studio Block | Profil studio, tarif, jadwal operasional, built-in facilities, availability block dan alasan. |
| Equipment / Inventory / Equipment Block | Item catalog, global quantity, kondisi, metode tarif, unit blocked/maintenance dan overlapping reservations. |
| Order / Child Booking | Order-level settlement, child studio booking, jadwal, durasi, status, cancellation/reschedule history. |
| Price Snapshot / Charge Line | Snapshot studio, equipment, tax, service fee, Gateway fee, price difference, currency rounding. |
| Payment Transaction / Refund | Payment attempt, provider ID, initiation/deadline, status, processed amount, fee, idempotency key, reconciliation/refund. |
| Store Credit Grant / Ledger Entry | Grant, source, amount, balance, expiry, use, reversal/expiry and FEFO allocation. |
| Session / Check-in / Checkout | QR request, Staff validation, session schedule, late/no-show, studio inspection, checkout status. |
| Equipment Handover / Inspection / Damage Case | Pre/post condition, quantities, timestamps, photos/checklists, disputes, decisions and compensation. |
| Notification / Delivery Attempt | Event, recipient, channel, priority, status, read/archive state, retry/fallback history. |
| Audit Event / Technical Log / Security Incident | Append-only audit, hash-chain metadata, technical logs, integrity checks and incident records. |
| Report Definition / Schedule / KPI | Standard KPI selection, filters, schedule, recipient, secure dashboard link and export. |

## 7.2 Prinsip historisasi

- Payment, refund, Store Credit, fee, allocation dan settlement harus direkonsiliasi tanpa mengubah transaksi historis secara diam-diam.

- Price Snapshot lama dipertahankan ketika reschedule atau perubahan harga terjadi; snapshot baru menjadi referensi jadwal baru.

- Audit Log tidak boleh diedit/dihapus. Koreksi dilakukan sebagai event baru yang merujuk record asal.

- Data deletion/anonymization tidak boleh melanggar legal hold, record yang wajib disimpan atau keterkaitan Audit Log.

- Role version history mempertahankan konfigurasi lama; berpindah active version melalui rollback tidak membuat versi baru kecuali konfigurasi aktual berubah.

## 7.3 Status operasional yang teridentifikasi

Istilah status berikut muncul dalam Decision Log dan digunakan sebagai referensi kebutuhan. Daftar enum final, transisi yang sah, dan pemetaan Order vs Child Booking vs Payment harus difinalisasi pada desain state machine Stage 2.

| **Area** | **Status/Reason yang muncul** | **Catatan** |
| --- | --- | --- |
| Booking/Order | PENDING_PAYMENT, CONFIRMED, PENDING_CHECK_IN, LATE, NO_SHOW, CHECKOUT_PENDING, CANCELLED, EXPIRED | Perlu state machine final untuk Order dan Child Booking. |
| Payment | PENDING, SUCCESS/PAID, FAILED, EXPIRED, PENDING/UNKNOWN | Perlu pemetaan provider status dan internal status. PROPOSED: status EXPIRED tercantum di SRS tetapi belum dipetakan di DDD; tambahkan pemetaan EXPIRED pada model data saat review Backend/QA. |
| Cancellation reason | UNPAID_AT_CHECK_IN; PAYMENT_TIMEOUT (PROPOSED) | UNPAID_AT_CHECK_IN adalah reason khusus gagal melunasi di check-in. PROPOSED: PAYMENT_TIMEOUT untuk timeout pembayaran; belum final, menunggu review Backend/QA. |
| Role change request | PENDING, REVISION, APPROVED, REJECTED, CANCELLED, EXPIRED, RETRY_EXHAUSTED | Status mencerminkan alur approval dan retry. |
| Equipment / archive | ACTIVE, BLOCKED, MAINTENANCE, ARCHIVED | Status/detail final dapat disempurnakan dalam model data. |

# 8. Integrasi Eksternal

| **Integrasi** | **Kebutuhan** | **Validasi sebelum implementasi** |
| --- | --- | --- |
| Payment Gateway | Create payment, webhook/status inquiry, idempotency, fee, refund dan settlement/reconciliation. | Provider harus mendukung status lookup, transaksi/refund API, idempotency atau mekanisme pengganti. Validasi pass-through fee, metode pembayaran, SLA, refund dan settlement. |
| Email Service | Verifikasi email, reset link/OTP, invitation, notification, report links. | Template, deliverability, expiry token 5 menit, rate limit, bounce/retry. |
| WhatsApp Service | Kanal tambahan untuk event penting berdasarkan konfigurasi Manager. | Ketersediaan provider, template approval, opt-in, biaya, delivery status dan fallback. |
| QR/Camera/Scanner | Mendukung QR Check-in Request dan proses operasional yang dipilih. | Tentukan format/token, anti-replay, expiry, device flow dan audit. |
| File/Object Storage | Foto/checklist kerusakan, bukti dan dokumen. | Encryption at rest, access control, retention, legal hold dan backup. |

# 9. Acceptance Criteria Awal

Kriteria berikut menjadi acceptance test awal untuk memvalidasi business rules lintas modul. QA dapat menurunkannya menjadi test case terperinci pada Stage 2.

| **ID** | **Kriteria penerimaan** |
| --- | --- |
| AC-01 | Untuk self-service, Customer tidak dapat membuat booking tanpa akun terverifikasi dan login. Untuk assisted booking, Staff/Manager dengan permission yang sesuai dapat menyelesaikan booking saat akun Customer masih PENDING_VERIFICATION; login Customer menunggu verifikasi email. Verifikasi email Customer yang berhasil mengaktifkan akun secara atomik ke `ACTIVE` (PO 6 Des 2026; lihat FR-AUTH-02); login Customer mensyaratkan akun `ACTIVE`, `emailVerifiedAt` terisi, dan password sudah ditetapkan. Customer dan Staff/Manager menggunakan availability validation yang sama. |
| AC-02 | Booking berada dalam jam operasional, tidak melewati jam tutup, memiliki start time minimal 2 jam setelah pemesanan, durasi minimal 1 jam dalam kelipatan jam penuh, dan buffer 2 jam diterapkan pada studio yang sama. Staff tidak boleh mengesampingkan minimum advance booking 2 jam untuk walk-in. |
| AC-03 | Dikonfirmasi Product Owner: dua Child Booking untuk studio yang sama diterima jika jadwal tidak overlap termasuk buffer 2 jam; ditolak jika jadwal atau buffer saling overlap. Dua studio berbeda dapat dipesan bersamaan jika equipment global mencukupi. |
| AC-04 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.267): DP dihitung per Child Booking; alokasi DP langsung mengikuti kewajiban masing-masing child. Seluruh total DP Order harus terpenuhi melalui satu checkout sebelum child mana pun CONFIRMED; jika pool di bawah total DP saat deadline, tidak ada child yang dikonfirmasi. Pembayaran di atas total DP dialokasikan proporsional sesuai BR-PAY-09. Store Credit penuh pada DP menghasilkan transaksi internal STORE_CREDIT SUCCESS tanpa Gateway (detail teknis K9 tetap PROPOSED untuk review Backend/QA); penerapan Store Credit hanya FASE B menurut PAY-06 yang disetujui 4 Des 2026. |
| AC-05 | Dikonfirmasi Product Owner: saat Order disubmit dan menjadi PENDING_PAYMENT, resource hold, timer DP 30 menit dan transaksi pembayaran pertama dimulai/dibuat bersamaan. Maksimal satu Order PENDING_PAYMENT aktif per Customer. Jika DP tidak berhasil dibayar sampai 30 menit dan tidak ada unresolved provider status, Order cancelled dan slot dilepas. 1.269 (DISETUJUI PROJECT OWNER (Ari) 4 Des 2026): internal transaction CREATED saat submit tidak memenuhi syarat timely; provider reference dan provider_initiated_at harus tercatat sebelum DP deadline. |
| AC-06 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.269/1.270): grace maksimum 15 menit hanya diberikan bila provider_initiated_at tercatat sebelum dp_deadline_at dan status Gateway PENDING/UNKNOWN pada deadline. Jika tidak ada provider acceptance sebelum deadline, hold dilepas saat deadline tanpa grace. Jika masih unresolved setelah grace, hold dilepas; bila success baru diterima sesudah release, **DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (NEW-C-02/1.270):** PaymentTransaction tetap SUCCESS dan refund case ditandai `MANUAL_ACTION_REQUIRED` untuk manual follow-up Fase A, tanpa auto-confirm atau double-book. Refund otomatis/retry tetap Fase B. |
| AC-07 | Refund retry bersifat idempotent; permanent rejection/retry exhausted dieskalasikan dan tidak menghasilkan refund ganda. |
| AC-08 | Order Multi-Studio memakai satu settlement deadline dari Child Booking aktif paling awal; cancellation/reschedule child paling awal memperbarui deadline dan reminders. |
| AC-09 | Partial cancellation hanya mengubah Child Booking yang dipilih; full cancellation seluruh Child Booking menjadikan Order CANCELLED. |
| AC-10 | Dikonfirmasi Product Owner: cancellation 24 jam atau lebih sebelum sesi mengubah seluruh pembayaran yang sudah diterima (DP dan pembayaran tambahan), dikurangi Gateway Fee, menjadi Store Credit. Cancellation kurang dari 24 jam membuat DP hangus dan pembayaran tambahan di atas DP menjadi Store Credit. Uji pembayaran tambahan di atas DP pada cancellation >=24 jam: seluruh pembayaran diterima selain Gateway Fee menjadi Store Credit. Tepat 24:00:00 masuk kategori 24 jam atau lebih; 23:59:59 masuk kategori kurang dari 24 jam. Gateway Fee tidak dikembalikan; acuan adalah jadwal terbaru yang dikonfirmasi dalam timezone Asia/Jakarta (WIB). **DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (PAY-01/OI-33):** "dikurangi Gateway Fee" adalah pemotongan tunggal saat pembentukan net principal pool (`gross - fee`); Store Credit per Child Booking = net principal allocated (sudah netto), `fee_share` rekonsiliasi saja dan tidak dikurangkan ulang. |
| AC-11 | Reschedule self-service >=24h, <24h memerlukan approval, maksimal satu kali per Child Booking, dan tidak me-reset DP timer. |
| AC-12 | Higher price reschedule memerlukan payment; jika DP outstanding, DP + delta dapat dibayar satu transaksi sebelum original deadline; lower price menghasilkan Store Credit 60 hari. |
| AC-13 | Equipment PER_BOOKING dihitung per unit per booking; quantity allocation tidak melebihi stok global available. |
| AC-14 | Staff harus memvalidasi QR Check-in, identity, booking dan payment sebelum memberi akses; sesi tetap mengikuti schedule. |
| AC-15 | Checkout tidak selesai sampai pemeriksaan studio/equipment dan semua additional/compensation payment diselesaikan. |
| AC-16 | Jika kompensasi terkonfirmasi belum dibayar, booking tetap CHECKOUT_PENDING; pembayaran kompensasi via QRIS/EDC/Cash tercatat pada Order. |
| AC-17 | Role permission change berlaku langsung; cache invalidation membatasi akses segera setelah permission dicabut. |
| AC-18 | Critical Permission change tidak diterapkan sebelum approval yang diwajibkan; request expired/rejected/cancelled tidak mengubah konfigurasi. |
| AC-19 | Custom Role tidak dapat diarsipkan sebelum seluruh user reassigned; Full Impact Preview tersedia; archive bukan hard delete. |
| AC-20 | Restore Custom Role memvalidasi permission dan memproses user independently dengan Full Impact Based Restoration. |
| AC-21 | Audit Log immutable, permanent, append-only, searchable/exportable bagi pemilik permission, dan akses Audit Log sendiri diaudit. |
| AC-22 | Audit Log integrity failure memicu Security Incident; critical operations ditahan sampai investigasi, re-verification dan independent approval selesai. |
| AC-23 | Technical Logs terstruktur, centralized, RBAC-protected dan sensitive data masked; CRITICAL logs memicu alert. |
| AC-24 | Performance target 100 concurrent users dengan common operation <=3s dan complex <=5s diuji secara terpadu pada workload realistis. |
| AC-25 | Restore testing menunjukkan target RPO <=1 jam dan RTO <=4 jam. |
| AC-26 | DP dan alokasi diuji terpisah. 1.267 (DISETUJUI PROJECT OWNER (Ari) 4 Des 2026): Child A bernilai Rp100.000 dan Child B Rp400.000, masing-masing DP fixed Rp50.000 - alokasi tahap DP harus Rp50.000/Rp50.000 dan tidak proporsional. Jika pembayaran melebihi total DP, hanya bagian ABOVE_DP dialokasikan proporsional sesuai BR-PAY-09; contoh pool ABOVE_DP Rp100.000 untuk 3 child bernilai sama menghasilkan Rp33.334/Rp33.333/Rp33.333. Jumlah setiap tahap alokasi harus tepat sama dengan pool tahap tersebut. |

# 10. Open Items dan Pembagian Stage

Open Item bukan keputusan yang boleh diisi dengan asumsi. Setiap item diberi tahapan penyelesaian sehingga tim dapat membedakan kebutuhan bisnis yang telah final dari detail implementasi.

DISETUJUI PROJECT OWNER (Ari) 4 Des 2026. Pembagian Fase A-D pada keputusan 1.261 adalah prioritas implementasi yang disetujui, bukan perubahan scope. Fase A mencakup authentication dasar, RBAC dasar (FR-RBAC-01 sampai FR-RBAC-07), Studio, Equipment, Availability, Booking/Order, DP melalui Payment Gateway mode sandbox, Landing Page, serta FR-PAY-03/04 dan deteksi late success pada FR-PAY-05 sesuai 1.270 yang disetujui 4 Des 2026. Fase B mencakup Store Credit, cancellation, reschedule, refund otomatis dan retry (FR-PAY-05 bagian refund otomatis dan FR-PAY-06), serta edge case lanjutan yang tidak ditarik ke Fase A. Fase C mencakup operasional hari-H: check-in, session, overtime, equipment handover, damage, dispute, dan checkout. Fase D mencakup RBAC lanjutan (FR-RBAC-08 sampai FR-RBAC-24), MFA untuk Super Admin/Manager dan step-up perubahan permission kritis (1.271, disetujui 4 Des 2026), notifikasi lanjutan, laporan, Audit Log hash-chain, security incident, penetration testing, dan hardening NFR operasional produksi. NFR cross-cutting berlaku sejak Fase A. Sesuai tabel NFR §6, yang menjadi target Fase D adalah NFR-SEC-02 (encryption at rest), NFR-OPS-01/02 (backup dan recovery/DR), NFR-MON-01 (monitoring), NFR-PRIV-02 dan NFR-LEGAL-01 (privacy/legal), NFR-SCALE-01 (scalability), serta penetration test pada NFR-SEC-03; NFR lain tetap cross-cutting/target Fase A. Aturan sementara RBAC kritis pada FR-RBAC-07 tetap berlaku Fase A-C sampai workflow FR-RBAC-08 sampai FR-RBAC-16 menggantikannya. Job scheduler awal untuk DP deadline, grace expiry, payment reconciliation, dan email retry adalah rancangan teknis PROPOSED. Fase dan scope baru telah DISETUJUI PROJECT OWNER (Ari) 4 Des 2026; tidak ada lagi penungguan persetujuan business rule. **DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (PAY-06):** Store Credit hanya **FASE B**; Fase A tidak menerapkan Store Credit untuk DP maupun konfirmasi, meskipun field penanda dapat diekspos API. **DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (NEW-C-02/1.270):** `REFUND_REQUIRED` bukan status PaymentTransaction; late success memakai refund case `MANUAL_ACTION_REQUIRED` di Fase A.

DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.271/OI-34) - risiko MFA ditunda hingga Fase D: selama Fase A-C, perlindungan akun SUPER_ADMIN/MANAGER mengandalkan password policy, brute-force protection dan Audit Log. MFA serta step-up critical permission ditetapkan pada Fase D (NFR-SEC-01a/OI-34) oleh persetujuan Project Owner (Ari) 4 Des 2026; detail teknis tetap melalui review Security/Backend.

| **ID** | **Item yang belum ditetapkan** | Status / Stage / owner |
| --- | --- | --- |
| OI-01 | Nilai DP aktual (nominal/persentase), nilai default, minimum/maksimum, serta apakah konfigurasi berlaku global atau per studio. DP fixed amount per Child Booking telah dikonfirmasi PO (OI-06 ditutup). Test-only configuration K14 (DISETUJUI PROJECT OWNER (Ari) 4 Des 2026): fixed Rp50.000 per Child Booking khusus automated/sandbox testing; bukan nilai bisnis dan tidak boleh dipakai sebagai DP produksi. Nilai DP bisnis aktual masih TBD oleh PO/Finance sebelum staging. | Stage 2 / Product Owner + Finance |
| OI-02 | Tarif studio, weekday/weekend/holiday pricing, jadwal tarif, rounding dan price catalogue final. | Stage 2 / Manager + Finance |
| OI-03 | Payment Gateway provider, metode pembayaran, webhook contract, inquiry/refund API, retry/backoff dan SLA provider. | Stage 2 / Backend + Finance |
| OI-04 | Validasi legal/provider atas pass-through Gateway Fee kepada Customer, termasuk metode yang tidak mengizinkan surcharge. Persetujuan Project Owner (Ari) 4 Des 2026: validasi wajib dilakukan sebelum peluncuran; item tetap OPEN sampai validasi selesai. | Pre-launch / Product Owner + Legal/Finance - OPEN |
| OI-05 | Tax dan service fee yang berlaku: kategori, rate source, calculation/rounding, dan bukti kepatuhan. Persetujuan Project Owner (Ari) 4 Des 2026: validasi legal/finance wajib sebelum peluncuran; item tetap OPEN sampai validasi selesai. | Pre-launch / Finance + Legal - OPEN |
| OI-06 | Ditutup berdasarkan jawaban Product Owner 3 Desember 2026: DP fixed amount berlaku per Child Booking, bukan per Order. Total DP Order merupakan penjumlahan DP Child Booking. | Ditutup / Product Owner + Backend + Finance / 3 Des 2026 |
| OI-07 | Ditutup berdasarkan jawaban Product Owner 3 Desember 2026: tier >48 jam dan 24-48 jam memang sengaja digabung ke kategori 24 jam atau lebih; kategori kurang dari 24 jam tetap terpisah. | Ditutup / Product Owner / 3 Des 2026 |
| OI-08 | Definisi state machine final terpisah untuk Order, Child Booking, Payment, Refund, Session, Checkout dan Role Request. | Stage 2 / Backend + QA |
| OI-09 | Sebagian ditutup berdasarkan jawaban Product Owner 3 Desember 2026: timezone ID operasional VMS adalah Asia/Jakarta (WIB). Kebijakan teknis penyimpanan, serialisasi, konversi, dan penampilan waktu masih harus dirinci pada desain Stage 2. | Sebagian ditutup / Stage 2 - Product Owner + Backend |
| OI-10 | Late arrival Grace Period aktual; sekarang diputuskan configurable oleh Manager. | Stage 2 / Operations |
| OI-11 | Store Credit grant rules untuk expiry notification, correction/reversal, failed payment, and account closure. | Stage 2 / Finance + Backend |
| OI-12 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (OI-12/SEC-05): kode permission atomik disetujui; pemetaan endpoint tetap review teknis Backend/Security. RBAC permission catalogue, effective roles matrix, critical list extensibility, approver Role configuration dan approval count setup. | Stage 2 / Security + Product Owner - disetujui 4 Des 2026 |
| OI-13 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026: batas operasional Manager/Staff disetujui sebagai prinsip; matriks permission detail tetap review teknis Backend/Operations. Manager/Staff operational permission boundaries: siapa boleh edit/cancel booking, override, manage refunds dan exceptions. | Stage 2 / Product Owner + Operations - disetujui 4 Des 2026 |
| OI-14 | Invitation token 5-minute usability risk; email delivery retry/resend throttling/rate limits. | Stage 2 / Security + Backend |
| OI-15 | Notification event catalogue, mandatory channels, Email/WhatsApp provider, templates, retries, preference UI, schedule frequencies. | Stage 2 / Product Owner + Frontend |
| OI-16 | Report KPI formulas and report catalogue, scheduled frequency options and file generation retention. | Stage 2 / Product Owner + QA |
| OI-17 | Audit hash algorithm, key custody, protected checkpoints, verification cadence, alert recipient and incident playbook. | Stage 2 / Security Architecture |
| OI-18 | Backup schedule/frequency, PITR, off-site copy, retention, restore drills and RPO/RTO evidence. | Stage 2 / Infrastructure |
| OI-19 | Performance measurement percentile (p95/p99), request mix, dataset, test duration, stress/failure thresholds. | Stage 2 / QA |
| OI-20 | Uptime formula, monitoring probes, maintenance exclusion rules, measurement window. | Stage 2 / Operations |
| OI-21 | Exact data retention periods per operational-data and technical-log category; legal hold process; deletion/anonymization approvals. | Legal review + Stage 2 |
| OI-22 | Indonesian legal compliance mapping and breach notification deadlines/recipient responsibilities. | Pre-launch / Legal |
| OI-23 | Language coverage beyond UI: email, WhatsApp, invoices, PDFs, exports and user-generated content. | Stage 2 / UX + Content |
| OI-24 | Landing page content, images/assets, CMS responsibilities, SEO and public inquiry flow. | Stage 2 / Product + Frontend |
| OI-25 | Final API contract, endpoint list, validation schema, pagination, error response, API versioning strategy. | Stage 2 / Backend + Frontend |
| OI-26 | Final physical data model, transaction boundaries, idempotency, locking/concurrency. PROPOSED: studio memakai PostgreSQL exclusion constraint pada blocked time range; equipment memakai row lock berurutan dan perhitungan kuantitas overlap; partial unique index untuk satu PENDING_PAYMENT per Customer. Wajib spike prototype PostgreSQL/Prisma sebelum dianggap layak. | Stage 2 / Backend + QA |
| OI-27 | Ditutup: default granularity jam mulai adalah 15 menit; Manager tetap dapat mengatur granularity per studio. Product Owner memilih rekomendasi ini pada jawaban 3 Desember 2026. Nilai yang diizinkan {1,15,30,60} menit ditetapkan oleh persetujuan Project Owner (Ari) 4 Des 2026 (1.274). | Ditutup / Product Owner + Manager / 3 Des 2026; diperkuat 4 Des 2026 |
| OI-28 | Ditutup: maksimum 1 Order berstatus PENDING_PAYMENT aktif per Customer. Product Owner memilih rekomendasi ini pada jawaban 3 Desember 2026. | Ditutup / Product Owner / 3 Des 2026 |
| OI-29 | Ditutup berdasarkan jawaban Product Owner 3 Desember 2026: Staff tidak boleh mengecualikan minimum advance booking 2 jam untuk walk-in. | Ditutup / Product Owner / 3 Des 2026 |
| OI-30 | Ditutup berdasarkan jawaban Product Owner 3 Desember 2026: sisa pembulatan diberikan kepada Child Booking dengan nilai terbesar; jika sama, kepada jadwal paling awal. | Ditutup / Product Owner + Finance / 3 Des 2026 |
| OI-31 | Ditutup berdasarkan jawaban Product Owner 3 Desember 2026: untuk Fase A-C sebelum FR-RBAC-08 sampai 16 tersedia, perubahan permission kritis hanya boleh dilakukan Super Admin langsung, wajib dicatat dalam Audit Log, dan tanpa approval workflow. | Ditutup / Product Owner + Backend / 3 Des 2026 |
| OI-32 | Ditutup berdasarkan jawaban Product Owner 3 Desember 2026: pajak dan service fee tidak masuk nilai Child Booking untuk alokasi; nilai tetap subtotal studio + equipment dari Price Snapshot, Gateway Fee dikecualikan. Catatan: Project Owner (Ari) menyetujui 4 Des 2026 bahwa jawaban tertulis lengkap harus disusun ulang (OI-32/1.266); keputusan pengecualian pajak/service fee tetap berlaku dengan bukti tertulis menyusul. | Ditutup / Product Owner + Finance / 3 Des 2026 |
| OI-33 | DITUTUP / TERSELESAIKAN oleh persetujuan Project Owner (Ari) 4 Des 2026 (PAY-01/1.268). Model GROSS-TO-NET bersifat kanonik: `net_principal_amount = gross - fee`; net principal pool dipakai sekali untuk alokasi dan Store Credit; `fee_share` hanya rekonsiliasi per Child Booking dan tidak dipotong dua kali. | DITUTUP / Product Owner + Finance / 4 Des 2026 |
| OI-34 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.271): cakupan MFA akun SUPER_ADMIN/MANAGER dan step-up untuk critical permission change ditetapkan Fase D; risiko Fase A-C diterima. Detail teknis tetap review Security/Backend. | Stage 2 / Product Owner + Security - disetujui 4 Des 2026 |
| OI-35 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.272): tautan verifikasi email dan password setup assisted Customer berlaku 24 jam, sekali pakai, token disimpan sebagai hash. | Stage 2 / Security + Backend - disetujui 4 Des 2026 |
| OI-36 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.273): jam operasional versi awal tidak melewati tengah malam (opens_at < closes_at pada hari yang sama). | Stage 2 / Product Owner + Manager + Backend - disetujui 4 Des 2026 |
| OI-37 | Batas laju endpoint publik catalog/availability dan data yang boleh diekspos; nilai rate limit ditentukan Backend saat implementasi. | Stage 2 / Backend + Security |
| OI-38 | Pemisahan nama fisik tabel sessions operasional dan auth_sessions untuk autentikasi; perlu konfirmasi naming agar tidak terjadi benturan entitas. | Stage 2 / Backend |
| OI-39 | DITUTUP / TERSELESAIKAN oleh persetujuan Project Owner (Ari) 4 Des 2026. Atribusi interim DP deterministik di Order level kanonik: Child Booking dengan start time paling awal, tie-break ID Child Booking stabil, memenuhi kewajiban DP satu per satu; tidak ada Child Booking CONFIRMED sebelum total DP Order penuh. Pada deadline/grace expiry dengan DP belum lengkap: Order tidak dikonfirmasi, slot dilepas, dana dikembalikan ke tender asal dikurangi Gateway Fee non-refundable (Fase A = antrean aksi manual; Fase B dapat mengotomatisasi per provider). | DITUTUP / Product Owner + Finance + Backend / 4 Des 2026 |
| OI-40 | DITUTUP / TERSELESAIKAN oleh persetujuan Project Owner (Ari) 4 Des 2026 (OI-40/API-15). Store Credit FASE B SAJA: diterapkan secara atomik pada submit Order Fase B sebelum quote/initiate sisa Gateway; jika menutup DP penuh, transaksi internal `STORE_CREDIT` SUCCESS tanpa Gateway; field `storeCreditApplied` hanya pada response Fase B. | DITUTUP / Product Owner + Finance + Backend / 4 Des 2026 |

# 11. Traceability Decision Log

Daftar berikut menunjukkan rentang keputusan sumber yang membentuk requirement pada dokumen ini. Traceability per requirement ditulis pada tiap subsection Functional Requirement. Decision ID merujuk pada sumber percakapan/Decision Log; jika suatu nomor memiliki koreksi, versi terakhir yang dikonfirmasi menjadi sumber aktif.

| **Rentang keputusan** | **Kelompok kebutuhan** | **Status konsolidasi** |
| --- | --- | --- |
| Initial scope / 1.001-1.005 | Ruang lingkup modul, aktor, dua jalur booking, auto-confirm setelah DP, Payment Gateway. | Diintegrasikan dari pesan awal dan awal lampiran pertama. |
| 1.006-1.024 | DP configuration/timeout, cancellation, reschedule awal, Store Credit, settlement dan fail-to-pay. | Diintegrasikan; keputusan lebih baru 1.218-1.253 mengubah/menambah detail. |
| 1.025-1.042 | Flexible hourly scheduling, duration, dynamic start time, advance notice, jam operasional, buffer, blocking, equipment dan built-in facilities. | Diintegrasikan. |
| 1.043-1.052 | Multi-Studio Order, independent schedules, partial/full cancellation, DP and Store Credit allocation, unified settlement. | Diintegrasikan; alokasi dan edge case diperluas 1.232-1.238. |
| 1.053-1.065 | Customer registration, email verification, password recovery, internal invite, deactivation/reactivation. | Diintegrasikan. |
| 1.066-1.127 | RBAC, multiple role, critical permission workflow, custom role reassignment/archive/restore, version history and rollback. | Diintegrasikan termasuk koreksi versioning/rollback dan full impact restoration. |
| 1.128-1.138 | Staff workflow, customer self-service request, check-in, late/no-show, overtime, equipment handling, damage/dispute, strict compensation settlement. | Diintegrasikan. |
| 1.139-1.149 | Hybrid notifications, configurable channels, role/context recipients, event coverage, delivery priority, persistent notification center, preferences. | Diintegrasikan. |
| 1.150-1.161 | Full reports, role dashboards, scheduled reports, distribution, realtime data, fixed layouts, KPI, timezone and drill-down. | Diintegrasikan. |
| 1.162-1.177 | Comprehensive immutable Audit Log, integrity/hash chain, access tracking, verification, security incident and independent recovery approval. | Diintegrasikan. |
| 1.178-1.217 | NFR: security, encryption, backup/DR, performance, availability, monitoring, scalability, device/browser, accessibility, bilingual, privacy, maintainability, data integrity, API, QA, release, lifecycle, logs, legal compliance, portability. | Diintegrasikan; implementation parameters ditandai OI. |
| 1.218-1.253 | Payment timeout edge cases, Store Credit/cancellation/fee behavior, Multi-Studio settlement, pricing snapshot, partial/full cancellation, reschedule, late success refund, combined payment. | Diintegrasikan sebagai keputusan terbaru. |
| 1.254-1.259 | Walk-in assisted booking, cancellation tier, timer DP/resource hold, Child Booking pada studio sama, granularity jam mulai, dan alokasi rupiah integer. | Dikonfirmasi Product Owner pada 3 Desember 2026. |
| 1.260 | Target uptime, RPO/RTO, dan validasi target pada lingkungan produksi/staging. | Editorial, final. |
| 1.261 | Prioritas implementasi Fase A-D; tidak mengubah scope. | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026. |
| 1.262 | Pemetaan fase NFR cross-cutting dan target operasional produksi. | Editorial, final. |
| 1.263-1.266 | Aturan sementara RBAC kritis, verifikasi email assisted booking, cancellation payment treatment, dan nilai Child Booking untuk alokasi. | Dikonfirmasi Product Owner pada 3 Desember 2026. |
| 1.267 | Alokasi DP langsung per Child Booking; proportional allocation hanya untuk ABOVE_DP; tidak ada partial confirmation. | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026; temuan DB-01/SM-04. |
| 1.268 | Gateway Fee per transaksi dicatat; REKOMENDASI PAY-01/OI-33: model GROSS-TO-NET, net principal pool, fee_share rekonsiliasi saja (tidak dipotong dua kali). | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026; temuan DB-02; PAY-01/OI-33 ditutup. |
| 1.269 | Payment initiated hanya saat Gateway menerima metode dan mengembalikan provider reference; simpan provider_initiated_at. | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026; temuan SM-01. |
| 1.270 | FR-PAY-03/04 dan deteksi late success diprioritaskan ke Fase A; refund otomatis/retry tetap Fase B. | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026; temuan SM-02. |
| 1.271 | NFR MFA dipisah; MFA Super Admin/Manager dan step-up critical permission pada Fase D. | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026; temuan SEC-03. |
| 1.272 | Masa berlaku tautan verifikasi/password setup assisted Customer = 24 jam, sekali pakai, token hash (disetujui 4 Des 2026). | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026; temuan API-02. |
| 1.273 | Operating hours hari yang sama tidak melewati tengah malam. | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026; temuan DB-08. |
| 1.274 | Allowed start granularity ditetapkan sebagai set tertutup {1,15,30,60} menit. | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026; temuan DC-02. |

Open Item OI-38: penamaan tabel autentikasi dan sesi operasional perlu dibedakan secara eksplisit pada DDD agar tidak terjadi duplikasi nama fisik; owner Backend.

# 12. Kriteria Penutupan Stage 1 dan Persetujuan

## 12.1 Kriteria closure

- Decision Log awal sampai 1.274 telah terintegrasi dan dipetakan ke FR/NFR, Business Rules dan acceptance criteria.

- Konflik bisnis kritis sudah diselesaikan atau ditandai sebagai Open Item dengan owner dan target stage yang jelas.

- Functional Requirements memiliki aktor, deskripsi, business rules, alternate/error flow dan acceptance criteria yang memadai untuk desain teknis.

- Non-Functional Requirements memiliki target yang terukur atau secara eksplisit ditandai untuk pendalaman Stage 2.

- Traceability menghubungkan Decision Log, FR/NFR, modul, dan acceptance tests.

- Backend dan Frontend mengonfirmasi pemahaman yang sama terhadap alur dan aturan inti.

- Product Owner menyetujui SRS sebagai baseline; perubahan setelah persetujuan mengikuti change control.

### 12.1.1 Lampiran traceability - jumlah artefak

| **Jenis artefak** | **Jumlah authoritative** | **Catatan** |
| --- | --- | --- |
| Functional Requirements (FR) | 114 | Termasuk FR-BKG-01a (ID bersufiks). |
| Non-Functional Requirements (NFR) | 32 | Termasuk NFR-SEC-01a (ID bersufiks, 1.271 disetujui 4 Des 2026). |
| Business Rules (BR) | 48 | — |
| Acceptance Criteria (AC) | 26 | AC-26 terkait 1.267 (disetujui 4 Des 2026), bukan bukti 1.259. |
| Open Items (OI) | 40 | OI-01 sampai OI-40. |

Catatan: FR-BKG-01a dan NFR-SEC-01a adalah ID bersufiks yang masing-masing dihitung sebagai satu artefak; jangan dibaca sebagai duplikat atau induk tambahan.

## 12.2 Status saat ini

| Status Stage 1: CANDIDATE FOR CROSS-TEAM REVIEW. Decision Log sumber 1.001-1.274 telah dikonsolidasikan; jawaban Product Owner 3 Des 2026 terintegrasi; seluruh 21 rekomendasi Bagian A (1.261, 1.267-1.274, PAY-01/OI-33, OI-39, OI-40/API-15, PAY-06, OI-01, OI-04/05, OI-12/13, OI-32, RT-001/016/018/019) DISETUJUI PROJECT OWNER (Ari) 4 Des 2026. OI-33, OI-39 dan OI-40 dinyatakan DITUTUP/TERSELESAIKAN oleh persetujuan tersebut dengan aturan kanonik: net principal (`gross - fee`, dipotong sekali; `fee_share` rekonsiliasi saja), atribusi DP interim deterministik (start time paling awal, tie-break ID stabil) dengan refund pada timeout, dan Store Credit FASE B SAJA. Keputusan 1.254-1.266 tidak diubah. Stage 1 belum resmi ditutup sampai review konsistensi Backend/Frontend/QA dan persetujuan baseline SRS selesai; paket tetap belum disetujui sebagai baseline/belum baselined. |
| --- |

### 12.2.1 Persetujuan lintas tim

Konfirmasi berikut digunakan untuk mencatat bahwa setiap pemilik fungsi telah meninjau cakupan, aturan bisnis, dependensi dan Open Items. Stage 1 hanya ditutup setelah persetujuan Product Owner dan konfirmasi konsistensi dari tim terkait.

| **Peran** | **Nama** | **Persetujuan / tanggal** |
| --- | --- | --- |
| Product Owner | [TBD] | [Belum disetujui] |
| Backend Lead | [TBD] | [Belum disetujui] |
| Frontend Lead | [TBD] | [Belum disetujui] |
| QA / Test Lead | [TBD] | [Belum disetujui] |

## 12.3 Change control setelah baseline

Setelah SRS disetujui dan dibaseline, perubahan requirement harus diajukan sebagai change request yang mencantumkan alasan, decision impact, modul/FR/NFR terdampak, konsekuensi pada data/API/UI/testing, dan persetujuan Product Owner serta pemilik teknis terkait.

## 12.4 Konfirmasi Product Owner dan Status Penyelesaian

CATATAN BUKTI PERSETUJUAN PO - Dokumen jawaban Stage 1 mencatat jawaban pada kolom "Pilihan jawaban", sedangkan kolom "Jawaban Product Owner" kosong pada 18 baris. Baris 13 dan 14 berisi "Ikut rekomendasi kamu"; nilai 15 menit dan maksimum 1 Order tercatat di SRS sebagai rekomendasi yang diadopsi PO. Baris 18 terpotong pada teks jawaban. Disarankan konfirmasi tertulis PO yang mencantumkan nama dan tanggal. Dokumen jawaban asli tidak diubah. Pada 4 Des 2026, Project Owner (Ari) menyetujui seluruh 21 rekomendasi Bagian A; bukti persetujuan tercatat di Clarification Register dan baris di bawah diperbarui sesuai persetujuan tersebut. Nama PO/Finance lain tidak ditambahkan.

| ID keputusan / Open Item | Ringkasan dan status jawaban Product Owner | Bagian dokumen terdampak |
| --- | --- | --- |
| 1.254 | DIKONFIRMASI PO (3 Des 2026) - Staff/Manager dapat membuat akun Customer pada assisted booking. Booking boleh selesai saat PENDING_VERIFICATION; login menunggu verifikasi email; guest booking tidak didukung. | BR-BKG-02; FR-BKG-01a; FR-AUTH-01/02; Overview 5.3, 6.1 |
| 1.255 | DIKONFIRMASI PO (3 Des 2026) - Tier >48 jam dan 24-48 jam sengaja digabung ke kategori 24 jam atau lebih. Perlakuan seluruh pembayaran yang diterima pada kategori >=24 jam mengikuti aturan 1.255/1.265. | BR-CAN-02; FR-CAN-01; AC-10; Overview 8.1, 8.3 |
| 1.256 | DIKONFIRMASI PO (3 Des 2026) - Resource hold, timer DP 30 menit, dan transaksi pembayaran pertama dimulai/dibuat bersamaan saat Order disubmit menjadi PENDING_PAYMENT. | BR-PAY-04; FR-PAY-02; AC-05; Overview 7.2 |
| 1.257 | DIKONFIRMASI PO (3 Des 2026) - Studio sama boleh muncul pada beberapa Child Booking dalam satu Order selama jadwal tidak overlap termasuk buffer 2 jam. | BR-STU-07; FR-ORD-01; AC-03; Overview 7.1 |
| 1.258 | DIKONFIRMASI PO (3 Des 2026) - Granularity jam mulai ditetapkan per studio oleh Manager; default 15 menit mengikuti rekomendasi yang diadopsi PO. | BR-STU-02; FR-BKG-02; FR-STU-02; Overview 6.1 |
| 1.259 | DIKONFIRMASI PO (3 Des 2026) - Alokasi payment pool proporsional dengan rupiah integer; sisa pembulatan mengikuti aturan Child Booking terbesar lalu jadwal paling awal. Catatan bukti: AC-26 bukan bagian dari bukti terkonfirmasi 1.259; AC-26 mengacu pada 1.267 yang DISETUJUI PROJECT OWNER (Ari) 4 Des 2026. | BR-PAY-03/09; AC-26 (1.267 disetujui 4 Des 2026, bukan bukti 1.259); FR-PRICE-01; Overview 5.3, 8.3 |
| 1.263 | DIKONFIRMASI PO (3 Des 2026) - Pada Fase A-C, perubahan permission kritis hanya oleh Super Admin, dicatat Audit Log, tanpa approval workflow sampai FR-RBAC-08 s.d. 16 tersedia. | FR-RBAC-07; Section 10; Overview 5.2, 13 |
| 1.264 | DIKONFIRMASI PO (3 Des 2026) - Assisted booking dapat selesai saat email Customer belum terverifikasi; Customer menerima tautan verifikasi/password setup dan login setelah verifikasi. | BR-BKG-02; FR-AUTH-02; FR-PUB-02; FR-BKG-01a; Overview 5.3, 6.1 |
| 1.265 | DIKONFIRMASI PO (3 Des 2026) - Pembatalan >=24 jam mengubah seluruh pembayaran diterima dikurangi Gateway Fee menjadi Store Credit; <24 jam DP hangus dan pembayaran tambahan di atas DP menjadi Store Credit. | BR-CAN-02; FR-CAN-01; AC-10; Overview 8.1, 8.3 |
| 1.266 | DIKONFIRMASI PO (3 Des 2026) - Nilai Child Booking untuk alokasi adalah subtotal studio + equipment dari Price Snapshot; Gateway Fee, pajak, dan service fee tidak termasuk. | BR-PAY-09; FR-PRICE-01; box 5.3; Overview 8.3 |
| OI-06 | DITUTUP (3 Des 2026) - DP, termasuk fixed amount, dihitung per Child Booking. Total DP Order merupakan jumlah DP Child Booking. | BR-PAY-03; FR-ORD-02; AC-04; Overview 7.3 |
| OI-07 | DITUTUP (3 Des 2026) - Product Owner mengonfirmasi bahwa tier 48 jam memang sengaja digabung ke kategori 24 jam atau lebih. | BR-CAN-02; FR-CAN-01; Section 10; Overview 8.1, 8.3 |
| OI-09 | SEBAGIAN DITUTUP (3 Des 2026) - Timezone ID dikonfirmasi Asia/Jakarta (WIB). Detail teknis penyimpanan, serialisasi, dan penampilan waktu tetap dirancang pada Stage 2. | Section 10; BR/FR terkait waktu dan jadwal; Overview 13, 14 |
| OI-27 | DITUTUP (3 Des 2026) - Default granularity 15 menit; Manager dapat mengatur nilai per studio. Nilai 15 menit mengadopsi rekomendasi yang dipilih PO. | BR-STU-02; FR-STU-02; Overview 6.1 |
| OI-28 | DITUTUP (3 Des 2026) - Maksimum satu Order PENDING_PAYMENT aktif per Customer, berdasarkan rekomendasi yang dipilih PO. | BR-PAY-04; FR-PAY-02; Overview 7.2 |
| OI-29 | DITUTUP (3 Des 2026) - Staff tidak boleh mengesampingkan minimum advance booking 2 jam untuk walk-in. | FR-BKG-03; Overview 6.1 |
| OI-30 | DITUTUP (3 Des 2026) - Sisa pembulatan diberikan ke Child Booking bernilai terbesar; jika sama, jadwal paling awal. | BR-PAY-09; AC-26; box 5.3; Overview 8.3 |
| OI-31 | DITUTUP (3 Des 2026) - Aturan sementara perubahan permission kritis oleh Super Admin untuk Fase A-C disetujui PO. | FR-RBAC-07; Section 10; Overview 5.2, 13 |
| OI-32 | DITUTUP (3 Des 2026) - Pajak dan service fee dikecualikan dari nilai alokasi; basis tetap subtotal studio + equipment pada Price Snapshot. Jawaban tertulis lengkap disusun ulang sesuai persetujuan Project Owner (Ari) 4 Des 2026 (OI-32/1.266). | BR-PAY-09; FR-PRICE-01; Overview 8.3 |
| 1.261 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 - pembagian prioritas Fase A-D disetujui; bukan perubahan scope. | Section 10; Overview 13 |
| 1.267 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026. DP langsung per Child Booking; seluruh DP Order wajib terpenuhi sebelum child mana pun CONFIRMED; proportional hanya ABOVE_DP. | BR-PAY-03/09; FR-ORD-02; AC-04/26; DDD; State Model; API |
| 1.268 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026. Gateway Fee per transaksi dicatat; PAY-01/OI-33 (DISETUJUI PROJECT OWNER (Ari) 4 Des 2026): model GROSS-TO-NET, Store Credit >=24h = net principal teralokasi (fee sudah dipotong sekali saat pembentukan pool), `fee_share` rekonsiliasi saja dan tidak dikurangkan ulang. | BR-CAN-02; FR-CAN-01; DDD; State Model; API |
| 1.269 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026. Payment initiated saat Gateway menerima request dan mengembalikan provider reference; provider_initiated_at menjadi bukti waktu. | FR-PAY-03; DDD; State Model; API |
| 1.270 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026. FR-PAY-03/04 dan late-success detection Fase A; automated refund/retry tetap Fase B. | SRS Section 10; Overview 13; State Model; Plan |
| 1.271 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026. MFA Super Admin/Manager dan step-up critical permission Fase D; baseline protection Fase A-C tercatat sebagai risiko diterima. | NFR-SEC-01/01a; Overview; RBAC Matrix; Plan |
| 1.272 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026. Verification/password setup links berlaku 24 jam, sekali pakai, token disimpan hash. | FR-AUTH-02; DDD; API; Integration; OI-35 |
| 1.273 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026. Operating hours versi awal tidak melewati tengah malam. | BR-STU-08; FR-STU-02; DDD; OI-36 |
| 1.274 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026. Nilai granularity per studio dibatasi ke {1,15,30,60} menit. | BR-STU-02; FR-STU-02; DDD; OI-27 |
| OI-33 | DITUTUP / TERSELESAIKAN oleh persetujuan Project Owner (Ari) 4 Des 2026 (PAY-01/1.268): GROSS-TO-NET, net principal pool (`gross - fee`, dipotong sekali), `fee_share` rekonsiliasi saja; aturan kanonik untuk alokasi/refund. | BR-CAN-02; FR-CAN-01; AC-10; DDD; API; State Model |
| OI-34 | DITUTUP/DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.271): cakupan MFA SUPER_ADMIN/MANAGER dan step-up critical permission di Fase D; risiko Fase A-C diterima. | NFR-SEC-01a; RBAC Matrix; Plan |
| OI-35 | DITUTUP/DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.272): link verifikasi/password setup 24 jam, sekali pakai, token hash. | FR-AUTH-02; API; DDD; Integration |
| OI-36 | DITUTUP/DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.273): larangan jam operasional lintas tengah malam. | BR-STU-08; FR-STU-02; DDD |
| OI-37 | OPEN - Rate limit endpoint publik; angka akan ditentukan Backend. | API; Integration; Plan |
| OI-38 | OPEN - Perlu konfirmasi pemisahan nama fisik tabel sessions untuk sesi operasional dan auth_sessions untuk autentikasi. | DDD; API; SAD |
| OI-39 | DITUTUP / TERSELESAIKAN oleh persetujuan Project Owner (Ari) 4 Des 2026. Atribusi interim deterministik di Order level kanonik (start time child paling awal, tie-break ID stabil), kewajiban DP dipenuhi satu per satu; tidak ada Child Booking dikonfirmasi sebelum total DP terpenuhi; pada deadline/grace expiry dengan DP incomplete → Order tidak confirm, slot dilepas, refund ke tender asal dikurangi Gateway Fee non-refundable (Fase A antrean manual; Fase B otomatis per provider). | BR-PAY-03; FR-ORD-02; AC-04/05; DDD; State Model; API |
| OI-40 | DITUTUP / TERSELESAIKAN oleh persetujuan Project Owner (Ari) 4 Des 2026 (OI-40/API-15): Store Credit FASE B SAJA; diterapkan atomik pada submit Order Fase B sebelum quote/initiate sisa Gateway; field `storeCreditApplied` hanya Fase B. | BR-CRED-04; FR-PAY-02; API; DDD; State Model |

Catatan traceability: Keputusan 1.261/1.267-1.274 telah DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 dan menggantikan status usulan sebelumnya; keputusan PO 1.254-1.266 tidak diubah atau ditafsirkan ulang.

**DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 - Pembagian Fase A-D pada keputusan 1.261 adalah prioritas implementasi yang disetujui, bukan perubahan scope. Persiapan dokumentasi desain Stage 2 berjalan dengan mengacu pada keputusan yang dikonfirmasi dan persetujuan 4 Des 2026. Perubahan berikutnya mengikuti change control. Status paket SRS tetap Candidate for Review, belum disetujui sebagai baseline/belum baselined.**
