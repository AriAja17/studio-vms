> Header: VMS / PROJECT OVERVIEW
> Footer: INFORMATIVE PROJECT DOCUMENT • 03 DEC 2026 • PAGE

**PROJECT PROFILE**

**STUDIO VENUE<br>MANAGEMENT SYSTEM**

**VMS | PROJECT OVERVIEW & INFORMATION DOCUMENT**

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Dokumen pengenalan proyek yang merangkum konteks bisnis, tujuan, ruang lingkup, aktor, modul, alur utama, keputusan operasional, konteks teknologi, tim, dan rencana tahapan pengembangan VMS.

| **Nama proyek** | Studio Venue Management System (VMS) |
| --- | --- |
| **Jenis proyek** | Web-based venue / studio rental management system |
| **Konteks** | Proyek tim / PKL dengan arahan mentor |
| **Versi dokumen** | 1.5 • 3 Desember 2026 |

| **HUBUNGAN DENGAN SRS / Dokumen ini adalah ringkasan pengenalan proyek. SRS VMS Stage 1 Candidate v1.4 tetap menjadi dokumen requirement yang lebih rinci dan masih berstatus Candidate for Review, belum disetujui sebagai baseline/belum baselined. Jawaban Product Owner tanggal 3 Desember 2026 dan persetujuan Project Owner (Ari) 4 Desember 2026 atas 21 rekomendasi Bagian A telah diintegrasikan pada SRS v1.4 Candidate. Jika ada perbedaan wording atau tingkat detail, decision log dan SRS yang telah disetujui sebagai baseline menjadi acuan utama.** |
| --- |

**01 • EXECUTIVE OVERVIEW**

# **1. Ringkasan Eksekutif**

Studio Venue Management System (VMS) adalah aplikasi web untuk membantu bisnis penyewaan studio/venue mengelola proses dari informasi studio dan pemesanan, pembayaran, pengelolaan sumber daya, hingga operasional pada hari penggunaan dan pelaporan bisnis.

VMS dirancang untuk melayani dua sisi penggunaan: pelanggan yang melakukan pemesanan secara mandiri melalui landing page dan portal pelanggan, serta tim internal yang menjalankan bisnis melalui dashboard berbasis peran dan permission.

| **GAMBARAN SINGKAT**<br>Customer dapat memilih studio, jadwal, dan equipment tambahan; sistem memeriksa ketersediaan, mengelola DP/pelunasan dan Store Credit, lalu menghubungkan booking dengan proses check-in, penggunaan studio, inspeksi, kompensasi, dan checkout. Manager mengelola kebijakan serta sumber daya; Staff menangani pelaksanaan operasional. |
| --- |

## **Tujuan bisnis utama**

- Menyatukan proses pemesanan studio dan equipment dalam satu sistem yang konsisten.

- Mengurangi bentrok jadwal melalui pemeriksaan availability, reservation hold, dan buffer time.

- Menyediakan proses pembayaran, pelunasan, Store Credit, pembatalan, reschedule, dan refund yang dapat ditelusuri.

- Mendukung operasional Staff di lokasi, termasuk check-in, equipment handover, overtime, inspeksi, dispute, dan checkout.

- Memberikan Manager visibilitas terhadap aktivitas bisnis melalui dashboard dan laporan.

- Menjaga keamanan, privasi, integritas transaksi, dan akuntabilitas melalui RBAC serta Audit Log.

## **Nilai yang ingin diberikan**

| **Untuk pelanggan** | **Untuk tim operasional** | **Untuk pengelola bisnis** |
| --- | --- | --- |
| Booking mandiri, informasi ketersediaan, pembayaran, pembatalan/reschedule sesuai kebijakan, dan riwayat transaksi. | Jadwal harian, permintaan pelanggan, check-in/out, equipment, issue reporting, dan proses yang tercatat. | Pengaturan studio, tarif, inventaris, pengguna, laporan, konfigurasi, dan kontrol risiko. |

**02 • PROJECT CONTEXT**

# **2. Latar Belakang dan Konteks Proyek**

Proyek ini dikembangkan sebagai proyek tim dengan konteks PKL dan arahan mentor. Fokus pembahasan Stage 1 adalah menyepakati kebutuhan bisnis sebelum desain database, API, pembagian implementasi, dan coding dimulai.

Rancangan awal mencakup landing page yang menampilkan informasi studio kepada calon pelanggan, area Customer untuk membuat dan mengelola pemesanan, serta dashboard internal untuk Manager dan Staff.

## **Masalah operasional yang ingin ditangani**

| **Area masalah** | **Respons yang dirancang VMS** |
| --- | --- |
| **Jadwal studio dan bentrok booking** | Availability validation, flexible start time, jam operasional per studio, buffer time, dan blocking jadwal. |
| **Inventaris equipment** | Inventaris global berbasis kuantitas, alokasi per periode, status maintenance/blocking. |
| **Pembayaran dan pelunasan** | DP, Payment Gateway, unified Order settlement, Store Credit, deadline dan rekonsiliasi. |
| **Operasional venue** | Hybrid customer requests dengan validasi Staff untuk tindakan penting. |
| **Kerusakan dan sengketa** | Pemeriksaan berbasis bukti, penilaian Manager, dan Strict Settlement sebelum checkout selesai. |
| **Kendali akses dan akuntabilitas** | Permission-based RBAC, approval untuk perubahan kritis, Audit Log immutable dan permanent. |

## **Prinsip produk**

- Business rules lebih dulu: aturan operasional menjadi acuan sebelum implementasi teknis.

- Satu sumber kebenaran untuk availability dan transaksi: Customer, Staff, dan Manager menggunakan validasi yang sama.

- Order dan Child Booking dibedakan: Order mengelola kewajiban pembayaran gabungan; setiap Child Booking memiliki satu studio dan jadwalnya sendiri.

- Permission, bukan sekadar nama role: akses ditentukan melalui konfigurasi RBAC yang dapat diaudit.

- Riwayat finansial dan operasional harus dapat direkonsiliasi dan ditelusuri.

## **2.1 Mandat dan baseline awal dari mentor**

Proyek ini merupakan tugas Praktik Kerja Lapangan (PKL) yang diberikan mentor dengan tema STUDIO. Fokus aplikasinya adalah pengelolaan penyewaan studio, bukan sekadar tema visual atau UI. Rincian jenis studio (misalnya foto, video, podcast, atau jenis lain) belum dibatasi sebagai kategori final dan dapat mengikuti kebutuhan bisnis/mentor.

| **Modul baseline dari mentor** | **Kebutuhan awal yang disebutkan** |
| --- | --- |
| **Authentication** | Login, logout, dan manajemen akun pengguna. |
| **RBAC** | Pengaturan Role dan Permission pengguna. |
| **Studio Management** | Mengelola data studio; harga sewa dihitung per jam untuk masing-masing studio. |
| **Equipment Management** | Mengelola inventaris equipment secara global, bukan hanya sebagai inventaris milik satu studio. |
| **Booking Management** | Membuat dan mengelola pemesanan studio. |
| **Availability** | Memeriksa ketersediaan studio dan equipment berdasarkan rentang waktu. |
| **Dashboard** | Menampilkan informasi operasional dan data booking. |
| **Landing Page** | Menampilkan informasi studio kepada calon pelanggan dan menjadi pintu masuk alur booking. |

Daftar tersebut adalah baseline awal dari arahan mentor. Pembahasan Stage 1 kemudian memperluas cakupan dengan pembayaran, Store Credit, operasi Staff, notifikasi, laporan, Audit Log, keamanan, privasi, dan kebutuhan non-fungsional. Rincian normatif tetap berada di SRS Candidate.

**03 • SCOPE AND CAPABILITIES**

# **3. Ruang Lingkup Produk**

Ruang lingkup berikut merangkum modul yang telah dibahas dalam Requirements & Business Rules. Rincian field, layar, endpoint, dan skema database akan dirinci pada tahap desain.

| **Modul** | **Cakupan ringkas** |
| --- | --- |
| **Public Landing Page** | Menampilkan profil studio, informasi fasilitas, tarif/informasi sewa, dan entry point menuju booking. Konten, aset, SEO, dan CMS final masih perlu dirinci. |
| **Customer Authentication & Profile** | Registrasi, verifikasi email, login, pemulihan password, profil, account lifecycle, dan hubungan akun dengan booking/transaksi. |
| **Role & Permission Management** | Built-in roles, custom roles, multiple roles, permission grants, role assignment, critical-change approval, serta impact-based role restoration. |
| **Studio Management** | Data studio, tarif, fasilitas bawaan, jam operasional per studio, availability blocking, dan buffer. |
| **Equipment Management** | Inventaris global, jumlah unit, pricing per equipment, add-on selection, status maintenance, dan availability blocking. |
| **Availability & Scheduling** | Pemeriksaan konflik jadwal studio/equipment, advance booking, flexible start time, duration, buffer, dan resource hold. |
| **Booking & Multi-Studio Order** | Customer self-service dan assisted booking, satu Order dengan beberapa Child Booking, partial/full cancellation, reschedule, dan settlement. |
| **Payment & Store Credit** | DP, Payment Gateway, pelunasan Order, biaya gateway, Store Credit ledger, refund, payment verification, dan reconciliation. |
| **Staff Operations** | Request-based self-service, check-in, session management, lateness/no-show, equipment handover, overtime, inspections, checkout. |
| **Damage, Dispute & Compensation** | Evidence-based assessment, objection/dispute, Manager decision, compensation charge, dan Strict Settlement. |
| **Notification System** | In-App center, Email/WhatsApp untuk event penting, channel policy, recipients, retry/fallback, preferences. |
| **Reports & Dashboard** | Role-based fixed dashboards, KPI, reports, filters, export, scheduled reports, email links, drill-down. |
| **Audit & Technical Logging** | Immutable Audit Log, integrity verification, security incident response, centralized technical logs, access tracking. |
| **System Operations & Compliance** | Backup/recovery, monitoring, data retention, privacy requests, maintenance windows, release controls, legal compliance review. |

**04 • PEOPLE AND GOVERNANCE**

# **4. Aktor Sistem dan Tanggung Jawab**

VMS memiliki empat built-in roles. Role bawaan tidak dapat dihapus, tetapi permission-nya dapat dikonfigurasi. Custom Role dapat dibuat oleh pengguna yang memiliki kewenangan RBAC.

| **Aktor / Role** | **Fokus tanggung jawab** | **Contoh aktivitas** |
| --- | --- | --- |
| **Super Admin** | System-level governance dan administrasi tingkat tertinggi. | Provision akun Manager; mengelola konfigurasi dan tata kelola sistem sesuai permission; pengelolaan akses dan tindakan sistem tingkat tinggi. |
| **Manager** | Business-level management dan supervisi operasional. | Mengelola studio, fasilitas, inventaris, harga, DP, Staff, kebijakan, exception, laporan, dispute, dan approval yang menjadi kewenangannya. |
| **Staff** | Operasional harian venue. | Assisted booking, customer assistance, persiapan studio, equipment handover/return, check-in, session monitoring, issue reporting, overtime validation, checkout. |
| **Customer** | Pengguna layanan penyewaan. | Registrasi/login, melihat studio, membuat Order/Booking, membayar DP/pelunasan, mengelola Store Credit, cancellation, reschedule, QR requests, dan data pribadi. |

## **Pembagian peran dalam satu contoh operasional**

| **Tahap** | **Pihak utama** | **Aktivitas** |
| --- | --- | --- |
| Konfigurasi sebelum hari sewa | Manager | Menentukan harga, DP, jam operasional, fasilitas studio, stok equipment, user/permission, dan aturan bisnis. |
| Pemesanan | Customer atau Staff | Customer melakukan self-service; Staff dapat membuat booking atas permintaan pelanggan. Kedua jalur menggunakan availability validation yang sama. |
| Hari penggunaan | Staff + Customer | Customer mengirim request melalui VMS/QR; Staff memverifikasi dan menyelesaikan tindakan operasional penting. |
| Monitoring & laporan | Manager | Memantau booking, pendapatan, okupansi, equipment, kompensasi, dan laporan yang boleh diakses. |
| System governance | Super Admin / authorized roles | Menangani akses sistem, role/permission, dan operasi administrasi berdasarkan kewenangan. |

| **PENTING: ROLE BUKAN OTORISASI OTOMATIS**<br>Tanggung jawab di atas adalah gambaran fungsi. Hak aktual untuk melakukan aksi tetap diperiksa berdasarkan permission RBAC. Staff dan Manager dapat memiliki cakupan permission yang berbeda sesuai konfigurasi. |
| --- |

**05 • ACCESS CONTROL**

# **5. Model RBAC dan Governance**

## **5.1 Model role**

- Built-in roles: SUPER_ADMIN, MANAGER, STAFF, dan CUSTOMER. Built-in roles tidak dapat dihapus; permission di dalamnya dapat dikonfigurasi.

- Custom Role dapat dibuat dan dikelola oleh pengguna dengan kewenangan RBAC yang sesuai.

- Satu pengguna dapat memiliki beberapa Role sekaligus.

- Effective permissions adalah gabungan (additive) permission dari seluruh Role yang dimiliki pengguna.

- Permission diberikan melalui Role; tidak ada direct-permission assignment kepada individual user.

- Tidak adanya permission berarti akses tidak diberikan; model tidak menggunakan deny override.

- Role assignment menggunakan restricted delegation: pemberi Role tidak boleh memberikan kewenangan yang melampaui effective authority miliknya.

- Perubahan permission pada Role langsung berlaku kepada semua pengguna Role tersebut; cache permission harus diinvalidate, dan JWT bukan satu-satunya sumber kebenaran.

## **5.2 Perlindungan perubahan akses kritis**

| **Kontrol** | **Aturan yang disepakati** |
| --- | --- |
| **Last administrator protection** | Perubahan tidak boleh menghilangkan seluruh pengguna aktif yang dapat mengelola Role dan Permission. |
| **Critical change approval** | Dikonfirmasi Product Owner pada 3 Desember 2026. Selama FR-RBAC-08 sampai FR-RBAC-16 belum diimplementasikan (Fase A sampai C), perubahan permission kritis hanya boleh dilakukan Super Admin secara langsung, wajib dicatat di Audit Log, dan tanpa alur approval. Setelah workflow approval diimplementasikan, mekanisme tersebut menggantikan aturan sementara ini sepenuhnya. |
| **Approver assignment** | Kewenangan approval ditetapkan melalui Role yang dapat dikonfigurasi; tidak membuat permission approval mandiri. |
| **Approval count** | Jumlah persetujuan dapat dikonfigurasi; contoh satu atau dua approver berbeda. |
| **Expiry** | Permintaan berlaku 24 jam; setelah itu auto-cancel dan tidak diterapkan. |
| **Rejection** | Satu penolakan langsung menolak seluruh permintaan; alasan penolakan wajib diberikan. |
| **Revision** | Approver dapat meminta revisi sebelum persetujuan; pemohon mengubah dan mengirim ulang sehingga approval dimulai kembali. Permintaan yang sudah disetujui tidak diedit; kesalahan setelah approval membutuhkan permintaan baru. |
| **Requester cancellation** | Pemohon dapat membatalkan permintaan selama proses approval belum selesai; status dan pembatalan dicatat. |
| **Notifications** | Perubahan status dikirim melalui In-App dan Email kepada penerima yang dikonfigurasi sesuai event/role. |

## **5.3 Account lifecycle**

Dikonfirmasi Product Owner pada 3 Desember 2026. Customer wajib memiliki akun untuk booking. Pada self-service, Customer melakukan registrasi mandiri dengan nama lengkap, email, password dan nomor telepon, lalu login; email harus diverifikasi sebelum booking. Pada assisted booking, Manager/Staff dengan permission yang sesuai dapat membuat akun Customer saat itu juga dengan nama lengkap, email dan nomor telepon. Booking boleh diselesaikan saat akun masih PENDING_VERIFICATION. Customer menerima tautan verifikasi dan pengaturan password; login Customer baru bisa dilakukan setelah verifikasi email. Notifikasi booking tetap dikirim ke email tersebut. Guest booking tidak didukung. Password recovery mendukung email reset link dan email OTP.

Akun internal dibuat melalui undangan: Super Admin membuat Manager, Manager membuat Staff. Penerima membuat password sendiri melalui invitation link. Masa berlaku link yang dipilih adalah 5 menit; pengiriman ulang dilakukan oleh pihak yang berwenang dan membatalkan token lama.

Akun internal dinonaktifkan, bukan dihapus permanen. Customer dapat menonaktifkan akunnya sendiri atau dinonaktifkan Manager. Self-deactivation Customer mensyaratkan penyelesaian/pembatalan booking aktif dan kewajiban pembayaran. Reactivation mengikuti pihak yang melakukan deactivation: self-deactivated dapat diaktifkan kembali mandiri; Manager-deactivated harus melalui Manager yang berwenang.

**06 • BOOKING AND RESOURCES**

# **6. Booking, Studio, dan Equipment**

## **6.1 Aturan booking dan penjadwalan**

| **Kebijakan** | **Ketentuan** |
| --- | --- |
| **Booking channel** | Customer self-service melalui landing page/portal dan assisted booking oleh Staff/Manager. |
| **Login** | Dikonfirmasi Product Owner pada 3 Desember 2026. Customer self-service wajib memiliki akun, email terverifikasi, dan login. Pada assisted booking, Manager/Staff dengan permission yang sesuai dapat membuat akun dan menyelesaikan booking ketika akun masih PENDING_VERIFICATION. Customer menetapkan password dan memverifikasi email melalui tautan; login Customer baru dapat dilakukan setelah verifikasi. Notifikasi booking tetap dikirim ke email tersebut. Guest booking tetap tidak didukung. |
| **Advance booking** | Waktu mulai paling cepat adalah 2 jam setelah pemesanan dibuat. Staff tidak boleh mengesampingkan minimum advance booking 2 jam untuk walk-in (jawaban PO OI-29, 3 Desember 2026). |
| **Start time** | Dikonfirmasi Product Owner pada 3 Desember 2026. Default granularity adalah 15 menit (rekomendasi yang diadopsi PO); Manager dapat mengatur granularity jam mulai per studio dengan nilai yang diizinkan {1,15,30,60} menit (DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 / 1.274). Backend memvalidasi jam mulai terhadap granularity tersebut. Presisi menit tetap menjadi batas teknis terkecil. Superseded: jam mulai bebas pada setiap menit diganti oleh granularity studio pada 1.258. |
| **Duration** | Kelipatan satu jam penuh; minimum satu jam. |
| **End time** | Dihitung otomatis dari waktu mulai + durasi. |
| **Studio operating hours** | Setiap studio dapat memiliki jam operasional dan hari kerja sendiri yang dikonfigurasi Manager. Untuk versi awal, jam operasional tidak melintasi tengah malam (opens_at < closes_at pada hari yang sama) — DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.273/OI-36). |
| **Buffer time** | Buffer 2 jam setelah sesi pada studio yang sama untuk cleaning/preparation; tidak dihitung sebagai jam sewa dan tidak ditagih. |
| **Availability blocking** | Manager dapat memblokir satu hari penuh atau rentang waktu tertentu dengan alasan. |
| **Existing confirmed booking** | Blokir yang berbenturan dengan booking terkonfirmasi memerlukan penyelesaian manual (reschedule/cancellation) terlebih dahulu; tidak membatalkan booking otomatis. |

## **6.2 Studio facilities dan equipment add-ons**

| **Jenis resource** | **Model pengelolaan** |
| --- | --- |
| **Built-in facilities** | Melekat pada masing-masing studio, misalnya AC, backdrop, lampu bawaan, meja/kursi, atau sound system. Termasuk harga studio dan dikelola per studio. |
| **Rentable equipment add-ons** | Peralatan tambahan seperti kamera, lensa, tripod tambahan, lighting tambahan, microphone. Memiliki biaya tambahan dan inventaris global. |
| **Global quantity inventory** | Manager menentukan stok per jenis equipment. Sistem menghitung jumlah tersedia berdasarkan seluruh booking yang overlap. |
| **Concurrent rental** | Beberapa Customer dapat menyewa unit equipment yang sama pada waktu bersamaan selama total permintaan tidak melampaui stok. |
| **Equipment duration** | Mengikuti durasi booking studio; Customer tidak menentukan durasi equipment secara terpisah. |
| **Independent rental** | Equipment tidak dapat disewa tanpa booking studio. |
| **Equipment blocking** | Manager dapat memblokir equipment untuk periode maintenance/kerusakan. Konflik dengan booking terkonfirmasi diselesaikan manual sebelum blocking aktif. |

## **6.3 Equipment pricing**

Manager dapat mengonfigurasi metode tarif masing-masing equipment: HOURLY atau PER_BOOKING. PER_BOOKING adalah tarif tetap per unit per Child Booking, tidak dikalikan durasi. Contoh: Rp25.000 per unit × 3 unit = Rp75.000. Pada Multi-Studio Order, biaya dihitung untuk Child Booking yang menggunakan equipment tersebut.

**07 • ORDERS, PAYMENTS AND CREDITS**

# **7. Order, DP, Payment, dan Store Credit**

## **7.1 Struktur Order**

Dikonfirmasi Product Owner pada 3 Desember 2026. Satu Order dapat berisi beberapa Child Booking. Setiap Child Booking terhubung ke tepat satu studio, mempunyai tanggal/jam/durasi sendiri, dan dapat berjalan pada waktu yang berbeda atau bersamaan. Studio yang sama boleh muncul pada lebih dari satu Child Booking dalam satu Order selama jadwalnya tidak overlap, termasuk buffer 2 jam setelah sesi pada studio tersebut. DP dihitung per Child Booking. Status dan perubahan sebagian besar dikelola per Child Booking; beberapa kewajiban settlement disatukan pada tingkat Order.

| **MODEL KONSEPTUAL**<br>Order (transaksi induk)<br>├─ Child Booking 1 - Studio A - jadwal dan equipment sendiri<br>├─ Child Booking 2 - Studio B - jadwal dan equipment sendiri<br>└─ Child Booking 3 - Studio C - jadwal dan equipment sendiri<br>Order-level settlement dan pembayaran dapat mencakup seluruh Child Booking aktif. |
| --- |

## **7.2 DP dan pembayaran**

| **Topik** | **Aturan ringkas** |
| --- | --- |
| **Payment channel DP** | DP dibayar melalui Payment Gateway; backend memverifikasi status melalui webhook/status provider, bukan hanya redirect halaman sukses. |
| **DP configuration** | Manager dapat mengatur DP sebagai persentase atau nominal tetap. DP dihitung per Child Booking; jika konfigurasi menggunakan nominal tetap, penerapannya juga per Child Booking (jawaban PO OI-06, 3 Desember 2026). Angka/rate aktual masih harus dikonfigurasi; konfigurasi test-only Rp50.000 untuk automated/sandbox DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (OI-01), nilai bisnis masih TBD oleh PO/Finance sebelum staging. |
| **DP deadline** | Dikonfirmasi Product Owner pada 3 Desember 2026. Resource hold dan timer DP 30 menit dimulai bersamaan saat Order disubmit dan berstatus PENDING_PAYMENT; transaksi pembayaran pertama dibuat otomatis pada saat yang sama. Tidak ada hold tanpa timer DP aktif. Maksimal satu Order PENDING_PAYMENT aktif per Customer (rekomendasi yang diadopsi PO pada OI-28). Superseded: timer dari pembuatan transaksi pembayaran pertama diganti oleh waktu submit Order pada 1.256. |
| **Booking confirmation** | Booking dikonfirmasi otomatis setelah kewajiban DP terpenuhi dan status pembayaran diverifikasi. **DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (PAY-06/OI-40): Store Credit hanya FASE B; Fase A tidak memakai Store Credit untuk DP/konfirmasi; field penanda bersifat kondisional Fase B.** Di Fase B, jika Store Credit menutup 100% DP, konfirmasi dilakukan sebagai internal settlement tanpa Gateway; urutannya mengikuti OI-39/OI-40 yang DITUTUP oleh persetujuan 4 Des 2026. |
| **Partial DP (OI-39 DITUTUP/TERSELESAIKAN — DISETUJUI PROJECT OWNER (Ari) 4 Des 2026)** | Dana DP parsial dicatat di **Order level** sampai total DP terpenuhi; atribusi interim deterministik: Child Booking dengan **start time paling awal**, tie-break **ID Child Booking stabil**, memenuhi kewajiban DP satu per satu. Tidak ada Child Booking CONFIRMED sebelum total DP Order penuh. Pada deadline/grace expiry dengan DP belum lengkap: Order tidak dikonfirmasi, slot dilepas, dana dikembalikan ke tender asal dikurangi Gateway Fee non-refundable (Fase A = antrean aksi manual; Fase B dapat mengotomatisasi per provider). |
| **Timeout** | Jika DP belum dibayar, Order otomatis dibatalkan dan resource hold dilepaskan, kecuali ada payment outcome PENDING/UNKNOWN yang harus diverifikasi. |
| **Unknown payment outcome** | Setelah deadline, slot ditahan maksimal 15 menit tambahan. Setelah grace period, slot dilepaskan; late success tidak auto-confirm. **DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (NEW-C-02/1.270/RT-001; menggantikan istilah lama `REFUND_REQUIRED`):** PaymentTransaction tetap SUCCESS bila provider sukses; refund case ditandai `MANUAL_ACTION_REQUIRED` untuk penanganan manual. Status/fase (1.270 disetujui 4 Des 2026, konsisten §13): deteksi late success dan case `MANUAL_ACTION_REQUIRED` masuk Fase A; refund otomatis dan retry tetap Fase B. |
| **Late payment refund** | Net principal dikembalikan ke metode asal, Gateway Fee tidak dikembalikan (pemotongan fee sekali saat pembentukan net pool menurut PAY-01/OI-33, DISETUJUI PROJECT OWNER (Ari) 4 Des 2026; `fee_share` rekonsiliasi saja). Refund memakai retry idempotent di Fase B; kegagalan permanen dieskalasikan. Status/fase (1.270 disetujui 4 Des 2026): refund otomatis beserta retry idempotent dan eskalasi permanen tetap Fase B; Fase A hanya deteksi late success dan refund case `MANUAL_ACTION_REQUIRED` (NEW-C-02/1.270, disetujui 4 Des 2026) untuk penanganan manual. |
| **Original deadline** | Reschedule saat DP outstanding tidak reset atau memperpanjang timer 30 menit. |
| **Combined payment** | Jika reschedule ke jadwal lebih mahal ketika DP masih outstanding, outstanding DP + selisih harga dapat dibayar sekaligus. Jadwal baru dikunci setelah pembayaran berhasil diverifikasi dan tetap dalam deadline awal. |

## **7.3 Unified Order settlement**

- Seluruh sisa tagihan Order dilunasi berdasarkan jadwal Child Booking aktif yang paling awal.

- Pengingat pelunasan dikirim H-24 dan H-2 terhadap jadwal paling awal.

- Jika Child Booking paling awal dibatalkan atau di-reschedule, deadline Order dihitung ulang berdasarkan jadwal paling awal yang masih aktif.

- Jika Customer gagal melunasi saat check-in pertama, seluruh Order dibatalkan, DP hangus, seluruh resource dilepas, dan alasan dicatat sebagai UNPAID_AT_CHECK_IN.

## **7.4 Store Credit**

| **Aspek** | **Aturan** |
| --- | --- |
| **Masa berlaku** | 60 hari sejak saldo diterbitkan. |
| **Cashability** | Tidak dapat dicairkan menjadi uang tunai. |
| **Usage** | Dapat digunakan sebagian atau seluruhnya untuk booking baru, termasuk DP dan pelunasan. |
| **Balance remainder** | Sisa saldo tetap berada di akun Customer sampai digunakan atau kedaluwarsa; penggunaan tidak me-reset masa berlaku asal. |
| **Payment nature** | Store Credit adalah alat pembayaran, bukan diskon; harga dasar dan perhitungan DP tetap menggunakan harga asli. |
| **Ledger** | Setiap penerbitan, penggunaan, kedaluwarsa, dan koreksi dicatat melalui ledger. |
| **Consumption order** | Saldo yang paling dekat masa kedaluwarsanya diprioritaskan terlebih dahulu (FEFO / earliest-expiry). |

**08 • CANCELLATION AND RESCHEDULE**

# **8. Cancellation, Reschedule, dan Price Snapshot**

## **8.1 Cancellation**

| **Kondisi pembatalan** | **Perlakuan yang telah dipilih** |
| --- | --- |
| **24 jam atau lebih sebelum sesi** | Dikonfirmasi Product Owner pada 3 Desember 2026. Seluruh pembayaran yang sudah diterima (DP dan pembayaran tambahan), dikurangi Gateway Fee, menjadi Store Credit. Tepat 24:00:00 termasuk kategori ini. Acuan adalah jadwal terbaru yang dikonfirmasi dalam timezone Asia/Jakarta (WIB). Tier >48 jam dan 24-48 jam sengaja digabung ke kategori ini (jawaban PO 1.255). **DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (PAY-01/OI-33):** "dikurangi Gateway Fee" adalah pemotongan tunggal saat membentuk net principal pool; Store Credit per Child Booking = net principal allocated, `fee_share` hanya rekonsiliasi dan tidak dipotong dua kali. Penerapan Store Credit sendiri tetap **FASE B** (PAY-06, DISETUJUI PROJECT OWNER (Ari) 4 Des 2026). |
| **Superseded - tier 24-48 jam terpisah** | Superseded oleh 1.255: tier 24-48 jam tidak lagi menjadi kategori terpisah dan digabung ke kategori 24 jam atau lebih. Jejak keputusan lama dipertahankan di sini. |
| **Kurang dari 24 jam sebelum sesi** | Dikonfirmasi Product Owner pada 3 Desember 2026. DP hangus; pembayaran tambahan di atas DP menjadi Store Credit. Tepat 23:59:59 termasuk kategori ini. Gateway Fee tidak dikembalikan. **PAY-01/OI-33 (DISETUJUI PROJECT OWNER (Ari) 4 Des 2026):** Store Credit berasal dari net principal allocated; `fee_share` rekonsiliasi saja, tanpa pemotongan kedua. **PAY-06 (DISETUJUI PROJECT OWNER (Ari) 4 Des 2026):** Store Credit hanya FASE B. |
| **Setelah Order lunas** | Kebijakan pembatalan tetap mengikuti window waktu yang sama; status lunas tidak mengubah prinsip DP/Store Credit. |
| **Partial cancellation** | Hanya Child Booking yang dipilih dibatalkan; Child Booking lain tetap aktif. |
| **Full Order cancellation** | Jika seluruh Child Booking dibatalkan, Order berstatus CANCELLED; konsekuensi finansial dihitung per Child Booking. |

## **8.2 Reschedule**

- Maksimal satu kali reschedule per Child Booking; reschedule yang disetujui Manager tetap dihitung sebagai jatah tersebut.

- Self-service diperbolehkan jika permintaan dilakukan minimal 24 jam sebelum sesi; permintaan kurang dari 24 jam memerlukan persetujuan Manager/pihak dengan permission terkait.

- Jadwal baru harus tersedia, equipment harus mencukupi, dan durasi tidak boleh lebih pendek dari booking awal melalui jalur self-service; SRS BR-RSCH-05/FR-RSCH-01 tetap otoritatif. Pengecualian durasi/paket/equipment internal dihapus berdasarkan persetujuan Project Owner (Ari) 4 Des 2026 (RT-018).

- Child Booking lain dalam Multi-Studio Order tidak berubah ketika satu Child Booking di-reschedule.

- Reschedule dapat dilakukan setelah Order lunas dan saat DP outstanding selama payment window masih berlaku.

- Waktu sesi terbaru yang dikonfirmasi menjadi acuan cancellation window; jadwal awal tetap disimpan sebagai histori.

- Harga jadwal baru lebih mahal: Customer membayar selisih sebelum jadwal dikunci. Harga lebih murah: selisih menjadi Store Credit 60 hari.

- Perubahan harga konfigurasi tidak mengubah booking yang telah dikonfirmasi; booking menggunakan Price Snapshot.

## **8.3 Payment fee and price snapshot**

Dikonfirmasi Product Owner pada 3 Desember 2026. Harga studio, equipment, pajak yang berlaku, dan service fee jika ada ditampilkan secara itemized dan disimpan sebagai Price Snapshot. Perubahan tarif katalog hanya berlaku untuk booking berikutnya. Untuk alokasi, nilai Child Booking mengikuti keputusan PO 1.266: subtotal studio + equipment dari Price Snapshot; Gateway Fee, pajak dan service fee tidak termasuk basis nilai. Gateway Fee dibebankan sesuai tarif aktual provider/metode pembayaran, per transaksi berhasil, atas nominal yang benar-benar diproses Gateway. DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (1.267): alokasi tahap DP langsung mengikuti kewajiban DP masing-masing Child Booking; total DP Order harus terpenuhi melalui satu checkout dan tidak ada konfirmasi parsial. Hanya pembayaran di atas total DP yang dialokasikan proporsional menurut BR-PAY-09 dan sisa pembulatan mengikuti nilai Child Booking terbesar, lalu jadwal paling awal. DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (PAY-01/OI-33): model **GROSS-TO-NET** — payment record menyimpan `gross_collected_amount`, `gateway_fee_amount`, dan `net_principal_amount = gross_collected_amount - gateway_fee_amount`; pool yang dialokasikan adalah **net principal** (Gateway Fee dipotong sekali). Store Credit pada pembatalan >=24 jam = **net principal yang dialokasikan ke Child Booking**; `fee_share` hanya atribut **rekonsiliasi** per Child Booking dan **tidak dikurangkan lagi** dari nilai yang sudah netto. OI-33 DITUTUP/TERSELESAIKAN oleh persetujuan Project Owner (Ari) 4 Des 2026; rumus ini kanonik. Gateway Fee tetap tidak menjadi Store Credit/refund. Penerapan pass-through fee wajib terlebih dahulu divalidasi terhadap aturan provider dan regulasi yang berlaku (OI-04/05 tetap OPEN sampai validasi legal/finance pre-launch selesai, sebagaimana disetujui 4 Des 2026).

| **BUSINESS RULES DIKONFIRMASI PRODUCT OWNER (3 Des 2026) / DISETUJUI PROJECT OWNER (Ari) 4 DES 2026 / OPEN DETAIL YANG TERSISA. Cancellation: 24 jam atau lebih sebelum waktu mulai mengubah seluruh pembayaran yang diterima (DP dan pembayaran tambahan), dikurangi Gateway Fee, menjadi Store Credit; kurang dari 24 jam membuat DP hangus dan pembayaran tambahan di atas DP menjadi Store Credit. Tepat 24:00:00 termasuk kategori >=24 jam. Tier >48 jam dan 24-48 jam sengaja digabung; Gateway Fee tidak dikembalikan. Acuan waktu: jadwal terbaru yang dikonfirmasi, timezone Asia/Jakarta (WIB). Alokasi payment pool: DP per Child Booking; nilai Child Booking = subtotal studio + equipment dari Price Snapshot; Gateway Fee, pajak, dan service fee tidak termasuk. Sisa pembulatan ke Child Booking dengan nilai terbesar, dan jika sama ke jadwal paling awal. Masih terbuka: nilai/rate DP aktual dan konfigurasi lainnya; detail teknis penyimpanan serta penampilan waktu akan dirinci pada Stage 2.<br> 1.267 (DISETUJUI PROJECT OWNER (Ari) 4 Des 2026): alokasi DP langsung sebesar kewajiban per Child Booking; no partial confirmation; alokasi proporsional hanya untuk ABOVE_DP. 1.268/PAY-01 (DISETUJUI PROJECT OWNER (Ari) 4 Des 2026): model GROSS-TO-NET; `net_principal_amount = gross - fee`; Store Credit >=24 jam = net principal teralokasi per Child Booking; `fee_share` rekonsiliasi saja, tidak dipotong dua kali. OI-33 DITUTUP oleh persetujuan 4 Des 2026.** |
| --- |

**09 • VENUE OPERATIONS**

# **9. Operasional di Venue**

## **9.1 Hybrid workflow**

VMS menggunakan kombinasi Customer Self-Service dan Staff-Controlled Operations. Customer dapat mengirim request melalui VMS, sedangkan tindakan penting tetap divalidasi dan diselesaikan Staff.

| **Customer dapat mengajukan** | **Kontrol Staff** |
| --- | --- |
| **QR Check-in Request** | Memvalidasi identitas, booking, pembayaran, dan memberikan akses studio. |
| **Permintaan equipment tambahan** | Memeriksa stok dan kebutuhan operasional sebelum menyetujui. |
| **Permintaan overtime** | Memeriksa availability, booking berikutnya, buffer 2 jam, biaya tambahan, lalu menyetujui/menolak. |
| **Laporan masalah/kerusakan** | Menerima, mencatat, dan memproses laporan selama sesi. |
| **Check-out Request** | Melakukan pemeriksaan akhir, validasi kewajiban, dan menyelesaikan checkout. |

## **9.2 Check-in, session dan keterlambatan**

- Waktu sesi mengikuti jadwal booking, bukan waktu aktual Check-in.

- Datang lebih awal tidak mempercepat waktu mulai; datang terlambat tidak otomatis menggeser waktu selesai.

- Customer mengirim QR Check-in Request; Staff memvalidasi identitas, booking, pembayaran, dan akses.

- Jika belum check-in pada waktu mulai, status dapat menjadi LATE. Manager mengonfigurasi grace period; Staff menghubungi Customer dan mengonfirmasi NO_SHOW. Sistem tidak otomatis membatalkan hanya karena grace period berakhir.

- Overtime harus diminta dan divalidasi Staff. Ketersediaan studio, buffer time, konflik booking berikutnya, dan tarif tambahan harus diperiksa.

## **9.3 Equipment handover, inspection, damage and dispute**

- Kondisi equipment dicatat sebelum dan sesudah penggunaan melalui catatan/checklist dan bukti foto bila diperlukan.

- Staff melakukan pemeriksaan awal; Customer dapat melihat hasil pemeriksaan dan menyampaikan keberatan.

- Manager memeriksa bukti dan menetapkan hasil akhir untuk kasus dispute atau penilaian khusus.

- Jika Customer dinyatakan bertanggung jawab, biaya kompensasi ditetapkan dan diinformasikan sebelum pembayaran.

- Strict Settlement: seluruh kewajiban kompensasi yang telah dikonfirmasi harus diselesaikan sebelum Check-out selesai. Booking tetap CHECKOUT_PENDING sampai kewajiban diselesaikan.

- Pembayaran kompensasi menggunakan QRIS, EDC, atau Cash dan dicatat sebagai transaksi tambahan pada Order.

**10 • COMMUNICATION AND ANALYTICS**

# **10. Notifikasi, Dashboard, dan Laporan**

## **10.1 Notification System**

| **Aspek** | **Ketentuan** |
| --- | --- |
| **Model kanal** | Hybrid: In-App sebagai pusat notifikasi; Email/WhatsApp untuk kejadian penting. |
| **Channel configuration** | Manager dapat mengatur kanal per kategori; notifikasi wajib tidak dapat dinonaktifkan. |
| **Recipients** | Role & context-based: Customer menerima event miliknya, Staff menerima tugas relevan, Manager menerima item yang perlu pengawasan. |
| **Coverage** | Full business events, termasuk registrasi, booking, pembayaran, reschedule, cancellation, check-in/out, equipment, komplain, kompensasi. |
| **Delivery timing** | Priority-based: event kritis segera; non-kritis dapat terjadwal/diringkas. |
| **Notification Center** | Persistent; status Read/Unread; riwayat tetap ada sampai pengguna mengarsipkan atau menghapus dari tampilan pribadi. |
| **Interaction** | Notifikasi relevan deep-link ke halaman terkait; halaman tujuan tetap memeriksa autentikasi dan RBAC. |
| **Preferences** | Manager mengatur kanal tersedia dan notifikasi wajib; Customer/Staff dapat mengatur preferensi non-kritis. |
| **Failure handling** | Retry dan fallback ke kanal alternatif yang aktif; percobaan dan kegagalan dicatat. |

## **10.2 Dashboard and reports**

- Dashboard menggunakan layout tetap berbasis Role; pengguna tidak mengubah susunan widget secara pribadi.

- Dashboard bersifat hybrid: KPI/analitik dan daftar operasional/tugas sesuai aktor.

- Operasional utama diperbarui real-time; laporan analitik berat dapat menggunakan cache/agregasi selama data utama tetap akurat.

- Sistem menyediakan laporan operasional dan bisnis: booking, revenue, pembayaran, studio, equipment, customer, cancellation, Store Credit, dispute, compensation.

- Laporan mendukung filter dan export PDF, Excel, CSV sesuai permission.

- On-demand reports dan scheduled reports didukung. Manager mengatur jenis, periode, jadwal, dan penerima.

- Laporan terjadwal disimpan di dashboard; Email berisi tautan, bukan file sensitif langsung. Akses tautan memerlukan autentikasi dan RBAC.

- KPI memiliki rumus system-defined; Manager memilih metrik yang ditampilkan, tetapi tidak mengubah rumus. Drill-down ke data sumber mengikuti permission RBAC.

**11 • SECURITY AND QUALITY**

# **11. Keamanan, Privasi, Audit, dan Kualitas Sistem**

## **11.1 Security & Privacy**

| **Area** | **Persyaratan/arah yang diputuskan** |
| --- | --- |
| **Defense in depth** | Encrypted communication, secure password hashing, RBAC/least privilege, brute-force protection, input validation, dan secret management berlaku sebagai kontrol non-MFA cross-cutting sejak Fase A. 1.271 (DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 / OI-34): MFA untuk akun SUPER_ADMIN dan MANAGER serta step-up authentication untuk perubahan permission kritis ditempatkan pada Fase D (NFR-SEC-01a); risiko Fase A-C diterima dengan kontrol non-MFA. |
| **Encryption at rest** | Data sensitif database dan file storage dienkripsi; kunci dikelola terpisah; backup tetap terlindungi. |
| **Privacy by design** | Data dikumpulkan seperlunya, akses need-to-know, dan mekanisme lihat/perbarui/ekspor/hapus dengan identity verification dan retention/legal-hold checks. |
| **Data lifecycle** | Operational data mengikuti policy-based retention; data yang berakhir dapat diarsipkan/dihapus otomatis setelah legal/operational/hold checks; archive restricted dan anonymization bila memungkinkan. |
| **Breach response** | Deteksi, klasifikasi risiko, investigasi, containment, dokumentasi, alert, dan pemberitahuan sesuai kewajiban hukum. |
| **Regulatory compliance** | VMS mengikuti regulasi Indonesia yang relevan; review dilakukan berkala dan sebelum perubahan besar. |

## **11.2 Audit Log dan Technical Logs**

- Audit Log mencatat seluruh aktivitas penting: authentication, data changes, payment/refund/credit, RBAC, Staff operations, dan system configuration.

- Audit Log bersifat immutable, append-only, dan disimpan permanen. Koreksi dicatat sebagai event baru.

- Setiap entry menyimpan actor, timestamp, event type, target, before/after value jika relevan, reason, IP address dan User-Agent. Password, token, dan secret tidak boleh dicatat.

- Audit Log access dikendalikan RBAC; search/filter/export (CSV/PDF) tersedia. Melihat, mencari, memfilter, dan mengekspor Audit Log maupun Technical Logs juga dicatat dalam Audit Log.

- Audit Log menggunakan hash chain dan automated integrity verification. Indikasi manipulasi membuat Security Incident, evidence preservation, alert, serta penghentian sementara operasi kritis yang bergantung pada audit integrity.

- Investigasi/verifikasi dan approval pemulihan harus dilakukan pihak berbeda dengan permission/Role yang sesuai (mandatory independent approval).

- Kegagalan pencatatan: critical/sensitive actions diblokir; non-critical actions boleh berjalan dengan durable queue dan idempotent automatic retry.

- Technical/Application Logs terstruktur dan terpusat, memiliki severity DEBUG/INFO/WARNING/ERROR/CRITICAL; CRITICAL memicu alert. Retensi Technical Logs berbasis kategori, tidak permanen seperti Audit Log.

## **11.3 Non-functional targets**

| **Kategori** | **Target/arah yang telah diputuskan** |
| --- | --- |
| **Performance** | Operasi umum ≤3 detik; operasi kompleks ≤5 detik pada kondisi normal. |
| **Concurrency** | Target hingga 100 concurrent users. |
| **Performance validation** | Load Testing dan Stress Testing dengan skenario realistis; detail percentile/workload TBD. |
| **Availability** | Target uptime 99,5%; planned maintenance yang telah diumumkan dikecualikan. |
| **Recovery** | RPO maksimal 1 jam; RTO maksimal 4 jam. |
| **Backup** | Automated scheduled backup, backup copies protected, restore procedures, periodic restore testing. |
| **Degradation** | Layanan yang tidak terdampak tetap berjalan jika aman; fitur terdampak unavailable; transaksi yang bergantung pada layanan gagal diblokir. |
| **Scalability & portability** | Arsitektur dapat ditingkatkan kapasitasnya tanpa redesign penuh; dapat dijalankan di hosting yang kompatibel dengan config terpisah. |
| **Compatibility** | Responsive desktop/tablet/smartphone; modern browsers yang masih didukung keamanan. |
| **Accessibility** | Keyboard navigation, contrast memadai, labels jelas, visible focus, understandable errors. |
| **Localization** | Bahasa Indonesia utama dan English sebagai opsi; zona waktu tunggal terkonfigurasi untuk operasional. |
| **Maintainability** | Modular architecture, technical documentation, automated tests, coding standards, version control, controlled deployment. |
| **Data integrity** | Transactions, DB constraints, validation, concurrency control, idempotency. |
| **Quality/release** | Mandatory quality gates; Development, Staging, Production; testing and approval before production; rollback procedure. |

Target uptime 99,5% serta RPO/RTO berlaku untuk lingkungan produksi. Pada fase PKL, target divalidasi di staging dan melalui restore drill.

**12 • TECHNOLOGY AND TEAM**

# **12. Konteks Teknologi dan Struktur Tim**

Bagian ini merekam stack dan pembagian kerja yang saat ini menjadi konteks proyek. Detail teknis final-terutama arsitektur deployment, database model, API contract, dan provider eksternal-tetap diputuskan pada Stage 2.

## **12.1 Stack yang direncanakan**

| **Lapisan** | **Teknologi saat ini** | **Catatan** |
| --- | --- | --- |
| **Backend API** | NestJS | Menangani business logic, authentication, authorization/RBAC, booking, payment integration, dan domain services. |
| **Frontend** | Next.js | Mencakup landing page, customer-facing experience, dan dashboard internal. |
| **Database** | PostgreSQL | Database relasional untuk user, studio, booking/order, payment, inventory, credit ledger, logs, dan reporting. |
| **ORM / data access** | Prisma | Pengelolaan schema dan akses database; desain model fisik ditetapkan di Stage 2. |
| **UI components** | shadcn/ui | Library/component foundation untuk antarmuka frontend. |
| **Source control / collaboration** | GitHub | Proyek berada dalam akun GitHub AriAja17. |

| **STATUS STACK**<br>Ini adalah stack yang sudah menjadi konteks rencana kerja proyek, bukan hasil technical architecture review final. Versi, library pendukung, hosting, CI/CD, dan konfigurasi deployment akan ditentukan pada Stage 2. |
| --- |

## **12.2 Pembagian tanggung jawab tim**

| **Pihak** | **Tanggung jawab saat ini** |
| --- | --- |
| **Backend owner** | Memegang implementasi backend/API dan integrasi business logic. |
| **Frontend owner** | Memegang landing page, customer interface, dan dashboard frontend. |
| **Mentor / Product Owner** | Memberikan arahan dan memvalidasi aturan bisnis serta baseline requirement. |
| **QA / Testing** | Menyusun test plan, acceptance test, integration/performance/security test; penunjukan lead final masih perlu dikonfirmasi. |

## **12.3 Gambaran arsitektur konseptual**

| **Lapisan** | **Komponen** | **Peran** |
| --- | --- | --- |
| **Client** | Public Landing Page; Customer Portal; Manager/Staff Dashboard | Interface responsif untuk publik, pelanggan, dan pengguna internal. |
| **Application** | NestJS API | Business rules, workflow, RBAC, validation, transaction handling, integrations. |
| **Data** | PostgreSQL + Prisma | Persistent domain data, operational records, credit ledger, payment/allocation history. |
| **External services** | Payment Gateway; Email; WhatsApp | Pembayaran DP/refund dan notifikasi multi-channel; vendor/provider belum dipilih. |

**13 • DELIVERY APPROACH**

# **13. Tahapan Pengembangan Proyek**

Tahap yang sudah disepakati dalam alur kerja proyek adalah memisahkan penemuan kebutuhan dari desain dan coding. Tahapan setelah Stage 2 di bawah merupakan roadmap pelaksanaan yang disarankan, bukan seluruhnya keputusan formal yang sudah disetujui.

DISETUJUI PROJECT OWNER (Ari) 4 Des 2026. Pembagian Fase A-D adalah prioritas implementasi yang disetujui (1.261), bukan perubahan scope. Fase A mencakup authentication dasar, RBAC dasar (FR-RBAC-01 sampai FR-RBAC-07), Studio, Equipment, Availability, Booking/Order, DP via Payment Gateway mode sandbox, Landing Page, serta timely payment initiation, grace 15 menit dan deteksi late success pada FR-PAY-03/04/05 (1.270, disetujui 4 Des 2026). Late success setelah slot dilepas pada Fase A: PaymentTransaction tetap SUCCESS dan refund case `MANUAL_ACTION_REQUIRED` (NEW-C-02/1.270, DISETUJUI PROJECT OWNER (Ari) 4 Des 2026) untuk penanganan manual; refund otomatis dan retry tetap Fase B. Fase B mencakup Store Credit, cancellation, reschedule, serta refund otomatis/retry dan edge case keuangan lanjutan. **DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 (PAY-06): Store Credit hanya FASE B; Fase A tidak menerapkan Store Credit untuk DP maupun konfirmasi; field penanda bersifat kondisional Fase B (OI-40/API-15).** Fase C mencakup operasional hari-H (check-in, session, overtime, equipment handover, damage, dispute, checkout). Fase D mencakup RBAC lanjutan (FR-RBAC-08 sampai FR-RBAC-24), MFA untuk SUPER_ADMIN/MANAGER dan step-up critical permission (1.271, disetujui 4 Des 2026), notifikasi lanjutan (WhatsApp, preferensi, scheduled), laporan dan scheduled report, Audit Log hash-chain, security incident, serta hardening NFR operasional produksi. NFR cross-cutting berlaku sejak Fase A; hanya target operasional produksi berada di Fase D. Aturan sementara RBAC kritis untuk Fase A-C telah dikonfirmasi Product Owner pada 3 Desember 2026. Timezone ID sistem yang dikonfirmasi adalah Asia/Jakarta (WIB); detail penyimpanan/penampilan waktu dirinci pada Stage 2.

1.270/1.271 (DISETUJUI PROJECT OWNER (Ari) 4 Des 2026) - FR-PAY-03/04 dan deteksi late success FR-PAY-05 di Fase A; refund otomatis/retry tetap Fase B. NFR MFA akun SUPER_ADMIN/MANAGER dan step-up critical permission ditetapkan Fase D, sementara kontrol non-MFA tetap berlaku cross-cutting sejak Fase A.

| **Tahap** | **Fokus** | **Output yang diharapkan** | **Status** |
| --- | --- | --- | --- |
| **Stage 1 - Requirements & Business Rules** | Mengidentifikasi aktor, modul, functional requirements, business rules, NFR, dan edge cases. | Decision log 1.001-1.274 (1.267-1.274 disetujui Project Owner (Ari) 4 Des 2026); jawaban PO untuk 18 item review telah diintegrasikan; SRS Candidate v1.4 untuk review lintas tim. | Konsolidasi review jawaban PO dan persetujuan 21 rekomendasi Bagian A oleh Project Owner (Ari) 4 Des 2026 selesai; approval/baseline paket SRS masih menunggu review lintas tim. |
| **Stage 2 - System Design & Technical Architecture** | Menerjemahkan requirement menjadi arsitektur, ERD, API contracts, permission matrix, state model, integrations, dan deployment design. | Architecture document, ERD, API specification, technical plan, test strategy. | Persiapan dokumentasi arsitektur dimulai berdasarkan SRS Candidate; formal baseline dan implementasi tetap mengikuti approval Stage 1. |
| **Stage 3 - Implementation** | Pengembangan backend dan frontend sesuai kontrak dan pembagian tanggung jawab. | Working backend/API, landing page, customer portal, dashboard, integrations. | Roadmap yang diusulkan. |
| **Stage 4 - Integration & Verification** | Integration testing, acceptance testing, security testing, load/stress testing, restore testing, UAT. | Test evidence, defect list, UAT approval, release candidate. | Roadmap yang diusulkan. |
| **Stage 5 - Release & Operations** | Controlled deployment, monitoring, maintenance, backup/restore readiness, incident handling. | Production release, runbooks, operational monitoring and support. | Roadmap yang diusulkan. |

## **Gerbang penutupan Stage 1**

- SRS Candidate ditinjau Product Owner, Backend, Frontend, dan QA.

- Open Items yang mengubah business rules ditutup atau diberi status/owner dan target penyelesaian yang jelas.

- Backend dan Frontend menyetujui pemahaman bersama atas scope, workflow, dan acceptance criteria.

- Product Owner menyetujui SRS sebagai baseline; perubahan setelah itu mengikuti change control.

**14 • OPEN ITEMS**

# **14. Hal yang Belum Final**

Daftar berikut tidak berarti requirement utama belum diputuskan. Ini adalah rincian konfigurasi/teknis yang perlu ditentukan agar implementasi dapat dilakukan tanpa asumsi.

| **Kelompok** | **Ruang lingkup yang perlu ditentukan** |
| --- | --- |
| **Business / Finance** | Nilai/rate DP aktual serta konfigurasi fixed/percentage; tarif studio weekday/weekend/holiday; biaya admin/refund yang masih berlaku; rincian Finance untuk settlement, reversal dan rekonsiliasi. DP per Child Booking telah dikonfirmasi Product Owner (OI-06). Aturan alokasi payment pool 1.267/1.268, PAY-01/OI-33, OI-39, OI-40/API-15 dan PAY-06 DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 dan dinyatakan DITUTUP; NEW-C-02 (`MANUAL_ACTION_REQUIRED`) disetujui sebagai bagian dari 1.270/RT-001. Yang masih terbuka: nilai/rate DP aktual (OI-01; Rp50.000 hanya test-only disetujui 4 Des 2026) dan validasi legal/finance pre-launch (OI-04/05). PAY-07 (satu tender ledger: `transaction_type` + `tender_method` GATEWAY/CASH/QRIS/EDC; `compensation_payments` REFERENCES transaksi, bukan catatan uang kedua) tetap OPEN menunggu keputusan PO/Finance. |
| **Legal / Provider** | Payment Gateway provider dan kontrak API; izin pass-through gateway fee; tax/service fee category dan rate; pemetaan regulasi serta breach notification obligations. |
| **State & Data Design** | State machine Order, Child Booking, Payment, Refund, Session, Checkout, Role Request; kebijakan teknis penyimpanan/serialisasi/penampilan waktu dengan timezone Asia/Jakarta; physical data model, transaction boundaries, locking/concurrency, idempotency key. |
| **RBAC / Operations** | Final permission catalogue, role matrix, approval configuration untuk Fase D, operational boundaries Manager/Staff, lateness grace-period value, invitation link delivery/retry controls. Aturan sementara critical permission untuk Fase A-C telah dikonfirmasi Product Owner. |
| **Notifications / Reports** | Event catalogue, templates, providers, retry/fallback limits, schedule options, report retention, final KPI/report catalogue. |
| **Security / Infrastructure** | Hash algorithm and key custody, trusted checkpoints, backup frequency/PITR, off-site strategy, retention periods, log policy, monitoring thresholds. |
| **QA / Performance** | p95/p99 targets, workload mix, datasets, test duration, stress thresholds, uptime measurement formula, browser/device test matrix. |
| **Product / UX** | Landing page content, asset sources, CMS responsibilities, localization scope for email/PDF/export and generated content. |

| **CATATAN PENTING**<br>Jangan mengisi item TBD berdasarkan asumsi developer. Setiap keputusan baru yang memengaruhi business rules harus dikonfirmasi Product Owner dan direkam dalam decision log/change control. |
| --- |

**15 • REFERENCES AND DOCUMENT CONTROL**

# **15. Status Proyek Saat Dokumen Dibuat**

| **Artefak / area** | **Status** |
| --- | --- |
| **Decision Log Stage 1** | Keputusan dibahas sampai 1.274 (1.267-1.274 disetujui Project Owner (Ari) 4 Des 2026); sumber utama adalah tiga catatan percakapan yang dilampirkan/ditinjau. |
| **SRS VMS Stage 1 Candidate v1.4** | Dokumen requirement untuk cross-team review; jawaban PO dan persetujuan Project Owner (Ari) 4 Des 2026 telah diintegrasikan; belum disetujui sebagai baseline/belum baselined. |
| Project Overview v1.5 | Dokumen informasi proyek ini; bersifat informatif dan melengkapi SRS. |
| **Stage 1 closure** | Belum resmi ditutup sampai review lintas tim dan persetujuan SRS selesai. |
| **Stage 2** | Persiapan dokumentasi desain dimulai; implementasi formal mengikuti persetujuan baseline SRS. |

## **Dokumen terkait**

- VMS_SRS_Stage1_Candidate_v1_4.docx - requirement detail, business rules, NFR, acceptance criteria, traceability, dan open items; versi 1.4 Candidate, belum disetujui sebagai baseline/belum baselined; persetujuan 4 Des 2026 telah diintegrasikan.

- Decision Log Stage 1 (1.001-1.266) - sumber historis keputusan yang dikonfirmasi; keputusan 1.267-1.274 telah DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 dan tercatat di SRS v1.4 Candidate.

## **Aturan penggunaan dokumen**

Project Overview ini membantu pembaca memahami produk dan konteks tim. Dokumen ini bukan pengganti SRS. Detail normatif, acceptance criteria, status keputusan, dan perubahan requirement harus ditelusuri ke SRS dan decision log resmi. Ketika SRS disetujui sebagai baseline, seluruh perubahan requirement berikutnya perlu melalui proses change control yang disepakati tim.

## **Persetujuan proyek**

| **Peran** | **Nama** | **Tanggal / status** |
| --- | --- | --- |
| Product Owner / Mentor | [Diisi tim] | Belum disetujui |
| Backend Lead | [Diisi tim] | Belum disetujui |
| Frontend Lead | [Diisi tim] | Belum disetujui |
| QA / Test Lead | [Diisi tim] | Belum disetujui |

**16 • PROJECT TEAM AND GITHUB WORKSPACE**

# **16. Konteks Tim, Repository, dan Kolaborasi GitHub**

Bagian ini melengkapi gambaran produk dengan konteks kerja tim yang berasal dari diskusi bersama mentor dan kesepakatan tim. Status “dipilih” menunjukkan keputusan yang telah disampaikan; status “usulan” berarti pola kerja yang disarankan dan masih perlu disepakati/diatur saat repository disiapkan.

## **16.1 Struktur aplikasi dan repository**

Tim memilih model monorepo: satu project repository GitHub memuat tiga bagian aplikasi yang sejak awal disebut mentor, yaitu API, landing page, dan dashboard. Model ini menyatukan riwayat perubahan serta memudahkan koordinasi lintas aplikasi. Nama project repository di bawah akun GitHub belum dikonfirmasi pada dokumen ini.

| **Bagian aplikasi** | **Teknologi / fungsi** | **Ownership** |
| --- | --- | --- |
| **API** | NestJS. Menyediakan business logic, authentication/authorization, RBAC, availability, booking, transaksi, dan integrasi layanan eksternal. | Backend Developer (Ari) |
| **Landing Page** | Next.js. Menampilkan informasi studio dan mendukung customer-facing booking flow sesuai scope produk. | Frontend Developer ([nama frontend developer - diisi tim]) |
| **Dashboard** | Next.js + shadcn/ui. Antarmuka internal untuk Manager dan Staff; navigasi dan aksi mengikuti RBAC. | Frontend Developer ([nama frontend developer - diisi tim]) |
| **Database / ORM** | PostgreSQL sebagai database; Prisma sebagai ORM/data access layer. | Backend owner; desain akhir dibahas bersama pada Stage 2. |

**Contoh pemetaan folder yang direkomendasikan (belum diklaim sebagai struktur repository yang sudah dibuat):**

studio-vms/<br>├── apps/<br>│ ├── api/<br>│ ├── landing-page/<br>│ └── dashboard/<br>├── docs/<br>└── .github/workflows/spike.yml (jika pipeline disiapkan)

| **STATUS STRUKTUR REPOSITORY**<br>Monorepo sudah dipilih. Susunan folder di atas adalah rekomendasi implementasi untuk memetakan api, landing page, dan dashboard ke satu repository; penamaan akhir, package manager/workspaces, dan konfigurasi local environment akan diputuskan saat Stage 2/setup. |
| --- |

## **16.2 GitHub owner dan kepemilikan**

| **Item** | **Informasi proyek** |
| --- | --- |
| **GitHub owner** | AriAja17 |
| **Group URL** | https://github.com/AriAja17 |
| **Group ownership** | Saat ini group dimiliki/diadministrasikan oleh Frontend Developer. Pengaturan ini diterima oleh tim dan tidak mengubah pembagian ownership pekerjaan backend/frontend. |
| **Project repository** | Satu repository monorepo akan ditempatkan di dalam group tersebut; nama/path project belum dikonfirmasi. |
| **Anggota pengembang** | 2 orang: Backend Developer (Ari) dan Frontend Developer ([nama frontend developer - diisi tim]). Mentor memberi arahan dan memvalidasi kebutuhan. |

Owner adalah kewenangan administratif di GitHub. Tanggung jawab teknis tetap mengikuti pembagian kerja tim; Backend Developer tidak harus menjadi Owner agar dapat mengembangkan API selama level akses project yang diberikan mencukupi.

## **16.3 Pembagian tanggung jawab dua anggota**

| **Area** | **Backend Developer (Ari)** | **Frontend Developer ([nama frontend developer - diisi tim])** |
| --- | --- | --- |
| **Primary ownership** | apps/api - NestJS dan layanan backend. | apps/landing-page dan apps/dashboard - Next.js dan shadcn/ui. |
| **Core work** | Prisma/PostgreSQL, integrasi RBAC, authentication/authorization, domain services, availability, booking, payment/business rules, API validation, dan backend tests. | Public studio pages, customer booking experience, dashboard Manager/Staff, component/UI system, responsive behavior, API consumption, dan frontend tests. |
| **Shared responsibility** | Menyepakati API contract, melakukan integration testing, review lintas kode, memperbarui dokumentasi, dan validasi terhadap SRS. | Menyepakati API contract, melakukan integration testing, review lintas kode, memperbarui dokumentasi, dan validasi terhadap SRS. |
| **Mentor / stakeholder** | Memberikan arahan proyek PKL dan memvalidasi kebutuhan/baseline bisnis. | Memberikan arahan proyek PKL dan memvalidasi kebutuhan/baseline bisnis. |

| **API CONTRACT MENJADI TITIK KOLABORASI**<br>Backend dan frontend perlu menyepakati endpoint, request/response shape, status code/error format, authentication flow, dan permission behavior sebelum integrasi. UI tidak boleh mengasumsikan struktur data yang berbeda dari kontrak API; contoh payload harus mengikuti kontrak yang disetujui. |
| --- |

## **16.4 Integrasi awal RBAC**

Tim memilih untuk mengintegrasikan implementasi RBAC dari repository milik Frontend Developer, “Marrwertz/RBAC-Project”, langsung ke NestJS API VMS. RBAC tidak dijalankan sebagai microservice atau backend terpisah. Source tersebut menjadi basis integrasi yang perlu diaudit dan diadaptasi sebelum digabungkan dengan domain model VMS.

- Model User, Role, Permission, relasi Role-Permission, dan komponen akses yang relevan akan diselaraskan dengan schema Prisma dan model bisnis VMS.

- Authentication/JWT strategy, permission guard, dan decorator/metadata akses perlu disesuaikan dengan alur autentikasi dan endpoint VMS.

- Authorization harus ditegakkan pada backend API. Menyembunyikan menu atau tombol pada frontend tidak menggantikan validasi permission di server.

- Tidak menyalin seluruh repository secara otomatis: komponen contoh yang tidak diperlukan perlu ditinjau, dan perubahan schema harus digabungkan secara terencana.

## **16.5 Usulan workflow kolaborasi GitHub**

Workflow berikut merupakan usulan praktis untuk tim dua orang berdasarkan keinginan menggunakan GitHub sebagai lingkungan kolaborasi. Pengaturan branch protection, approval, dan pipeline perlu diterapkan/ditinjau oleh Owner pada saat repository disiapkan.

| **Tahap** | **Praktik yang disarankan** |
| --- | --- |
| **1. Issue** | Setiap pekerjaan dicatat sebagai GitHub Issue dengan tujuan, scope, owner, dependency, dan acceptance criteria. |
| **2. Branch** | Buat branch khusus untuk satu pekerjaan dari main; contoh: feat/api-studio-management, feat/dashboard-booking, feat/landing-studio-catalog, fix/booking-overlap. |
| **3. Development** | Developer mengerjakan area ownership masing-masing, menjalankan lint/test/build yang relevan, dan menghindari perubahan lintas area tanpa koordinasi. |
| **4. Merge Request** | Buka MR menuju main, tautkan Issue, jelaskan perubahan, risiko, bukti testing, dan dampak API/database. |
| **5. Cross-review** | Anggota lain meninjau perubahan. Perubahan API yang berdampak ke frontend harus dikomunikasikan dan API contract diperbarui. |
| **6. Pipeline & merge** | Jalankan pemeriksaan otomatis (lint, test, build) sesuai aplikasi yang berubah. Merge dilakukan setelah review dan checks lulus. |
| **7. Main branch** | Rekomendasi: lindungi main dan hindari direct push. Gunakan PR sebagai jalur integrasi utama; konfigurasi aktual mengikuti kemampuan GitHub repository/owner. |

Pola branch sederhana lebih cocok daripada workflow yang terlalu berat untuk dua pengembang. Nama branch, aturan commit (misalnya Conventional Commits), jumlah reviewer, dan aturan merge final masih perlu disepakati bersama.

## **16.6 Local development environment - hal yang perlu diputuskan**

| **Item** | **Arah saat ini / status** |
| --- | --- |
| **Runtime dan package manager** | Node.js diperlukan untuk NestJS/Next.js; versi Node.js dan package manager belum diputuskan. |
| **Local PostgreSQL** | PostgreSQL digunakan sebagai database. Cara menjalankan local database (misalnya Docker Compose atau instalasi lokal) belum diputuskan. |
| **Environment secrets** | Setiap developer sebaiknya memakai file environment lokal; repository hanya menyimpan contoh variable tanpa credential asli. Detail nama variable dan secret storage ditetapkan pada setup. |
| **Prisma migrations** | Migration dan perubahan schema harus dikomunikasikan, direview, dan masuk Git bersama code yang menggunakannya. |
| **CI/CD** | Pipeline GitHub untuk lint, tests, dan builds direncanakan sebagai quality check; konfigurasi dan runner belum ditetapkan. |
| **API documentation** | Kontrak API harus terdokumentasi dan konsisten dengan frontend; tool/format final akan dipilih pada Stage 2. |

## **16.7 Status kerja sama dan keputusan yang masih terbuka**

| **Topik** | **Status** |
| --- | --- |
| **Tema proyek** | Diputuskan: aplikasi untuk mengelola penyewaan studio. |
| **GitHub owner** | Diputuskan: kepemilikan administratif GitHub owner berada pada Frontend Developer. |
| **Repository model** | Diputuskan: monorepo, satu project repository untuk API, landing page, dan dashboard. |
| **RBAC integration** | Diputuskan: integrasi RBAC langsung ke backend NestJS VMS dari repository RBAC milik Frontend Developer. |
| **Team ownership** | Diputuskan: Backend Developer memegang backend/API; Frontend Developer memegang frontend landing page dan dashboard. |
| **Repo project name/path** | Belum dikonfirmasi. |
| **GitHub member access level** | Belum dikonfirmasi untuk masing-masing anggota. |
| **Branch protection, MR approval, CI runners** | Usulan workflow; perlu dikonfigurasi oleh Owner dan disepakati tim. |
| **Node/package manager, Docker/local database setup** | Belum diputuskan; dibahas pada Stage 2/setup. |

| **JANGAN CAMPURKAN KEPUTUSAN DENGAN USULAN**<br>Monorepo, integrasi RBAC langsung ke API, GitHub account yang digunakan, dan pembagian backend/frontend berasal dari keputusan tim. Detail branch protection, tooling monorepo, Docker, package manager, dan pipeline di atas adalah usulan/setup items sampai disetujui serta diterapkan. |
| --- |

*Riwayat revisi: v1.1 (3 Desember 2026) - melengkapi mandat mentor, konteks PKL, struktur monorepo, GitHub account/workflow, pembagian ownership dua developer, dan rencana integrasi RBAC.*

Riwayat revisi: v1.2 (3 Desember 2026) - pembaruan walk-in assisted booking, tier cancellation, timer DP dan resource hold, Child Booking studio sama, granularity jam mulai, alokasi pembayaran, label NFR, dan usulan prioritas fase. SRS v1.2 Candidate tetap belum disetujui/belum baselined.

Riwayat revisi: v1.3 (3 Desember 2026) - pemetaan fase NFR cross-cutting, penetapan fase lima FR, aturan sementara RBAC kritis, pengecualian verifikasi email pada assisted booking, pembaruan Store Credit untuk cancellation >=24 jam, komponen nilai Child Booking, dan daftar item menunggu konfirmasi. SRS v1.2 Candidate tetap belum disetujui/belum baselined.

Riwayat revisi: v1.4 (3 Desember 2026) - mengintegrasikan 18 jawaban Product Owner, menetapkan DP per Child Booking, timezone Asia/Jakarta (WIB), default granularity 15 menit, maksimum satu Order PENDING_PAYMENT aktif per Customer, larangan pengecualian minimum booking 2 jam untuk walk-in oleh Staff, serta menutup OI yang telah dijawab. SRS v1.3 Candidate tetap belum disetujui/belum baselined.

Riwayat revisi: v1.5 (3 Desember 2026) - sinkronisasi hasil technical review Stage 2: alokasi DP langsung dan ABOVE_DP proporsional masih usulan 1.267, atribusi fee_share masih usulan 1.268, definisi provider_initiated_at usulan 1.269, pemindahan edge-case payment ke Fase A usulan 1.270, pemisahan MFA Fase D usulan 1.271, serta referensi NFR cross-cutting dan SRS v1.4 Candidate. Dokumen tetap belum disetujui/belum baselined.
Riwayat revisi: v1.5 (pembaruan 4 Desember 2026) - propagasi persetujuan Project Owner (Ari) atas seluruh 21 rekomendasi Bagian A: 1.261, 1.267-1.274, PAY-01/OI-33, OI-39, OI-40/API-15, PAY-06, OI-01, OI-04/05, OI-12/13, OI-32, RT-001/016/018/019. OI-33/OI-39/OI-40 ditutup; keputusan 1.254-1.266 tidak diubah; status paket tetap belum disetujui sebagai baseline/belum baselined.

Riwayat revisi: v1.5 (pembaruan hosting 4 Desember 2026) - seluruh referensi repository/workflow diperbarui dari GitLab ke GitHub sesuai arahan Project Owner setelah migrasi remote. Perubahan ini bersifat administratif pada lokasi repository/CI dan TIDAK mengubah keputusan bisnis, status dokumen, maupun isi persetujuan 4 Desember 2026.

**APPENDIX • GLOSSARY**

# **Lampiran A - Glosarium**

Stage 2 technical review Open Items baru: OI-33 Gateway Fee per Child Booking (DITUTUP 4 Des 2026; GROSS-TO-NET kanonik); OI-34 MFA coverage (disetujui 4 Des 2026; Fase D); OI-35 expiry link verification/password setup (disetujui 4 Des 2026; 24 jam, sekali pakai, hash); OI-36 operating hours lintas tengah malam (disetujui 4 Des 2026; tidak melintasi tengah malam); OI-37 rate limit endpoint publik; OI-38 penamaan tabel sesi autentikasi vs operasional; OI-39 penanganan pembayaran DP parsial sebelum seluruh DP Order terpenuhi (DISETUJUI 4 Des 2026: atribusi interim deterministik — start time Child Booking paling awal, tie-break ID stabil; tidak ada konfirmasi sebelum total DP penuh; DITUTUP); OI-40 urutan penerapan Store Credit (Fase B) terhadap submit dan inisiasi Gateway (DITUTUP 4 Des 2026; Store Credit FASE B SAJA). Seluruh 1.267-1.274 telah DISETUJUI PROJECT OWNER (Ari) 4 Des 2026.

| **Istilah** | **Definisi** |
| --- | --- |
| **Advance Booking** | Ketentuan bahwa waktu mulai paling awal adalah 2 jam setelah pemesanan dibuat. |
| **Audit Log** | Catatan permanen aktivitas penting, perubahan data, transaksi, dan tindakan pengguna/sistem. |
| **Buffer Time** | Jeda 2 jam setelah sesi pada studio yang sama untuk cleaning dan preparation. |
| **Child Booking** | Satu pemesanan untuk satu studio di dalam sebuah Order. |
| **DP** | Down Payment / uang muka yang dibayar untuk memenuhi persyaratan awal booking. |
| **Equipment Add-on** | Peralatan tambahan berbayar yang disewa bersama booking studio. |
| **Grace Period** | Waktu toleransi keterlambatan yang dapat dikonfigurasi Manager sebelum penetapan No-Show. |
| **Manager** | Role pengelola bisnis dan supervisi operasional studio. |
| **Multi-Studio Order** | Satu Order yang menampung beberapa Child Booking, dengan jadwal yang dapat berbeda atau bersamaan. |
| **Order** | Transaksi induk untuk mengelola beberapa Child Booking dan settlement yang disatukan. |
| **Payment Gateway Fee** | Biaya provider untuk transaksi Gateway; dibedakan dari nilai DP/principal. |
| **Price Snapshot** | Rekaman harga dan komponen biaya pada saat booking dikonfirmasi atau diubah melalui reschedule. |
| **RBAC** | Role-Based Access Control: pengaturan hak akses berdasarkan Role dan Permission. |
| **RPO** | Recovery Point Objective; target maksimum kehilangan data yang dapat ditoleransi. |
| **RTO** | Recovery Time Objective; target maksimum waktu pemulihan layanan. |
| **Store Credit** | Saldo non-cashable yang dapat digunakan untuk pembayaran booking dan berlaku 60 hari sejak diterbitkan. |
| **Strict Settlement** | Kewajiban kompensasi yang telah dikonfirmasi harus diselesaikan sebelum checkout selesai. |
| **Super Admin** | Role system-level untuk pengelolaan sistem dan governance tingkat tertinggi. |
| **Staff** | Role petugas operasional studio. |
| **Technical Logs** | Log aplikasi/teknis untuk debugging, monitoring, dan incident investigation; berbeda dari Audit Log. |



