# VMS Stage 2 - Recommendation Register & Action Plan v0.1

**Tanggal:** 4 Desember 2026  
**Status:** Working document - Candidate, bukan persetujuan PO dan bukan baseline  
**Basis:** VMS Stage 2 Post-Revision Technical Review v0.2 dan Clarification & Decision Register v0.1 yang diserahkan Project Owner.

> **Penting:** Dokumen ini berisi rekomendasi untuk memudahkan keputusan. Ini bukan jawaban Product Owner, bukan keputusan Finance, dan bukan persetujuan teknis Backend/QA. Kolom keputusan final dan bukti persetujuan harus tetap diisi oleh pemilik kewenangan. Keputusan 1.254-1.266 tidak diubah.

## 1. Kesimpulan dan cara kerja

Proyek masih berada pada tahap persiapan dokumentasi. Belum ada source code atau project scaffold yang diserahkan untuk direview. Karena itu, temuan tentang repository, toolchain, database lokal, pipeline, email, dan QA environment dinilai berdasarkan bukti yang tersedia, bukan dianggap sebagai kegagalan implementasi.

Rekomendasi saya adalah:

1. Selesaikan keputusan uang dan lifecycle booking terlebih dahulu, terutama PAY-01, OI-39, dan OI-40.
2. Lakukan technical design correction untuk DB-09, audit, scheduler, API contract, dan permission mapping. Tidak perlu menunggu project scaffold untuk menyelesaikan desain ini.
3. Pertahankan semua proposal 1.267-1.274 sebagai usulan sampai PO memberi konfirmasi tertulis.
4. Setelah jawaban pemilik keputusan tercatat, sinkronkan SRS dan seluruh dokumen desain menjadi versi berikutnya.
5. Coding readiness hanya boleh PASS setelah ada bukti nyata, misalnya prototype concurrency berhasil, clean-clone migration berhasil, dan CI green. Dokumen usulan saja tidak cukup.

## 2. Rekomendasi keputusan untuk PO, Finance, dan Manager

| Prioritas | ID | Rekomendasi yang saya sarankan | Alasan / batasan | Tetap perlu persetujuan |
|---|---|---|---|---|
| Critical | PAY-01 / OI-33 | Gunakan satu model gross-to-net: catat `gross_collected_amount`, `gateway_fee_amount`, dan `net_principal_amount = gross_collected_amount - gateway_fee_amount`. Alokasi Child Booking dan Store Credit menggunakan net principal. `fee_share` hanya atribut rekonsiliasi per Child Booking dan **tidak boleh dikurangkan lagi** dari nilai yang sudah net. | Menghilangkan potensi fee dipotong dua kali. Jika sumber pool disebut net, jangan mengurangkan fee_share lagi. Jika pool gross, kurangi fee sekali sebelum alokasi principal. OI-04/OI-05 tetap menentukan apakah fee ditanggung Customer atau bisnis dan bagaimana ditampilkan. | PO + Finance |
| Critical | OI-39 | Catat pembayaran DP parsial pada tingkat Order sampai total DP terpenuhi. Untuk atribusi interim, gunakan urutan Child Booking berdasarkan waktu mulai paling awal, lalu ID stabil sebagai tie-breaker; penuhi kewajiban DP child satu per satu. Tidak ada Child Booking yang dikonfirmasi sebelum total DP Order terpenuhi. Jika deadline/grace habis dan DP belum penuh, Order tidak dikonfirmasi dan slot dilepas. Rekomendasi perlakuan dana parsial: refund ke metode asal, dikurangi fee yang memang tidak dapat dikembalikan; Fase A berupa antrean tindakan manual, Fase B dapat mengotomatisasi sesuai provider. | Ini rekomendasi untuk deterministic allocation, bukan keputusan lama. Pilihan refund vs Store Credit pada Order yang tidak pernah confirmed wajib disetujui PO/Finance. | PO + Finance + Backend |
| High | OI-40 / API-15 | Letakkan Store Credit pada Fase B. Dalam Fase B, Customer memilih jumlah Store Credit pada submit Order; sistem mengunci/aplikasikan credit secara atomik sebelum menghitung sisa Gateway. Jika Store Credit menutup DP penuh, buat transaksi internal `STORE_CREDIT` berstatus `SUCCESS` dan tidak membuat Gateway attempt. Jika masih ada sisa, quote dan initiate hanya untuk sisa Gateway. | Satu urutan konsisten dan tidak membuat transaksi Gateway bernilai nol. Fase A tidak perlu menerapkan Store Credit. | PO + Finance + Backend |
| High | PAY-06 | Tegaskan Store Credit = Fase B. Field `storeCreditApplied` tidak dikirim pada Fase A; pada Fase B field muncul pada response submit/quote. | Menghindari kontrak Fase A bergantung pada fitur Fase B. | PO + Backend + Frontend |
| High | 1.267 | Setujui usulan sebagaimana tertulis: DP setiap Child Booking dialokasikan langsung sebesar kewajiban DP child; total DP Order harus lunas sebelum semua Child Booking dikonfirmasi; tidak ada konfirmasi parsial; alokasi proporsional hanya untuk ABOVE_DP; DP hangus = kewajiban DP child yang dibatalkan. | Selaras dengan DP per Child Booking yang telah dikonfirmasi sebelumnya; masih perlu keputusan tertulis untuk proposal 1.267. | PO |
| High | 1.268 | Revisi proposal agar `fee_share` diatribusikan untuk rekonsiliasi dan hanya dikurangkan sekali dalam gross-to-net. Store Credit harus sama dengan principal net yang eligible untuk dikreditkan, bukan net principal yang sudah bersih dikurangi fee_share untuk kedua kalinya. | Proposal K2 versi sekarang berpotensi bertentangan dengan net pool. Perlu penyelarasan eksplisit sebelum 1.268 dikonfirmasi. | PO + Finance |
| High | 1.269 | Setujui definisi initiated: transaksi internal dibuat `CREATED` saat Order submit; attempt baru `PENDING` setelah Gateway menerima permintaan metode terpilih dan mengembalikan provider reference; simpan `provider_initiated_at`. | Membedakan pencatatan internal dari pembayaran yang benar-benar diterima Gateway. | PO |
| High | 1.270 | Setujui Fase A untuk timely initiation, grace 15 menit, dan deteksi late success. Late success setelah hold dilepas tidak mengonfirmasi booking; buat kasus tindak lanjut `MANUAL_ACTION_REQUIRED`. Refund otomatis dan retry tetap Fase B. | Lebih aman untuk Fase A tanpa menjanjikan refund otomatis sebelum provider dipilih. | PO |
| High | RT-001 | Koreksi Overview agar refund otomatis tidak ditampilkan sebagai perilaku Fase A. Fase A = deteksi + antrean manual; auto-refund/retry = Fase B. | Konsistensi dengan FR-PAY-05 dan usulan 1.270. | PO + Backend + QA |
| High | 1.271 / OI-34 | Setujui MFA untuk SUPER_ADMIN dan MANAGER, serta step-up untuk perubahan permission kritis pada Fase D. Fase A-C mempertahankan password policy, brute-force protection, dan Audit Log sebagai kontrol minimum. | Cakupan dan penundaan MFA merupakan perubahan fase/security scope. | PO + Security |
| High | 1.272 / OI-35 | Setujui tautan verification/password setup berlaku 24 jam, sekali pakai, dan hanya token hash disimpan di database. | 24 jam adalah usulan, bukan ketentuan yang telah disetujui. | PO + Security |
| Medium | 1.273 / OI-36 | Untuk versi pertama, larang jam operasional studio melewati tengah malam (`opens_at < closes_at` pada hari yang sama). | Sederhana untuk availability dan laporan harian; dukungan overnight dapat ditambahkan kemudian melalui change control. | PO + Manager |
| Medium | 1.274 / OI-27 | Batasi pilihan granularity ke set tertutup `{1, 15, 30, 60}` menit. Rekomendasi default tetap 15 menit, Manager dapat mengubah per studio. | Memperjelas nilai contoh sebelumnya menjadi enum yang tervalidasi. | PO + Manager |
| High | OI-12 / SEC-05 | Pertahankan enam critical permission dari FR-RBAC-07 sebagai daftar kanonik. Permission baca, payment initiate, account read, dan notification harus memiliki kode atomik dan dipetakan ke endpoint. Jangan otomatis menaikkan semuanya menjadi Critical; klasifikasikan sebagai Sensitive atau Non-critical berdasarkan dampak. | Critical list tidak boleh berubah hanya karena katalog teknis ditambah. | PO + Security |
| High | OI-13 | Gunakan default role proposal: Super Admin untuk RBAC/system governance; Manager untuk studio, equipment, resource blocks, DP config, assisted booking, staf dan laporan operasional; Staff untuk assisted booking dan operasi harian; Customer hanya data dan transaksi miliknya. Terapkan melalui permission matrix, bukan hard-code hierarki. | Role dapat memiliki multiple roles dan permission efektif tetap mengikuti RBAC yang sudah ditentukan. | PO + Operations |
| Medium | OI-01 | Pertahankan Rp50.000 per Child Booking hanya sebagai test configuration sandbox. Rekomendasi desain konfigurasi: global default dengan optional override per studio; batas min/max dan nilai bisnis tetap kosong sampai PO/Finance menetapkan. | Tidak boleh dipakai sebagai harga DP produksi. | PO + Finance |
| Medium | OI-04 / OI-05 | Jangan tetapkan perlakuan pajak, biaya layanan, atau pass-through Gateway Fee dari asumsi teknis. Minta PO/Finance (dan Legal bila tersedia) menetapkan komponen harga, pihak penanggung fee, dan bukti disclosure. | Hal ini punya dampak kontraktual/keuangan dan bukan kewenangan technical writer. | PO + Finance (+ Legal) |
| Medium | OI-32 / 1.266 | Pertahankan basis nilai Child Booking: subtotal studio + equipment pada Price Snapshot; Gateway Fee tidak termasuk. Minta PO menulis ulang jawaban lengkap untuk bukti formal, tanpa mengubah makna keputusan yang sudah dicatat SRS. | Jawaban lembar sebelumnya terpotong; teks SRS dan jejak keputusan tetap dipertahankan. | PO + Finance |
| Medium | RT-016 | Pisahkan NFR lintas fase dari target produksi: kontrol keamanan/privacy dasar yang dibutuhkan untuk menjalankan dev/staging tetap berlaku sejak Fase A; target uptime produksi, DR, backup/restore produksi, scale, dan monitoring enterprise tetap Fase D. Susun tabel NFR per lingkungan. | Menghindari label Fase D yang salah dibaca sebagai izin mengabaikan keamanan dasar. | PO + Security + Backend |
| Low | RT-018 | Hapus kalimat pengecualian durasi/paket/equipment dari Overview atau tandai sebagai catatan non-normatif yang tidak berlaku sampai ada keputusan baru. Rekomendasi: hapus dari Overview v1.6 karena tidak punya sumber di SRS. | Jangan menciptakan aturan reschedule baru melalui Overview. | PO + Backend |
| Medium | 1.261 | Pertahankan 1.261 sebagai usulan prioritas A-D. Sinkronkan tambahan Fase A pada 1.270 dan pecahan kerja A-alpha/beta/gamma tetap sebagai rencana teknis, bukan business scope yang disetujui. | Penjadwalan rinci masih perlu estimasi dua developer. | PO |

## 3. Rekomendasi teknis untuk Backend, Frontend, QA, dan Security

| ID temuan / OI | Rekomendasi teknis | Kriteria penerimaan minimum | Owner |
|---|---|---|---|
| DB-09 / OI-26 | Jadikan satu sumber reservasi otoritatif untuk temporary hold dan confirmed occupancy, misalnya `resource_reservations` yang mengacu ke Order/Child Booking dan resource. Jangan mengandalkan constraint terpisah pada `resource_holds` dan `child_bookings`. Studio memakai exclusion constraint pada `(studio_id, blocked_range)`; equipment memakai row lock berurutan per `equipment_id` dan menghitung kuantitas overlap dalam transaksi yang sama. | Prototype lintas tabel/lintas Customer membuktikan tepat satu pemenang; buffer 2 jam diperhitungkan; equipment tidak pernah melebihi quantity; race hold-vs-confirm diuji. OI-26 hanya ditutup dengan bukti test. | Backend + QA |
| DB-10 | Tambahkan CHECK XOR untuk memastikan tepat satu sumber alokasi diisi (`gateway_transaction_id` atau `store_credit_application_id`), bukan keduanya dan bukan kosong. | Test insert valid, dua sumber, tanpa sumber; dokumentasikan SQL migration manual bila Prisma tidak dapat menyatakan constraint. | Backend + QA |
| DB-11 | Pecah `report_definitions`, `report_schedules`, dan `report_kpi_selections` menjadi entitas terpisah jika kebutuhan relasi tetap seperti di dokumen. | ERD menunjukkan cardinality dan lifecycle tiap entitas secara eksplisit. | Backend + PO/QA |
| OI-38 | Gunakan nama tabel `auth_sessions` untuk autentikasi; hindari `sessions` generik yang dapat disalahartikan sebagai sesi operasional booking. | Semua referensi DDD/API/SAD memakai satu nama kanonik. | Backend |
| OI-08 / SM-03 | Tetapkan Child Booking sebagai sumber state bisnis utama dan Order sebagai agregat dengan status ringkasan yang dipetakan secara eksplisit. Gunakan state minimum Phase A yang sudah tercantum; jangan menambah status parent baru tanpa kebutuhan dan persetujuan. Catat reason code `PAYMENT_TIMEOUT`. | Tabel transisi mencakup Order, Child Booking, alasan perubahan, actor, job/event pemicu, dan efek resource. | Backend + QA + PO |
| NEW-C-01 | Simpan `grace_expires_at` secara eksplisit pada konteks Order/payment attempt. Jangan bergantung pada derivasi waktu yang tidak tersimpan. | Job `grace_expiry` hanya berjalan jika provider_initiated_at < deadline dan state masih eligible; uji restart worker dan keterlambatan job. | Backend + QA |
| NEW-C-02 | Jangan jadikan `REFUND_REQUIRED` sebagai status PaymentTransaction. Buat `refund_cases.status = MANUAL_ACTION_REQUIRED` (atau istilah setara yang disepakati) sehingga payment tetap merekam `SUCCEEDED` sementara kasus refund merekam tindakan yang belum selesai. | Satu refund case dapat ditugaskan, diselesaikan, diaudit, dan tidak mengubah fakta bahwa Gateway pernah sukses. | Backend + QA; PO untuk istilah bisnis |
| API-10 / API-13 | Gunakan satu flow assisted: staff authorized melakukan find-or-create Customer, lalu membuat Order dengan `customerId`. `bookingChannel` diturunkan dari authenticated principal/server context, bukan payload. DTO memakai allowlist. | Negative test Customer biasa mencoba channel ASSISTED atau customerId orang lain harus 403; assisted create harus membutuhkan permission spesifik. | Backend + Frontend + Security + QA |
| API-11 / OI-37 | Terapkan rate limit pada login, register, forgot password, assisted lookup, public catalog, dan availability. Angka final ditetapkan Backend/Security setelah pengujian beban. | Ada per-route policy, response 429, observability, dan test brute-force/abuse. | Backend + Security |
| API-12 / OI-12 | Tambahkan kolom permission code eksplisit untuk setiap endpoint. | Tidak ada endpoint mutasi internal tanpa permission/ownership rule; test 401, 403, dan cross-customer access. | Backend + Security + QA |
| API-14 | Tetapkan idempotency scope `(principal, method + route template, key)`, retensi minimum 48 jam, request hash, response replay untuk payload identik, 422 untuk key sama dengan body berbeda, dan 409 untuk request yang masih berjalan. Quote yang punya expiry perlu aturan tersendiri dan tidak boleh me-replay quote kedaluwarsa sebagai valid. | Concurrent same-key, payload mismatch, retry setelah timeout, dan expiry quote diuji. | Backend + QA |
| API-17 | Gunakan satu envelope pagination `{data, meta:{page,pageSize,total}}` untuk list internal dan satu error envelope dengan kode 400/401/403/404/409/422/429. | Contoh API dan frontend contract test konsisten. | Backend + Frontend + QA |
| API-09 | Tambahkan endpoint governance RBAC untuk role request lifecycle Fase D sesuai FR-RBAC-08..24 dan state model. | Setiap transisi memiliki permission, actor, approval threshold, expiry, dan audit. | Backend + Frontend + PO |
| API-16 | Lengkapi GET/list untuk pending approvals, check-in, overtime, dispute, dan full balance. | UI tidak perlu mengambil data dari endpoint POST atau membaca tabel secara langsung. | Backend + Frontend + Operations |
| PAY-03 / PAY-04 | Pisahkan enum status Provider Payment, internal PaymentTransaction, Refund, dan Order/Child Booking. `EXPIRED` harus dipetakan tanpa menghilangkan status internal. | Mapping provider ditetapkan per provider setelah OI-03; state terminal tidak mundur oleh webhook lama. | Backend + QA + PO/Finance |
| PAY-05 | Persist semua webhook event, deduplicate provider event ID, simpan provider timestamp, dan terapkan state transition monotonic. Inquiry menjadi mekanisme rekonsiliasi jika event out-of-order/unknown; tidak boleh membiarkan event lama menimpa final state. | Uji webhook duplicate, out-of-order, stale timestamp, inquiry vs webhook, dan replay. | Backend + QA + Finance |
| PAY-07 | Gunakan satu transaction/tender ledger. `payment_transactions` menyimpan `transaction_type` dan `tender_method` (Gateway, cash, QRIS, EDC); `compensation_payments` mereferensikan transaksi tersebut, bukan membuat pencatatan uang ganda. | Rekonsiliasi satu kali per tender; test kasir dan kompensasi tidak menggandakan pemasukan. | Backend + Finance |
| SEC-05 / OI-12 | Tambahkan permission atomik untuk `role:read`, `permission:read`, `payment:initiate`, `account:read`, notification actions, dan scope equipment yang jelas. Jangan menandai semua permission tambahan Critical. | Matrix → endpoint → guard → test matrix saling konsisten. | Backend + Security + PO |
| SEC-07 | Terapkan fail-closed untuk perubahan permission kritis: business mutation dan audit append harus terjadi dalam satu transaksi DB; jika audit insert gagal, mutation rollback. | Failure injection membuktikan perubahan kritis tidak commit tanpa audit. | Backend + Security + QA + PO |
| SEC-08 | Standarkan permission key sebagai lowercase `resource:action[:scope]`, gunakan pemisah `:` antarsegmen dan satu bentuk casing untuk segmen; hindari campuran underscore/hyphen tanpa aturan. Pecah bundled permission kecuali ada alasan eksplisit. | Tidak ada slug duplikat/alias tak terdokumentasi; seed dan API memakai kode yang sama. | Backend + Security |
| ARCH-01 | Scheduler awal boleh menggunakan tabel `scheduled_jobs` dan worker di NestJS tanpa Redis/queue tambahan. Tambahkan `locked_until`, `locked_by`, `attempts`, `next_attempt_at`, `failed_at`, `correlation_id`, error summary, dan lease recovery. | Dua worker bersamaan tidak menjalankan job yang sama; stale lock pulih; retry/backoff/max-attempt dan failed queue dapat diamati. | Backend + QA/Infra |
| WEBHOOK | Verifikasi signature dari raw body sebelum parsing/normalisasi; gunakan anti-replay event ID/timestamp; persist event sebelum ACK; ACK hanya setelah durable write; handler idempotent. | Invalid signature ditolak; replay ditolak/didedupe; provider retry tidak menggandakan efek. | Backend + Security + QA |
| WEBHOOK-DEV | Gunakan tunnel yang disetujui tim untuk path webhook saja; rotasi URL/secret dan jangan expose DB/admin routes. | Ada instruksi lokal yang reproducible dan daftar endpoint publik terbatas. | Backend + Security/group owner |
| INT-04 / NEW-H-05 | Tetapkan JSON structured log baseline: timestamp, level, correlationId, actor, action, target, outcome, error code, duration, redaction. | Test memastikan password, token, payment secrets, dan data sensitif tidak masuk log. | Backend + QA/Infra + Security |
| SM-19 / SM-20 | Tambahkan race/concurrency tests untuk studio lintas Customer, equipment quantity, idempotency key, double Store Credit spend, cancel vs webhook success, cancel vs reschedule approval, block activation, DP config change, dan refund retry/manual resolution. | Test menghasilkan invariant yang deterministik dan dijalankan di CI/integration DB. | Backend + QA |
| NEW-I-01...06 | Lengkapi dependency map A3a/A7a, estimasi kapasitas dua developer, QA work package, R-10 owner, blocking/deferred OI triage, dan UI/ops queue untuk manual refund. | Setiap WP memiliki owner, input, output, dependency, acceptance criteria, dan readiness gate. | Backend + Frontend + QA + PO |

## 4. Koreksi editorial/dokumentasi yang dapat dilakukan tanpa mengubah keputusan PO

| Temuan | Rekomendasi | Dampak dokumen |
|---|---|---|
| RT-001 | Sinkronkan Overview §7.2: tidak ada klaim auto-refund Fase A; tulis manual action pada Fase A dan auto-refund/retry Fase B. | Overview, SRS, State Model, TIP |
| RT-002/RT-004/RT-007/RT-009 | Pisahkan teks confirmed dari usulan 1.267-1.274 secara struktural. Jangan biarkan usulan menjadi BR/FR/AC normatif tanpa status. | SRS, Overview, DDD, State Model, API, Register |
| RT-003 | Hapus rujukan AC-26 dari bukti konfirmasi 1.259; AC-26 tetap memiliki traceability ke 1.267 sebagai usulan. | SRS §12.4 |
| RT-005 | Pecah status FR-STU-02: aspek yang berasal dari 1.258 tetap confirmed; batas set tertutup 1.274 tetap usulan. | SRS |
| RT-006 | Jangan mengedit jawaban PO asli. Tambahkan catatan bahwa jawaban 1.266 pada lembar sumber terpotong dan bukti lengkap perlu diminta. Pertahankan teks SRS yang telah mencatat subtotal + equipment. | SRS, Register |
| RT-008 | Ubah label SAD AD-05 dari `PO confirmed` menjadi `PROPOSED - menunggu konfirmasi PO` bila memuat unsur 1.267. | SAD |
| RT-010 | Satukan rumus Gateway Fee setelah PAY-01/OI-33 diputuskan; jangan izinkan 1.255/1.265 dan 1.268 menghasilkan dua potongan fee. | SRS, DDD, State Model, API |
| RT-011 | Tambahkan OI-38/39/40 ke lembar pertanyaan hanya untuk dibahas owner yang relevan; tidak berarti harus dijawab oleh PO tunggal. | Pertanyaan Stage 2, Register |
| RT-012...RT-015, RT-017, RT-020...RT-022 | Perbaiki versi lama, link, manifest, istilah FEFO, rujukan 1.269, dan terminology status. Satukan README duplikat. | Document Register, README, Overview, SRS, SAD |
| RT-016 | Jelaskan beda baseline keamanan/privacy lintas fase dan target operasi produksi; jangan menyederhanakan semua Fase D menjadi uptime saja. | SRS, Overview, TIP |
| RT-019 | Masukkan register jumlah ID resmi: 114 FR, 32 NFR, 48 BR, 26 AC, 40 OI (berdasarkan hitungan review v0.2) dan beri tanggal/sumber hitungan. | SRS, Document Register |
| DOC-01/SM-21 | Perbaiki judul dan isi bagian State Model yang tertukar; tambahkan reason code `PAYMENT_TIMEOUT` sebagai kandidat reason code yang menunggu keputusan/validasi owner. | State Model, SRS |

## 5. Coding readiness - penilaian yang harus dipertahankan

| ID | Status saat ini | Rekomendasi tindakan penutup |
|---|---|---|
| R-01 | NOT VERIFIED | Catat GitHub repo URL, akses, path, dan branch protection setelah repo tersedia. |
| R-02 | PROPOSED - TEAM CONFIRMATION REQUIRED | Pilih versi Node LTS yang tepat saat setup; pilih pnpm workspace dan pin package manager/toolchain melalui keputusan tim. |
| R-03 | NOT VERIFIED | Buktikan clean clone, Docker Compose PostgreSQL, Prisma migrate, dan seed berhasil di mesin Backend dan Frontend. |
| R-04 | BLOCKED | Selesaikan model data dan concurrency spikes DB-09/DB-10; review timezone serta status minimum. |
| R-05 | PASS / APPROVED — Team Review Complete (4 Des 2026) | API contract Fase A, permission mapping, DTO, error, pagination, dan payment flow disepakati tim; bukti: persetujuan tim dikonfirmasi kepada PO 2026-12-04. Field-level DTO/OI-25 tetap OPEN. |
| R-06 | PASS / APPROVED — Team Review Complete (4 Des 2026) | Permission catalog dan endpoint-to-permission mapping Fase A disepakati tim; bukti: persetujuan tim dikonfirmasi kepada PO 2026-12-04. Audit fail-closed, OI-12/OI-13 dan AUDIT-01 tetap OPEN. |
| R-07 | BLOCKED | Pilih Gateway melalui evaluasi; Rp50.000 tetap test-only; sediakan sandbox dan verifikasi webhook. |
| R-08 | PROPOSED - TEAM CONFIRMATION REQUIRED | Buktikan mail catcher lokal/CI dan SMTP sandbox staging; tentukan expiry token. |
| R-09 | NOT VERIFIED | Buktikan protected main, MR approval, lint/typecheck/test/build pipeline green. |
| R-10 | PROPOSED - TEAM CONFIRMATION REQUIRED | Tetapkan QA owner, staging, synthetic seed, isolated integration DB, dan test data lifecycle. |

**Tidak ada R-01 sampai R-10 yang boleh dinyatakan PASS hanya berdasarkan dokumen usulan.** Proyek belum memiliki source code/scaffold menurut keterangan Project Owner, sehingga R-01/R-03/R-09 tetap memerlukan bukti ketika setup dibuat. R-04 dan R-07 tetap memblokir implementasi fitur yang terdampak; R-05/R-06 dinaikkan 4 Des 2026 bukan karena usulan, melainkan karena persetujuan tim dikonfirmasi kepada Project Owner (`docs/decisions/VMS_R05_R06_Team_Review_Pack_v0_1.md` §9). Status R-01/R-02/R-03/R-04/R-07/R-08/R-09/R-10 tidak diubah, dan Open Items teknis tidak ditutup oleh persetujuan review ini.

## 6. Urutan kerja yang saya ambil alih

| Urutan | Pekerjaan | Hasil yang akan disiapkan |
|---|---|---|
| 1 | Kunci rekomendasi bisnis menjadi daftar pilihan yang mudah disetujui PO/Finance. | Jawaban tertulis dan bukti; tidak mengarang nama/tanggal pemberi keputusan. |
| 2 | Selesaikan rancangan teknis yang tidak memerlukan perubahan business rule. | Revisi DDD, SAD, API, State Model, RBAC, Integration, dan Plan yang berstatus PROPOSED. |
| 3 | Perbarui dokumen normatif dan traceability. | SRS/Overview versi berikutnya dengan status usulan dan keputusan tetap terpisah. |
| 4 | Lakukan second-pass review lintas dokumen. | Daftar temuan resolved/open dan konsistensi antarversi. |
| 5 | Evaluasi coding readiness dengan bukti nyata. | Keputusan apakah coding gate dapat dibuka untuk Fase A. |

## 7. Yang tidak boleh saya klaim atau putuskan

- Saya tidak dapat menandatangani atau memalsukan persetujuan Product Owner/Finance.
- Saya tidak akan mengubah arti keputusan 1.254-1.266.
- Saya tidak akan memilih vendor Gateway final atau menetapkan biaya bisnis.
- Saya tidak akan mengklaim concurrency spike, clean migration, CI, email, atau staging sudah berhasil sebelum ada bukti.
- Saya tidak akan menyatakan coding sudah boleh dimulai hanya karena dokumen sudah direvisi.

## 8. Ringkasan rekomendasi

Prioritas pertama adalah menyelesaikan PAY-01/OI-33, OI-39, dan OI-40, lalu memperbaiki desain reservasi DB-09. Setelah itu, rapikan kontrak API, permission-to-endpoint mapping, scheduler, audit fail-closed, dan webhook. Perbaikan editorial dapat dikerjakan bersamaan. Seluruh hasil tetap Candidate sampai owner yang berwenang memberi persetujuan tertulis.

