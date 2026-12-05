> Header: VMS | SYSTEM ARCHITECTURE DOCUMENT | CANDIDATE 0.2
> Footer: Dokumen desain kandidat - belum disetujui / belum menjadi baseline | 3 Desember 2026

**STUDIO VENUE<br>MANAGEMENT SYSTEM**

**SYSTEM ARCHITECTURE DOCUMENT**

Stage 2 - System Design & Technical Preparation

<br>

| **Informasi Dokumen** | **Nilai** |
| --- | --- |
| Versi | 0.2 Candidate |
| Tanggal | 3 Desember 2026 |
| Status | CANDIDATE FOR TECHNICAL REVIEW - BELUM DISETUJUI / BELUM BASELINED |
| Sumber requirement | SRS v1.4 Candidate; Project Overview v1.5; SAD v0.2 Candidate |
| Tujuan pembaca | Product Owner, Backend Developer, Frontend Developer, QA/Testing |

*Catatan status: dokumen ini merupakan rancangan arsitektur awal untuk persiapan Stage 2. Dokumen tidak menggantikan SRS dan tidak menyatakan Stage 1 telah ditutup. Rincian yang belum didukung keputusan atau memerlukan validasi teknis tetap ditandai sebagai usulan atau TBD.*

# Kontrol Dokumen

| **Versi** | **Tanggal** | **Perubahan** | **Status** |
| --- | --- | --- | --- |
| 0.1 Candidate | 3 Desember 2026 | Dokumen awal arsitektur konseptual berdasarkan SRS v1.4 Candidate dan Overview v1.5. | Candidate for Review |
| 0.2 Candidate | 3 Desember 2026 | v0.2: penambahan Job Scheduler, audit minimum Fase A, pembaruan MFA/payment edge-case dan sumber ke SRS v1.4. | Candidate for Technical Review |

# 1. Tujuan dan Ruang Lingkup

System Architecture Document (SAD) ini menerjemahkan kebutuhan VMS ke dalam gambaran komponen perangkat lunak, batas tanggung jawab, alur data utama, integrasi eksternal, dan keputusan teknis yang masih perlu dibuat pada Stage 2. SAD menjadi dasar diskusi untuk Database Design Document, API Specification, permission matrix, state model, deployment design, dan implementation plan.

SAD ini bersifat konseptual. Dokumen belum menetapkan skema database fisik, endpoint/payload final, vendor eksternal, topologi hosting, token/session strategy, atau konfigurasi deployment yang belum diputuskan.

# 1.1 Sumber dan hierarki

- SRS VMS Stage 1 Candidate v1.4 adalah sumber normatif untuk Functional Requirements, Business Rules, NFR, Acceptance Criteria, dan Open Items.

- Project Overview v1.5 adalah dokumen informatif untuk konteks produk, tim, stack yang direncanakan, dan tahapan proyek.

- Jawaban Product Owner tanggal 3 Desember 2026 digunakan untuk memperbarui aturan yang dikonfirmasi; status SRS tetap Candidate sampai baseline disetujui.

- Jika SAD berbeda dengan SRS yang kelak disetujui sebagai baseline, SRS baseline dan change control yang disepakati menjadi acuan.

# 2. Prinsip Arsitektur

PROPOSED - menunggu review Backend/QA (K7): Audit Log minimum Fase A menggunakan tabel append-only dengan kolom id, occurred_at, actor_type, actor_id, action, target_type, target_id, redacted before/after summary, dan correlation_id. chain_prev_hash/chain_hash disediakan nullable untuk hash-chain Fase D. Database role aplikasi tidak diberi UPDATE/DELETE pada tabel; alternatif trigger penolak perlu divalidasi. Event minimum: critical permission change, role assignment, account deactivation/reactivation, perubahan status Order, dan payment penting.

| **Prinsip** | **Implikasi desain** |
| --- | --- |
| Backend sebagai sumber kebenaran | Validasi business rules, availability, payment state, dan authorization dilakukan di NestJS API; frontend tidak menjadi enforcement layer. |
| Satu domain booking, beberapa channel | Customer self-service dan Staff/Manager assisted booking menggunakan domain service dan availability validation yang sama. |
| Integritas transaksi | Create Order, resource hold, DP timer, payment record, allocations, cancellation, refund, dan Store Credit harus konsisten serta dapat diaudit. |
| RBAC terpusat di API | Role/Permission dievaluasi di backend; user interface hanya menyesuaikan visibilitas/aksi setelah server authorization. |
| Auditability | Perubahan penting, payment events, permission changes, dan tindakan operasional memiliki jejak actor/system dan timestamp. |
| Sederhana untuk tim kecil | Rekomendasi awal adalah satu NestJS API modular dengan pemisahan modul domain; tidak memerlukan microservice terpisah untuk setiap domain. Rekomendasi ini perlu direview tim teknis. |

# 3. Arsitektur Konseptual

Arsitektur tingkat tinggi yang mengikuti stack dan struktur aplikasi yang sudah dipilih ditunjukkan berikut. Bentuk deployment, jumlah instance, reverse proxy, CDN, dan topologi jaringan belum diputuskan.

| **Lapisan** | **Komponen** | **Tanggung jawab** |
| --- | --- | --- |
| Client | Next.js Landing Page / Customer-facing flow | Informasi publik studio, katalog, registrasi/login Customer, dan pengalaman self-service booking. |
| Client | Next.js Dashboard | Antarmuka Manager/Staff untuk konfigurasi, assisted booking, operasi studio, dan fungsi sesuai permission. |
| Application | NestJS API | Authentication, RBAC, business rules, availability, booking/order, payment, Store Credit, operations, reports, audit, dan integrasi eksternal. |
| Data | PostgreSQL + Prisma | Persistensi domain, transaksi, relasi, ledger, price snapshots, audit records, dan status workflow. |
| External services | Payment Gateway | Create payment, provider status inquiry, webhook, payment confirmation, refunds, and reconciliation. Provider TBD. |
| External services | Email service | Email verification, password setup/reset, invitations, dan notifikasi. Provider TBD. |
| External services | WhatsApp provider | Kanal notifikasi lanjutan Fase D; provider dan integrasi TBD. |
| Application support | Job Scheduler (runner di dalam NestJS API) | Membaca scheduled_jobs, mengunci job secara concurrency-safe, menjalankan DP deadline/grace/payment reconciliation/email retry dan job fase berikutnya. PROPOSED - menunggu review Backend/QA; tanpa Redis/queue pada tahap awal. |

Batas aplikasi yang direncanakan mengikuti monorepo: apps/api, apps/landing-page, dan apps/dashboard. Nama/path repository final, package manager/workspaces, dan tooling local development tetap menjadi setup decision.

# 3.1 Diagram konteks

| **Aktor / sistem** | **Interaksi utama dengan VMS** |
| --- | --- |
| Customer | Melihat studio, membuat akun/login, memilih jadwal/equipment, membuat Order, membayar DP/pelunasan, memakai Store Credit, cancellation/reschedule, dan request operasional. |
| Staff | Assisted booking, check-in, equipment handover/return, inspeksi, session operation, overtime, damage evidence, dan checkout sesuai permission. |
| Manager | Mengelola studio, operating hours, granularity, inventory, pricing, DP policy, Staff, resource blocks, dan exception handling sesuai permission. |
| Super Admin | Administrasi sistem dan RBAC; untuk Fase A-C perubahan permission kritis langsung oleh Super Admin, tercatat di Audit Log, tanpa approval workflow. |
| Payment Gateway | Status transaksi, webhook, inquiry, fee, refund dan reconciliation. |
| Email / WhatsApp | Pengiriman verifikasi, invitation, reset, notifikasi dan report links sesuai fase. |

## 3.2 Job Scheduler dan Background Processing

PROPOSED - menunggu review Backend/QA (K8): gunakan runner di dalam NestJS API yang membaca tabel scheduled_jobs dan mengunci job dengan row locking, misalnya SELECT ... FOR UPDATE SKIP LOCKED, agar aman pada lebih dari satu instance. Tahap awal tidak menambah Redis atau infrastruktur queue. Infrastruktur queue merupakan alternatif Fase D jika volume/operasional membutuhkannya.

Job awal: dp_deadline_expiry, grace_expiry, payment_reconciliation, dan email_retry (Fase A); refund_retry (Fase B); store_credit_expiry (Fase B); reminders H-24/H-2 (Fase B/C sesuai event); role_request_expiry (Fase D). Setiap job wajib idempotent, memiliki run_at/status/attempts/lock metadata dan dapat diobservasi.

PROPOSED - operasional runner (menunggu review Backend/QA, K8): gunakan lease/heartbeat dengan lock owner dan leased_until yang diperbarui selama job berjalan; stale lock direklaim setelah batas heartbeat terlampaui agar job tidak macet saat instance mati. Setiap job memiliki max attempts dan exponential backoff; setelah attempts habis, job masuk ke state failed/dead-letter untuk penanganan manual, bukan retry tanpa batas. Metrik khusus scheduler: job age/run duration, success/failure rate, retry count, stale-lock reclaim count, dan dead-letter depth, dengan alert pada threshold yang ditetapkan (threshold numerik TBD). Setiap eksekusi job meneruskan correlation_id yang sama ke Audit Log dan technical log agar jejak dapat dikorelasi lintas modul. Detail konfigurasi numerik (lease duration, backoff base/cap, threshold alert) masih TBD dan wajib direview.

# 4. Batas Modul Backend

| **Modul konseptual** | **Tanggung jawab utama** | **Dependensi penting** |
| --- | --- | --- |
| Authentication & Account | Customer registration, assisted account creation, email verification, password setup/reset, internal invitation, account lifecycle. | User/Profile; Email service; RBAC. |
| RBAC & Governance | Roles, Permissions, Role assignments, effective permissions, restricted delegation, critical permission handling, approval workflow lanjutan. | User; Audit Log; approval state model. |
| Studio Management | Studio profile, hourly pricing, operating days/hours, per-studio start-time granularity, blocking. | Studio; Price Snapshot; Availability. |
| Equipment Management | Global equipment catalog, quantity pool, prices, availability, blocks, condition and handover metadata. | Equipment; Booking; Operations. |
| Availability | Time overlap, 2-hour studio buffer, studio blocks, global equipment quantity, concurrency-safe validation. | Studio; Equipment; Child Booking; Resource Hold. |
| Booking & Order | Parent Order and Child Booking lifecycle, self-service/assisted channels, PENDING_PAYMENT, confirmed schedule, child-level changes. | Authentication; Availability; Pricing; Payment. |
| Pricing & Allocation | Price Snapshot, integer rupiah, direct DP obligation per Child Booking, proportional allocation only for ABOVE_DP, and deterministic remainder/fee_share handling (Disetujui Project Owner (Ari) 4 Des 2026: 1.267/1.268). | Studio price; Equipment price; Payment. |
| Payment & Store Credit | DP, payment transactions, provider status, webhook, idempotency, Store Credit ledger, refunds and reconciliation. | Payment Gateway; Order; Child Booking; Finance records. |
| Cancellation & Reschedule | Policy evaluation against latest confirmed schedule, partial child cancellation, reschedule constraints and price differences. | Order; Child Booking; Payment; Store Credit; Availability. |
| Staff Operations | Check-in, session, overtime, equipment handover/return, inspection, damage, dispute, compensation, checkout. | Booking; Customer; Equipment; Payment. |
| Notifications | In-app/email initial and advanced channels, event catalogue, recipients, retry/fallback and preferences. | Domain events; Email; WhatsApp. |
| Reports & Dashboard | Operational/business views, role-based dashboards, filters, exports, scheduled reports. | Booking; Payment; Operations; Audit/Logs. |
| Audit & Technical Logging | Immutable business audit trail and technical/application logs; access and incident support. | All domain modules; storage/monitoring platform. |
| Job Scheduler | Menjalankan scheduled_jobs dengan lock/lease + heartbeat, stale-lock reclaim, retry/backoff, dead-letter, idempotency, metrik/alert, dan propagasi correlation_id ke audit/log. | Order/Payment; Email; Store Credit; Role Requests |

Pembagian modul di atas adalah batas tanggung jawab konseptual, bukan keputusan bahwa setiap modul harus menjadi package/deployment terpisah. Rincian module boundaries dan ownership code akan diputuskan pada technical implementation plan.

# 5. Data Architecture - Konseptual

Daftar berikut merupakan conceptual domain model yang diturunkan dari SRS. Ini bukan physical schema, daftar field final, atau penetapan strategi primary key.

| **Kelompok domain** | **Entitas konseptual** | **Catatan relasi / aturan** |
| --- | --- | --- |
| Identity & access | User, Customer Profile, Role, Permission, RolePermission, UserRole, RoleRequest/Approval | User dapat memiliki beberapa Role; effective permission bersifat additive; permission diberikan melalui Role. |
| Studio & resources | Studio, StudioOperatingHour, StudioFacility, StudioBlock, Equipment, EquipmentBlock | Equipment merupakan inventory global quantity pool; built-in facility melekat pada Studio. |
| Booking | Order, ChildBooking, ResourceHold, BookingStatusHistory | Satu Order memiliki banyak Child Booking; setiap Child Booking tepat satu Studio. Studio sama boleh muncul lebih dari sekali selama jadwal tidak overlap termasuk buffer. |
| Pricing | PriceSnapshot, PriceSnapshotLine, StudioRate, EquipmentRate | Price Snapshot mempertahankan harga pada saat booking. Nilai Child Booking untuk alokasi = subtotal studio + equipment; tax/service fee/Gateway Fee tidak masuk basis alokasi. |
| Payment | PaymentTransaction, PaymentEvent/WebhookRecord, PaymentAllocation, Refund | Semua nominal IDR integer; DP dihitung per Child Booking; Order dapat dibayar melalui satu checkout. |
| Store Credit | StoreCreditGrant, StoreCreditLedgerEntry | Store Credit non-cashable, 60 hari dari penerbitan, pemakaian sebagian/berulang, FEFO. |
| Operations | Session, CheckIn, EquipmentHandover, Inspection, DamageCase, Dispute, Compensation, Checkout | Operasional hari-H mengikuti status Child Booking/Order; strict settlement berlaku sebelum checkout selesai. |
| Governance & evidence | AuditLogEntry, TechnicalLogReference, SecurityIncident | Audit Log immutable/append-only; perubahan kritis harus dicatat. |
| Background jobs | ScheduledJob | Job state, run_at, attempt, lock owner/time dan idempotency key; dijalankan runner NestJS dengan row lock. |

# 5.1 Keputusan data yang sudah dikonfirmasi

- Order adalah parent transaction; Child Booking adalah unit booking untuk satu studio.

- DP dihitung per Child Booking. Total DP Order merupakan agregasi DP Child Booking dan dapat diselesaikan dalam satu checkout.

- Disetujui Project Owner (Ari) 4 Des 2026 (1.267): pada tahap DP, alokasi langsung mengikuti kewajiban DP setiap Child Booking; seluruh total DP Order harus terpenuhi sebelum Child Booking mana pun CONFIRMED dan tidak ada konfirmasi parsial. Hanya pembayaran ABOVE_DP yang dialokasikan proporsional menurut nilai Child Booking dan aturan sisa pembulatan BR-PAY-09. Basis nilai Child Booking tetap subtotal studio + equipment pada Price Snapshot; Gateway Fee, pajak, dan service fee tidak termasuk (1.266). Disetujui Project Owner (Ari) 4 Des 2026 (1.268/OI-33): model gross-to-net — `net_principal_amount = gross_collected_amount − gateway_fee_amount`; alokasi Child Booking dan Store Credit memakai net principal; `fee_share` hanya atribut rekonsiliasi per Child Booking dan tidak boleh dikurangkan lagi.

- Nilai uang disimpan/dihitung sebagai rupiah integer tanpa desimal. Sisa pembulatan diberikan kepada Child Booking dengan nilai terbesar; tie-breaker adalah jadwal paling awal.

- Timezone ID yang dipilih Product Owner adalah Asia/Jakarta (WIB). Detail technical storage/serialization/display policy masih TBD.

# 5.2 Isu data yang perlu dirancang

- Primary key strategy, foreign keys, deletion/retention, and indexes.

- Transaction boundaries for Order submission, multi-resource hold, payment event processing, allocation, cancellation, reschedule, refund, and Store Credit ledger.

- Concurrency control and prevention of double booking across studio and global equipment inventory.

- Idempotency key uniqueness scope and provider webhook deduplication.

- Timezone storage and serialization, handling of daylight/timezone library semantics, and consistent reporting boundaries.

- Audit data partitioning, retention, integrity verification and immutable storage options.

# 6. Alur Sistem Utama

## 6.1 Customer self-service booking

1. Customer opens public studio catalogue and may inspect studio information without login.

1. For self-service booking, Customer must have an account, verified email and active login.

1. Customer selects one or more studios, schedule, duration and equipment. Start time must follow the per-studio granularity; default granularity is 15 minutes. Minimum advance booking is 2 hours and Staff cannot waive it for walk-in.

1. Backend validates studio schedule, 2-hour buffer, studio blocks and global equipment quantities under concurrency-safe processing.

1. On Order submission, Order enters PENDING_PAYMENT; resource hold, 30-minute DP timer and first payment transaction creation begin together. A Customer may have at most one active PENDING_PAYMENT Order.

1. Payment Gateway status is verified server-side using webhook/provider inquiry. Browser redirect is not payment evidence. If DP is fulfilled and verified, booking is confirmed; if Store Credit covers DP fully, internal settlement may confirm without Gateway.

## 6.2 Assisted booking

1. Authorized Staff/Manager may create a Customer account during assisted booking using full name, email and phone number.

1. The account may remain PENDING_VERIFICATION when the booking is completed. The system sends the verification/password setup link; Customer login remains unavailable until email verification.

1. Booking is still tied to a Customer account; guest booking is not supported. Booking notifications are sent to the supplied email address.

1. The same availability validation, 2-hour advance booking minimum, and resource hold/payment rules apply. Staff cannot waive the 2-hour minimum for walk-in.

## 6.3 Payment, timeout and cancellation

1. Payment initiation and provider status must be recorded idempotently; final success is determined by verified provider status, not browser redirect.

1. When the PENDING_PAYMENT deadline elapses, the separate 15-minute grace/reconciliation rule applies only to a Gateway transaction with provider_initiated_at earlier than dp_deadline_at and an unresolved PENDING/UNKNOWN outcome. A transaction that remains CREATED without timely provider acceptance receives no grace; release the resource at the deadline. Late success after resource release must not auto-confirm or double-book: a refund case with status `MANUAL_ACTION_REQUIRED` is created for manual follow-up in Fase A, while the PaymentTransaction remains `SUCCESS` on provider success; automatic refund/retry remains Fase B. Disetujui Project Owner (Ari) 4 Des 2026 (1.270).

PROPOSED - catatan teknis (menunggu review Backend/QA): grace deadline wajib dipersisten/dapat diturunkan sebagai `grace_expires_at` (turunan dari `dp_deadline_at` + 15 menit) pada PaymentTransaction/record terkait, agar job grace_expiry dan Audit Log dapat merekonsiliasi tanpa menghitung ulang dari state yang berubah. Status kasus refund `MANUAL_ACTION_REQUIRED` (pada `refund_cases`, bukan status PaymentTransaction) memerlukan definisi kanonik (nilai enum/state model, aktor penindaklanjut, dan batas waktu) sebelum A8 diimplementasikan; PaymentTransaction tetap `SUCCESS` saat provider sukses. Tanpa definisi tersebut A8 hanya boleh mendeteksi dan menandai, bukan mengubah status final di luar state model yang disetujui; business rule 1.270 telah Disetujui Project Owner (Ari) 4 Des 2026, sedangkan definisi kanonik `MANUAL_ACTION_REQUIRED` tetap menjadi catatan teknis menunggu review Backend/QA.

1. Cancellation at least 24 hours before the latest confirmed session converts all received payments excluding Gateway Fee to Store Credit. Less than 24 hours forfeits DP and converts payments above DP to Store Credit. Exactly 24:00:00 is in the >=24-hour category.

1. Gateway Fee is not returned and is excluded from Store Credit. Time evaluation uses the latest confirmed schedule and system timezone Asia/Jakarta (WIB).

## 6.4 Allocation of Order payment pool

Disetujui Project Owner (Ari) 4 Des 2026 (1.267): pada tahap DP, alokasi langsung sebesar kewajiban DP masing-masing Child Booking. Seluruh total DP Order harus terpenuhi sebelum Child Booking mana pun CONFIRMED; tidak ada konfirmasi parsial. Hanya pool ABOVE_DP yang dialokasikan proporsional menurut nilai Child Booking dan aturan sisa pembulatan BR-PAY-09. Nilai Child Booking tetap subtotal studio + equipment dari Price Snapshot; Gateway Fee, pajak, dan service fee tidak termasuk (1.266). Disetujui Project Owner (Ari) 4 Des 2026 (1.268/OI-33): pool yang dialokasikan adalah `net_principal_amount` (= `gross_collected_amount − gateway_fee_amount`); `fee_share` per Child Booking hanya atribut rekonsiliasi dan tidak dikurangkan lagi dari nilai yang sudah net.

| **Contoh** | **Hasil alokasi** |
| --- | --- |
| Pool Rp100.000 untuk 3 Child Booking bernilai sama | Rp33.334 / Rp33.333 / Rp33.333 (total tepat Rp100.000) |

# 7. Integrasi Eksternal

| **Integrasi** | **Kebutuhan terkonfirmasi** | **Hal yang belum diputuskan** |
| --- | --- | --- |
| Payment Gateway | Create transaction; webhook/status inquiry; payment verification; fee; refunds; reconciliation; idempotency. | Provider/vendor, API version, signing mechanism, rate limits, SLA, refund limits, settlement timing, fee pass-through validation. |
| Email service | Email verification; assisted account/password setup link; password reset; internal invitations; booking notifications. | Provider, sender/domain, templates, deliverability, bounce/retry, link expiry, rate limits. |
| WhatsApp | Advanced notification channel in Phase D. | Provider, template approval, opt-in/legal handling, fallback and cost model. |
| Storage / backup | Production backup and restore targets are specified at NFR level. | Provider, storage backend, frequency, PITR, encryption key custody, off-site strategy and retention. |

# 8. Cross-Cutting Architecture Requirements

| **Area** | **Architecture requirement / constraint** | **Phase** |
| --- | --- | --- |
| Authentication & credential security | Secure password handling, session protection, brute-force protection and safe secret management. | A - cross-cutting |
| Authorization | All permission checks must be enforced server-side; frontend visibility is not security enforcement. | A - cross-cutting |
| Input validation | Validate data and business rules server-side even when client performs preliminary validation. | A - cross-cutting |
| Money precision | Integer rupiah representation and exact conservation of payment allocations. | A - cross-cutting |
| Idempotency & webhook | Deduplicate provider events and make payment/refund commands safe to retry. | A - cross-cutting |
| Availability & concurrency | Prevent overlapping studio bookings and over-allocation of global equipment inventory. | A - cross-cutting |
| Time handling | Use the confirmed Asia/Jakarta system timezone; technical storage and conversion policy remains TBD. | A - cross-cutting |
| Basic logging | Record important business/system events without leaking passwords, tokens or secrets. | A - cross-cutting |
| Production availability/recovery | Production uptime 99.5%, RPO/RTO and backup/restore drills. At PKL stage validate in staging and via restore drill. | D - production targets |
| Advanced operations/security | Pen test, large-scale performance targets, advanced monitoring/alerting and security-incident readiness. | D - production targets |
| Audit Log minimum | Append-only audit events with required actor/action/target/time/correlation and redacted before/after; no UPDATE/DELETE by app role. Chain hash fields reserved nullable for Fase D. | A - PROPOSED technical baseline |
| MFA | MFA for SUPER_ADMIN/MANAGER and step-up for critical permission changes (NFR-SEC-01a). | D - Disetujui Project Owner (Ari) 4 Des 2026 (1.271/OI-34) |

PROPOSED - skema structured log minimum (menunggu review Backend/QA/Security): setiap entri technical log wajib memuat `timestamp` (zone konsisten sesuai kebijakan waktu), `level` (DEBUG/INFO/WARNING/ERROR/CRITICAL), `correlationId` (diteruskan dari request/job ke Audit Log dan log teknis), `actor` (tipe + id atau `system`), `action`, `target` (tipe + id), dan status redaksi `redactionState` (mis. `none`/`masked`/`omitted`) beserta daftar field yang di-mask. Password, token, signature webhook, dan data sensitif lain tidak boleh masuk log. Pemilihan tool, retention, dan alert routing masih menjadi OI-20/OI-21 dan belum diputuskan.

Catatan: subset NFR Fase D (RT-016) untuk availability/recovery dan advanced operations/security, serta MFA NFR-SEC-01a (1.271/OI-34), telah Disetujui Project Owner (Ari) 4 Des 2026. Persetujuan ini mencakup keputusan bisnis/fase; pemilihan tool logging, retention, dan alert routing tetap PROPOSED - menunggu review Backend/QA/Security dan bukan persetujuan vendor.

# 9. Security and RBAC Architecture

RBAC diintegrasikan langsung ke backend NestJS VMS dari repository Marrwertz/RBAC-Project setelah source diaudit dan diadaptasi. RBAC tidak ditempatkan sebagai service backend terpisah berdasarkan keputusan tim. Integrasi tidak berarti menyalin seluruh repository; schema, guard, decorator, strategi authentication, dan lifecycle role harus disesuaikan dengan model domain VMS.

- Built-in roles: SUPER_ADMIN, MANAGER, STAFF, CUSTOMER. Built-in role tidak dihapus; permission dapat dikonfigurasi.

- User dapat memiliki multiple roles; effective permission bersifat additive; tidak ada deny override.

- Permission diberikan melalui Role, bukan langsung kepada User; role delegation tidak boleh melebihi effective authority pemberi.

- Perubahan Role/Permission berlaku segera; cache invalidation diperlukan dan JWT bukan satu-satunya sumber kebenaran.

- Untuk Fase A-C, perubahan permission kritis hanya boleh dilakukan Super Admin secara langsung, wajib dicatat Audit Log, dan tidak menggunakan approval workflow. FR-RBAC-08 sampai 16 nantinya menggantikan aturan sementara ini sepenuhnya.

- Approval workflow advanced direncanakan pada fase lanjutan dan harus mengikuti approver Role configuration, approval count, expiry, rejection, revision, cancellation, and atomic execution rules pada SRS.

# 10. Deployment and Environment Design - TBD

Deployment topology belum diputuskan. SAD ini tidak mengasumsikan cloud provider, hosting topology, reverse proxy, CDN, container orchestration, number of environments, or network segmentation. Rancangan Stage 2 perlu menetapkan minimal local development, staging, and production responsibilities.

| **Area** | **Arah / constraint** | **Status** |
| --- | --- | --- |
| Monorepo | Single GitHub project for API, landing page, and dashboard. | Dipilih tim; final repository path TBD. |
| Runtime | NestJS API and Next.js applications. | Stack direction selected; exact runtime versions TBD. |
| Database | PostgreSQL with Prisma ORM. | Stack selected; deployment and connection strategy TBD. |
| Local development | Local env secrets must not be committed; use safe example env files. | Detailed setup TBD. |
| CI/CD | GitHub pipeline for lint, tests and build is planned. | Runner, stages, caching and release policy TBD. |
| Production | Production NFR targets apply; staging validates targets and restore drill during PKL. | Topology, backup and monitoring implementation TBD. |

# 11. API and Frontend Integration Boundaries

Backend and frontend must agree API contracts before parallel implementation. API Specification is a separate Stage 2 deliverable and must define endpoint, method, authentication behavior, request/response schema, validation error format, status/error codes, pagination/filter conventions where relevant, authorization behavior, and idempotency behavior for payment-sensitive commands.

- Frontend may perform usability validation but backend remains the authoritative validation and authorization layer.

- Landing Page and Dashboard consume the same domain API through their intended user journeys; each application must not invent duplicate business rules.

- API changes that affect frontend must update the API contract and be coordinated through the shared repository/Merge Request process.

# 12. Key Architecture Decisions and Open Items

| **ID** | **Status** | **Keputusan / pertanyaan** |
| --- | --- | --- |
| AD-01 | Dipilih tim | NestJS API, Next.js frontend, PostgreSQL, Prisma, and shadcn/ui are the planned stack. |
| AD-02 | Dipilih tim | Monorepo contains API, landing page, and dashboard. |
| AD-03 | Dipilih tim | RBAC source from Marrwertz/RBAC-Project is integrated directly into the VMS NestJS backend after audit/adaptation. |
| AD-04 | PO confirmed | Timezone ID: Asia/Jakarta (WIB). Storage/serialization/display policy still requires technical design. |
| AD-05 | DISETUJUI PROJECT OWNER (Ari) 4 Des 2026 | Disetujui: DP dihitung per Child Booking dan Order diselesaikan dalam satu checkout; DP dialokasikan langsung per Child Booking; seluruh total DP Order harus terpenuhi sebelum Child Booking mana pun CONFIRMED; hanya pembayaran ABOVE_DP yang dialokasikan proporsional (1.267). Detail teknis alokasi tetap PROPOSED - menunggu review Backend/QA. |
| AD-06 | PO confirmed | Default studio start-time granularity is 15 minutes; Manager may configure per studio. |
| AD-07 | PO confirmed | Maximum one active PENDING_PAYMENT Order per Customer. |
| AD-08 | PO confirmed | Staff cannot waive the 2-hour advance booking minimum for walk-ins. |
| AD-09 | PO confirmed | Temporary critical permission change rule: direct Super Admin action + Audit Log + no approval until advanced workflow is implemented. |
| TBD-01 | Open | Payment Gateway, email and WhatsApp providers and contractual capabilities. |
| TBD-02 | Open | Physical ERD, primary keys, indexes, transaction boundaries and locking/concurrency strategy. |
| TBD-03 | Open | Exact DP amount/rate and related configuration scope; see SRS Open Items. |
| TBD-04 | Open | Timezone storage/serialization/display policy beyond selected Asia/Jakarta ID. |
| TBD-05 | Open | Deployment topology, hosting, environment strategy, CI/CD runners and secrets management implementation. |
| TBD-06 | Open | Detailed permission matrix and exact route/action permission mapping. |
| AD-10 | PROPOSED - Backend review | Job Scheduler runner in NestJS + scheduled_jobs table; no queue infrastructure in initial phase (K8). |
| AD-11 | PROPOSED - Backend/QA review | Audit Log minimum Fase A with append-only permissions; hash-chain fields reserved for Fase D (K7). |
| DR-AUTH-01 | DECIDED (strategic, Project Owner 5 Des 2026) / PROPOSED (technical details, Backend+Frontend+Security review) | Server-side opaque session cookie; persistent session records in PostgreSQL table `auth_sessions` (canonical, OI-38); store only hash of session credential (never raw session ID); cookie attributes `HttpOnly`, `Secure`, and appropriate `SameSite` policy; CSRF protection mandatory; server-side revocation; RBAC permissions remain database-derived. Remaining PROPOSED details: absolute/idle TTL, session rotation, concurrent session limits, logout/global revocation semantics, SameSite value/cross-origin config, CSRF delivery+validation mechanism, secure-cookie dev vs prod behavior, session invalidation after password reset/account deactivation/critical permission changes. |
| OI-39 | Disetujui Project Owner (Ari) 4 Des 2026 | Penanganan DP parsial sebelum total DP terpenuhi: atribusi interim deterministik (waktu mulai Child Booking paling awal, lalu ID stabil sebagai tie-breaker; kewajiban DP dipenuhi satu per satu), tidak ada konfirmasi sebelum total DP, refund saat deadline/grace dikurangi fee non-refundable, antrean manual Fase A / otomasi Fase B. Owner: PO + Finance + Backend. |
| OI-40 / PAY-06 | Disetujui Project Owner (Ari) 4 Des 2026 | Store Credit FASE B SAJA: diterapkan atomik saat submit sebelum sisa Gateway dihitung; credit penuh → transaksi internal `STORE_CREDIT` `SUCCESS` tanpa Gateway attempt; sisa → quote/initiate hanya untuk sisa. `storeCreditApplied` hanya pada response submit/quote Fase B, tidak di Fase A. Owner: PO + Finance + Backend. |

# 13. Stage 2 Deliverables and Sequence

| **Order** | **Document / activity** | **Purpose** |
| --- | --- | --- |
| 1 | System Architecture Document (this document) | Agree component boundaries and cross-cutting architecture direction. |
| 2 | Database Design Document | ERD, physical tables, data dictionary, indexes, integrity constraints and migration approach. |
| 3 | State Model & Business Process Specification | Order, Child Booking, Payment, Refund, Store Credit, Session, Checkout and Role Approval state transitions. |
| 4 | API Specification | Endpoint inventory, schemas, auth, permissions, errors, idempotency, versioning and frontend integration contract. |
| 5 | RBAC Permission Matrix | Role/action/permission catalogue and endpoint mapping, including Fase A temporary critical-permission rule. |
| 6 | Integration & Deployment Design | Gateway/email provider evaluation, webhook design, environments, secrets, CI/CD, backup and observability. |
| 7 | Technical Implementation Plan | Module backlog, ownership, dependencies, acceptance mapping and test strategy for AI-agent implementation. |

Implementation remains delegated to the project AI agents under the owner workflow. These documents provide the engineering specification and review checkpoints; they do not perform or imply source-code implementation.

# 14. Approval and Change Control

Dokumen ini belum disetujui dan belum menjadi baseline arsitektur. Product Owner mengonfirmasi business rules; Backend dan Frontend meninjau feasibility, boundaries, dan API integration; QA meninjau verifiability and testability. Any architectural decision that changes business rules must be recorded in the Decision Log and reflected in SRS through change control.

| **Peran** | **Nama** | **Review / approval** | **Tanggal** |
| --- | --- | --- | --- |
| Product Owner | [Diisi tim] | [Belum disetujui] | [TBD] |
| Backend Developer | Ari | [Review diperlukan] | [TBD] |
| Frontend Developer | [Nama frontend developer - diisi tim] | [Review diperlukan] | [TBD] |
| QA / Test Lead | [Diisi tim] | [Review diperlukan] | [TBD] |

