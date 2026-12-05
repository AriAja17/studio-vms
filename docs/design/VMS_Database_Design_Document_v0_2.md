> Header: VMS | DATABASE DESIGN DOCUMENT | CANDIDATE 0.2
> Footer: Dokumen desain kandidat - belum disetujui / belum menjadi baseline | 3 Desember 2026

**STUDIO VENUE<br>MANAGEMENT SYSTEM**

**DATABASE DESIGN DOCUMENT**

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
| 0.2 Candidate | 3 Desember 2026 | v0.2: DP/above-DP allocation stages, fee_share, token/session/idempotency/job tables, booking concurrency constraints, snapshot cardinality and audit minimum. | Candidate for Technical Review |
| 0.2 Candidate (revisi 4 Des 2026) | 4 Desember 2026 | Propagasi keputusan **Disetujui Project Owner (Ari) 4 Des 2026**: PAY-01/OI-33, OI-39, OI-40/PAY-06, 1.267-1.274, NEW-C-02 (berbasis 1.270). OI-26/DB-09/DB-10/DB-11 dan OI-38 tetap PROPOSED teknis. | Candidate for Technical Review |

## Sumber dan hierarki

- VMS_SRS_Stage1_Candidate_v1.4 (Candidate; sumber normatif requirement saat penyusunan dokumen ini)

- VMS_Project_Overview_v1.5 (dokumen informatif)

- VMS_System_Architecture_Document_v0.2 (rancangan arsitektur konseptual)

- VMS_Pertanyaan_Mentor_Stage1 (jawaban) - jawaban review Product Owner 3 Desember 2026)

- Decision Log Stage 1 sampai 1.274 (1.267-1.274 **Disetujui Project Owner (Ari) 4 Des 2026**) sebagaimana dirujuk SRS v1.4

- SRS adalah sumber normatif untuk perilaku dan business rules. Dokumen desain ini tidak boleh mengubah business rules secara diam-diam.

- Overview adalah sumber informasi konteks proyek dan stack yang dipilih tim.

- Jika usulan teknis dalam dokumen ini berdampak pada business rules, keamanan, privasi, biaya, atau operasional, tandai untuk review dan minta keputusan pihak berwenang sebelum dianggap final.

- API, schema, permission slug, enum tambahan, vendor, runtime versions, dan deployment detail yang belum diputuskan diberi status PROPOSED atau TBD.

## Daftar Isi

Daftar isi ringkas berada pada heading dokumen. Gunakan Navigation Pane di Word untuk berpindah bagian.

# 1. Tujuan dan batas rancangan

Dokumen ini menerjemahkan domain VMS ke rancangan data logis dan kandidat skema fisik PostgreSQL/Prisma. Tujuannya memberi AI Agent backend model data yang dapat direview sebelum migration dan coding. Rancangan ini bukan schema yang sudah disetujui dan tidak menetapkan pilihan teknis yang belum diputuskan di SRS.

- Stack basis data yang dipilih tim: PostgreSQL dengan Prisma ORM.

- Monetary values menggunakan rupiah integer tanpa desimal. Tipe BIGINT/Decimal-like tidak boleh dipilih tanpa uji kompatibilitas Prisma dan batas nilai; rekomendasi awal untuk nominal rupiah adalah BIGINT/Int64.

- Satu Order menjadi transaksi induk dan dapat memiliki banyak Child Booking. Setiap Child Booking terhubung ke tepat satu Studio.

- DP dihitung per Child Booking; total DP Order adalah agregasi kewajiban DP Child Booking. **1.267 (Disetujui Project Owner (Ari) 4 Des 2026):** alokasi tahap DP langsung sesuai kewajiban tiap child, sedangkan proporsional hanya untuk tahap ABOVE_DP; satu checkout Order dan tidak ada konfirmasi parsial.

- Nilai Child Booking untuk alokasi = subtotal studio + equipment dari Price Snapshot; Gateway Fee, pajak dan service fee dikecualikan dari nilai Child Booking. **KANONIKAL (PAY-01/OI-33 — Disetujui Project Owner (Ari) 4 Des 2026):** model **GROSS-TO-NET** — payment record menyimpan `gross_collected_amount`, `gateway_fee_amount`, dan `net_principal_amount = gross_collected_amount - gateway_fee_amount`. Gateway Fee dipotong **satu kali** saat membentuk net principal pool. Child allocation dan Store Credit memakai `net_principal_amount` yang sudah netto; `fee_share` hanya atribut **rekonsiliasi** per Child Booking dan **TIDAK boleh dikurangkan lagi** dari nilai yang sudah netto. Catatan lama tentang "principal − fee_share" dicabut; benturan rumus terselesaikan. OI-33 ditutup oleh keputusan 4 Des 2026. Lihat juga catatan di baris `payment_pools` (§4).

- Store Credit harus memakai ledger per grant/transaction dan consumption FEFO; jangan hanya menyimpan balance yang dapat diubah langsung. **KANONIKAL (OI-40/PAY-06 — Disetujui Project Owner (Ari) 4 Des 2026):** Store Credit hanya **FASE B**; Fase A tidak menerapkan Store Credit untuk DP/konfirmasi dan field `storeCreditApplied` tidak tersedia di Fase A. Di Fase B application dilakukan atomik saat submit; credit penuh menghasilkan PaymentTransaction internal STORE_CREDIT SUCCESS tanpa attempt Gateway.

- Equipment add-on adalah global quantity pool, bukan stok per studio. Built-in facility melekat pada Studio dan tidak mengurangi inventaris equipment global.

# 2. Prinsip model data

| **Prinsip** | **Aturan desain kandidat** | **Status** |
| --- | --- | --- |
| Sumber kebenaran | Relasi dan constraints database mendukung validasi server-side; frontend bukan sumber kebenaran availability atau permission. | Constraint design diperlukan |
| Integritas booking | Pencegahan overlap studio dan over-allocation equipment harus aman terhadap request bersamaan. Gunakan transaction boundary + strategi locking/constraint setelah validasi PostgreSQL. | Teknik locking TBD - OI-26 |
| Snapshot harga | Harga dan charge yang berlaku saat booking disimpan pada Price Snapshot; perubahan katalog hanya memengaruhi booking masa depan. | Business rule dikonfirmasi |
| Alokasi pembayaran | DP per Child Booking dialokasikan langsung sesuai kewajiban DP (1.267 — Disetujui Project Owner (Ari) 4 Des 2026); tahap ABOVE_DP memakai proporsi BR-PAY-09. PAY-01/OI-33 (Disetujui Project Owner (Ari) 4 Des 2026): alokasi dan Store Credit memakai `net_principal_amount` (gross dikurangi fee sekali); `fee_share` per child hanya atribut rekonsiliasi, tidak dikurangkan lagi dari nilai netto. | DISETUJUI — PAY-01/OI-33, Disetujui Project Owner (Ari) 4 Des 2026 |
| Auditability | Audit Log minimum Fase A append-only dengan kolom dasar; hash-chain fields nullable disiapkan untuk Fase D. App DB role tidak memiliki UPDATE/DELETE. | PROPOSED - Backend/QA review |
| Waktu | Timezone ID bisnis Asia/Jakarta (WIB). Strategi penyimpanan/serialisasi/konversi masih memerlukan keputusan teknis. | PO confirmed ID; OI-09 partially open |
| Soft delete/archive | Role archive bukan hard delete; account deactivation mempertahankan histori. Retention/data lifecycle mengikuti legal hold dan policy. | Business rule; retention TBD - OI-21 |

# 3. Domain dan relasi konseptual

User 1---* UserRole *---1 Role 1---* RolePermission *---1 Permission<br>Customer/User 1---* Order 1---* ChildBooking *---1 Studio<br>ChildBooking 1---* PriceSnapshot 1---* PriceSnapshotLine; ChildBooking memiliki active_price_snapshot_id yang menunjuk snapshot aktif<br>Order 1---* PaymentTransaction 1---* PaymentEvent<br>Order 1---* PaymentAllocation *---1 ChildBooking<br>User 1---* StoreCreditGrant 1---* StoreCreditLedgerEntry<br>Equipment 1---* ChildBookingEquipment; Equipment is a global quantity pool<br>AuditLogEntry references actor + target entity; append-only

Diagram di atas bersifat konseptual. Kardinalitas final, FK strategy, composite uniqueness, and delete behavior harus divalidasi terhadap physical schema dan transaksi multi-resource.

# 4. Kandidat entitas dan tabel

| **CARA MEMBACA DATA DICTIONARY**<br>Nama tabel dan field di bawah adalah kandidat teknis, bukan nama yang telah disetujui. Kolom dapat ditambah/dikurangi setelah review data flow, Prisma feasibility, dan OI terkait. Jangan mengubah business meaning saat implementasi. |
| --- |

| **Tabel kandidat** | **Tujuan** | **Field kandidat (ringkas)** | **Constraint / aturan penting** | **Traceability** |
| --- | --- | --- | --- | --- |
| users | Identitas/login untuk Customer dan internal users | id; full_name; email; phone; password_hash nullable until setup; account_status; email_verified_at; locale; created_at; updated_at | Email unik (normalisasi/case-folding perlu dipilih); password hash only; status PENDING_VERIFICATION untuk assisted Customer. | FR-AUTH-01/02/04-10 |
| customer_profiles | Data profil Customer tambahan | user_id; customer_code?; created_at | user_id FK users unique; customer-specific data must not duplicate identity unnecessarily. | FR-AUTH-01/08-10 |
| roles | Built-in dan Custom Role | id; code; name; is_builtin; is_archived; active_version_id; created_at | Built-in role tidak boleh dihapus; archive hanya Custom Role setelah reassignment selesai. | FR-RBAC-01/17/19-24 |
| permissions | Katalog permission | id; code; description; is_critical; resource; action | Nama kritis SRS kanonik: role:manage, permission:manage, user:assign_role, user:deactivate, user:reactivate, role:rollback; slug internal dipetakan tanpa mengubah nama kritis SRS. | FR-RBAC-01-07; OI-12 |
| user_roles | Assignment many-to-many User-Role | user_id; role_id; assigned_by; assigned_at; revoked_at | Unique active (user_id, role_id); restricted delegation; permission additive. | FR-RBAC-02/04 |
| role_permissions | Role-Permission mapping | role_id; permission_id; granted_at; granted_by | Unique (role_id, permission_id); no direct User permission grant. | FR-RBAC-03/05 |
| role_versions | Immutable version snapshots | id; role_id; version_no; config_snapshot; created_by; created_at; reason | New actual configuration creates new version; rollback changes active pointer per rules. | FR-RBAC-21-24 |
| role_change_requests | Critical permission/role change workflow | id; requester_id; target_role_id; request_type; proposed_change; reason; status; expires_at; revision_no | Advanced Fase D; temporary Fase A-C rule: direct Super Admin critical changes + Audit Log, no approval. | FR-RBAC-07-16 |
| role_approvals | Approval slots and decisions | id; request_id; approver_user_id; slot_no; decision; justification; decided_at | Approver Role configuration and approval count; requester cannot approve own request. | FR-RBAC-08-16 |
| studios | Studio catalogue/configuration | id; name; description; hourly_rate; currency; status; start_granularity_minutes; created_at | Default 15; nilai diizinkan {1,15,30,60} — 1.274 Disetujui Project Owner (Ari) 4 Des 2026; Manager configurable. | FR-STU-01/02; BR-STU-02; OI-27 |
| studio_operating_hours | Weekly/day operating windows | id; studio_id; day_of_week; opens_at; closes_at; is_closed | 1.273/OI-36 (Disetujui Project Owner (Ari) 4 Des 2026): v1 tidak melintasi tengah malam; opens_at < closes_at pada hari yang sama. | FR-STU-02; BR-STU-08; OI-36 |
| studio_facilities | Built-in facilities attached to Studio | id; studio_id; name; description; included_in_price; active | No global stock deduction; included in studio pricing. | FR-STU-04; BR-EQP-01 |
| studio_blocks | Full-day/partial Studio blocks | id; studio_id; starts_at; ends_at; reason; created_by; status | Do not activate while unresolved confirmed booking conflicts remain. | FR-STU-03; BR-STU-05/06 |
| equipment | Global rentable equipment catalog | id; name; total_quantity; rental_price_method; rate; status | Global quantity pool; HOURLY or PER_BOOKING; damaged/maintenance/blocked units unavailable. | FR-EQP-01-05 |
| equipment_blocks | Global equipment block periods | id; equipment_id; quantity_or_unit_ref; starts_at; ends_at; reason; status | Affects availability globally; conflict resolution required before block effective. | FR-EQP-04 |
| orders | Parent commercial/settlement transaction | id; customer_id; created_by; channel; status; submitted_at; dp_deadline_at; grace_expires_at; settlement_deadline_at; currency | One active PENDING_PAYMENT per Customer; at submit start hold + 30m timer + first transaction together. **PROPOSED:** `grace_expires_at` disimpan eksplisit ATAU diturunkan terdokumentasi dari `dp_deadline_at` + 15 menit (nilai grace OI-10). Guard grace_expiry job: hanya memproses Order dalam grace/reconciliation substate (status PENDING/UNKNOWN pada deadline dengan `provider_initiated_at` sebelum `dp_deadline_at` — definisi 1.269, Disetujui Project Owner (Ari) 4 Des 2026); jangan memproses Order yang sudah CANCELLED/EXPIRED ataupun yang tidak pernah mendapat provider acceptance. | FR-ORD-01/02; FR-PAY-02; OI-39 (ditutup 4 Des 2026); 1.269 |
| child_bookings | One studio booking within Order | id; order_id; studio_id; starts_at; ends_at; duration_hours; status; reschedule_count; confirmed_at; blocked_start; blocked_end; active_price_snapshot_id | Exactly one Studio; same Studio can recur in Order if no overlap including 2h buffer; max one reschedule. blocked_start/blocked_end mencakup interval sesi dan buffer studio 2 jam; active_price_snapshot_id menunjuk snapshot aktif. | FR-ORD-01; FR-RSCH-01/03 |
| child_booking_equipment | Equipment quantity assigned to Child Booking | id; child_booking_id; equipment_id; quantity; unit_rate_snapshot; price_method_snapshot | Equipment duration follows Child Booking; no equipment rental extension for studio buffer. | FR-EQP-02/05; AC-13 |
| resource_holds | Temporary holds for studio/equipment | id; order_id; child_booking_id; resource_type; resource_id; quantity; starts_at; ends_at; hold_status; expires_at; blocked_start; blocked_end | Created atomically at Order submit; no hold without running DP timer; release on timeout/cancel. blocked range digunakan untuk concurrency/overlap checks; studio range mencakup buffer 2 jam. | FR-PAY-02; FR-BKG-04 |
| booking_status_history | Append-only status changes | id; order_id; child_booking_id; previous_status; new_status; reason; actor_id; occurred_at | Preserve who/what changed and when. | FR-BKG/ORD; audit requirements |
| price_snapshots | Immutable commercial snapshot per Child Booking | id; child_booking_id; snapshot_no; studio_subtotal; equipment_subtotal; tax_amount; service_fee_amount; gateway_fee_amount; total_amount; currency; created_at | Allocation basis = studio_subtotal + equipment_subtotal only. Actual taxes/fees remain itemized per FR-PRICE-01. | FR-PRICE-01; BR-PAY-09 |
| price_snapshot_lines | Line items within snapshot | id; snapshot_id; line_type; source_id; description; quantity; unit_price; line_amount | Line type distinguishes studio/equipment/tax/service fee/other; basis flags must be consistent with BR-PAY-09. | FR-PRICE-01 |
| dp_configurations | Manager DP fixed/percentage policy | id; mode; fixed_amount; percentage; valid_from; valid_to; configured_by; status | Exact actual value/default/min/max/scope remain OI-01; amount is applied per Child Booking. | BR-PAY-02/03; OI-01 |
| payment_transactions | Satu ledger uang per tender (Gateway dan internal) | id; order_id; transaction_type (GATEWAY/STORE_CREDIT/CASH); **REKOMENDASI PAY-07 (belum disetujui):** kolom `tender_method` = GATEWAY/CASH/QRIS/EDC; status (CREATED/PENDING/SUCCESS/FAILED/UNKNOWN; + EXPIRED — lihat catatan); gross_collected_amount; gateway_fee_amount; net_principal_amount (= `gross_collected_amount - gateway_fee_amount`); provider_reference; provider_initiated_at; idempotency_key; created_at | CREATED dibuat saat submit; status menjadi PENDING hanya setelah Gateway accept request dan mengembalikan reference; provider_initiated_at menjadi bukti timely (1.269 — Disetujui Project Owner (Ari) 4 Des 2026). STORE_CREDIT SUCCESS internal saat DP penuh tertutup credit (FASE B menurut OI-40/PAY-06 — Disetujui Project Owner (Ari) 4 Des 2026; Fase A tidak memakai field `storeCreditApplied`). **EXPIRED:** SRS §7.3 memuat nilai EXPIRED; **PROPOSED** pemetaan ke FAILED/UNKNOWN atau nilai enum tersendiri, menunggu keputusan OI-03 — jangan dipilih diam-diam. **REKOMENDASI PAY-07 (belum disetujui, teknis):** REVERT usulan sebelumnya yang menambahkan `QRIS_AT_RECEPTION`/`EDC_AT_RECEPTION` ke `transaction_type` — gunakan `tender_method` (GATEWAY/CASH/QRIS/EDC) pada ledger yang sama; satu baris = satu fakta uang, jangan membuat catatan uang kedua untuk tender resepsionis. **PAY-01/OI-33 (Disetujui Project Owner (Ari) 4 Des 2026):** satu kali pemotongan Gateway Fee saat membentuk net principal; `fee_share` bukan field transaksi. **NEW-C-02 (Disetujui Project Owner (Ari) 4 Des 2026, berbasis 1.270):** `REFUND_REQUIRED` BUKAN status PaymentTransaction — transaksi tetap SUCCESS bila provider sukses; status case pada baris `refunds`. | FR-PAY-02/03; BR-CRED-04; OI-03; 1.269; PAY-01/OI-33, OI-40/PAY-06, NEW-C-02 (Disetujui Project Owner (Ari) 4 Des 2026); PAY-07 PROPOSED Backend+Finance |
| payment_events | Webhook/provider inquiry event inbox | id; payment_transaction_id; provider_event_id; payload_hash; received_at; signature_valid; processed_at; processing_status | Deduplicate provider event; store minimum necessary redacted payload/evidence; idempotent processing. | FR-PAY-01/03-06; NFR-INT-01 |
| payment_allocations | Alokasi setiap tender/pool ke Child Booking | id; pool_id; allocation_stage (DP/ABOVE_DP/INTERIM); child_booking_id; source_type (GATEWAY_TRANSACTION/STORE_CREDIT_APPLICATION); gateway_transaction_id; store_credit_application_id; principal_amount; fee_share; allocated_at | `principal_amount` = **porsi net principal** (`net_principal_amount`, sudah dikurangi Gateway Fee sekali saat pembentukan pool); BUKAN gross dan TIDAK dikurangi `fee_share` lagi (PAY-01/OI-33 — Disetujui Project Owner (Ari) 4 Des 2026). `fee_share` hanya atribut **rekonsiliasi** per Child Booking dan mengikuti aturan pembulatan BR-PAY-09. DP langsung sama dengan kewajiban DP child setelah total DP Order terpenuhi (1.267/1.268 — Disetujui Project Owner (Ari) 4 Des 2026); ABOVE_DP proporsional; total principal allocation per stage = source net principal pool. **OI-39 (Disetujui Project Owner (Ari) 4 Des 2026, ditutup):** dana DP parsial dicatat di Order level (`allocation_stage = INTERIM`) sampai total DP penuh; atribusi interim deterministik = Child Booking dengan start time paling awal, tie-break ID Child Booking stabil, memenuhi kewajiban DP satu per satu; tidak ada Child Booking CONFIRMED sebelum total DP Order penuh; pada timeout/grace expiry dengan DP incomplete → Order dibatalkan, slot dilepas, dana dikembalikan ke tender asal dikurangi Gateway Fee non-refundable (Fase A antrean manual, Fase B otomatis per provider). **PROPOSED (wajib):** SQL CHECK pada `payment_allocations` menegakkan XOR antara `gateway_transaction_id` dan `store_credit_application_id` yang konsisten dengan `source_type` — GATEWAY_TRANSACTION ⇒ gateway_transaction_id NOT NULL dan store_credit_application_id NULL; STORE_CREDIT_APPLICATION ⇒ sebaliknya. Validasi juga di level aplikasi, tetapi constraint DB adalah penjaga akhir. | BR-PAY-03/09; BR-CAN-02; OI-33/OI-39 (ditutup 4 Des 2026); 1.267/1.268 |
| refunds | Refund case/record dan provider outcome (bukan status PaymentTransaction) | id; payment_transaction_id (FK; tidak menulis ulang status transaksi); child_booking_id; net_principal_amount_allocated; fee_share (rekonsiliasi saja); refund_amount; status; assigned_to; resolution; provider_ref; idempotency_key; created_at | **PAY-01/OI-33 (Disetujui Project Owner (Ari) 4 Des 2026):** Store Credit cancellation >=24h = **net principal allocated** ke Child Booking (Gateway Fee sudah dipotong sekali saat membentuk pool); `fee_share` hanya atribut rekonsiliasi dan TIDAK dikurangkan lagi. **NEW-C-02 (Disetujui Project Owner (Ari) 4 Des 2026; menggantikan usulan flag `REFUND_REQUIRED`, berbasis 1.270 yang telah disetujui):** `REFUND_REQUIRED` BUKAN status/enum PaymentTransaction — PaymentTransaction tetap SUCCESS saat provider sukses. Status **`MANUAL_ACTION_REQUIRED`** (atau padanan kanonik) berada pada refund case ini; case dapat di-assign (`assigned_to`), diselesaikan (`resolution`), dan diaudit tanpa mengubah fakta pembayaran. Late success setelah resource release memicu case untuk tindak lanjut manual Fase A; auto refund/retry Fase B (1.270, Disetujui Project Owner (Ari) 4 Des 2026); actor = System (job `grace_expiry`/reconciliation) atau Staff saat manual resolution; TIDAK auto-confirm. | FR-CAN-01; BR-CAN-02; OI-33; NEW-C-02; 1.270 (Disetujui Project Owner (Ari) 4 Des 2026) |
| store_credit_grants | Grant Store Credit | id; customer_id; issued_amount; remaining_amount (derived cache); expires_at; source_type; source_ref | Ledger adalah sumber kebenaran; remaining_amount hanya cache turunan dan direkonsiliasi. FEFO. | FR-CRED-01/02; USULAN K10 |
| store_credit_ledger_entries | Append-only credit ledger | id; grant_id; customer_id; entry_type; amount_delta; source_ref; occurred_at; idempotency_key | Issue/use/partial use/expiry/reversal; balance must reconcile to ledger; FEFO application. | FR-CRED-01/02 |
| store_credit_applications | Credit used against payment obligation | id; order_id; child_booking_id; grant_id; amount_applied; applied_at | Tender not discount; apply to DP first; multiple partial uses supported. | BR-CRED-01/04 |
| cancellation_records | Cancellation decision per Child Booking | id; child_booking_id; requested_by; requested_at; evaluated_at; cutoff_delta_seconds; policy_tier; store_credit_amount; forfeited_dp_amount; gateway_fee_amount | Evaluate against latest confirmed schedule and Asia/Jakarta business time; >=24h all received payments except fee to Store Credit; <24h DP forfeited, extra above DP to credit. | FR-CAN-01-03; BR-CAN-02 |
| reschedule_records | Reschedule history per Child Booking | id; child_booking_id; old_snapshot_id; new_snapshot_id; old_start; new_start; requested_at; approved_by; price_delta; status | Max one per Child Booking; selected Child Booking only; original DP timer not reset. | FR-RSCH-01-04 |
| sessions | Actual operational session record | id; child_booking_id; scheduled_start; scheduled_end; actual_start; actual_end; status | Session time anchored to booking schedule; early/late arrival does not shift scheduled end. | FR-OPS-02/03 |
| checkin_requests | Customer QR check-in request and Staff validation | id; child_booking_id; requested_at; qr_token_ref; identity_checked_at; validated_by; result | Access only after Staff verifies QR, identity, booking and payment; QR design/security TBD. | FR-OPS-01/02; AC-14 |
| equipment_handovers | Equipment issue/return evidence | id; child_booking_id; equipment_id; issued_qty; returned_qty; issue_condition; return_condition; issued_at; returned_at; staff_id | Record pre/post condition, quantity, timestamp, discrepancy/loss/damage. | FR-OPS-05 |
| inspections | Studio/equipment inspection record | id; child_booking_id; inspected_by; inspected_at; scope; result; evidence_ref | Required before checkout completion. | FR-OPS-05/10 |
| damage_cases | Damage/loss cases | id; child_booking_id; equipment_id nullable; reported_by; description; evidence_ref; estimated_amount; status | Evidence-based assessment; avoid automatic final charge before review/dispute rules. | FR-OPS-06 |
| disputes | Formal Customer dispute | id; damage_case_id; customer_id; submitted_at; explanation; evidence_ref; status; decision_by; decision_at | Manager decides final outcome according to permission; details of appeal/process governed by SRS/Open Items. | FR-OPS-07 |
| compensations | Confirmed compensation obligations | id; child_booking_id; source_case_id; amount; status; confirmed_by; confirmed_at | Strict settlement: checkout remains CHECKOUT_PENDING until all confirmed compensation is settled. | FR-OPS-08/10 |
| compensation_payments | Payments against compensation (bukan catatan uang kedua) | id; compensation_id; order_id; payment_transaction_id (FK ke `payment_transactions`); method; amount; received_by; reference; paid_at | QRIS/EDC/Cash; bukti pembayaran tercatat terhadap Order. **REKOMENDASI PAY-07 (belum disetujui):** tabel ini **REFERENCES** `payment_transactions` dan TIDAK boleh membuat second money record; `tender_method` (GATEWAY/CASH/QRIS/EDC) pada transaksi induk adalah satu sumber kebenaran tender. | FR-OPS-09; REKOMENDASI PAY-07 |
| checkout_records | Checkout attempt and completion evidence | id; child_booking_id; requested_at; inspected_at; settlement_checked_at; completed_at; status | Do not mark complete while compensation unpaid or required inspection unresolved. | FR-OPS-08/10 |
| notifications | In-app notification records | id; recipient_user_id; event_code; title; body; priority; created_at; read_at; archived_at | Recipient based on role and involvement; role/permission authorized. | FR-NOT-01-10 |
| notification_deliveries | Email/WhatsApp delivery attempt | id; notification_id; channel; provider_ref; status; attempt_no; sent_at; failure_code; next_retry_at | Retry/fallback details; channels and provider settings TBD. | FR-NOT-02/04/06 |
| notification_preferences | User/channel preference | id; user_id; event_code; channel; enabled | Critical notifications remain subject to mandatory delivery/security requirements. | FR-NOT-09; OI-15 |
| audit_log_entries | Immutable business audit events | id; occurred_at; actor_type; actor_id; action; target_type; target_id; before_after_summary_redacted; correlation_id; chain_prev_hash nullable; chain_hash nullable | Fase A append-only; app DB role tanpa UPDATE/DELETE atau trigger penolak. Hash chain aktif pada Fase D; raw secret/token tidak disimpan. | FR-RBAC-07; FR-AUD-01-10; PROPOSED K7 |
| technical_log_references | Pointers/metadata for technical log events | id; correlation_id; service; severity; occurred_at; storage_ref; redaction_state | Structured technical logs with masking/RBAC; avoid duplicating large logs in business tables. | NFR-LOG-01 |
| security_incidents | Security incident record | id; detected_at; severity; incident_type; status; evidence_ref; owner_id; resolved_at | Integrity failure triggers incident flow and temporary suspension of dependent critical operations. | FR-AUD-11 |
| report_definitions | Master definisi laporan | id; report_code; name; filters; status; created_at | Definisi bentuk laporan; formula KPI, frekuensi, retensi dan distribusi TBD. | FR-RPT-01-08; OI-16 |
| report_schedules | Konfigurasi eksekusi terjadwal per definisi | id; report_definition_id; schedule; recipients; next_run_at; status | Lifecycle: enabled/disabled; jadwal & penerima dari definisi; eksekusi melalui `scheduled_jobs` (K8). | FR-RPT-01-08; OI-16 |
| report_kpi_selections | KPI yang dipilih per definisi laporan | id; report_definition_id; kpi_code; selection_expr; aggregation; status | Daftar KPI yang dipakai definisi; formula KPI/aggregasi masih TBD. | FR-RPT-01-08; OI-16 |
| one_time_tokens | Verification/password setup/reset token lifecycle | id; type; token_hash; user_id; expires_at; used_at; created_at | Token raw tidak disimpan; one-time; assisted verification/password setup 24 jam (1.272 — Disetujui Project Owner (Ari) 4 Des 2026); detail teknis OI-35 tetap open. | FR-AUTH-02/03; 1.272; OI-35 |
| internal_invitations | Internal account invitation lifecycle | id; email; role_code; token_hash; expires_at; used_at; created_by; status | Invitation token policy remains 5 minutes from SRS; do not conflate with customer verification/password setup token. | FR-AUTH-04/06; OI-14 |
| auth_sessions | Server-side authenticated sessions | id; user_id; session_hash; created_at; expires_at; revoked_at; last_seen_at; csrf_secret_hash (candidate fields; final column set subject to technical review) | DR-AUTH-01 **strategic DECIDED (Project Owner, 5 Des 2026):** server-side opaque session cookie; persistent record in PostgreSQL `auth_sessions` (canonical, OI-38); store only session-credential hash (never raw session ID); cookie `HttpOnly` + `Secure` + appropriate `SameSite`; CSRF protection mandatory; server-side revocation; RBAC permissions remain database-derived. **Technical details PROPOSED (Backend+Frontend+Security):** absolute/idle TTL, session rotation, concurrent session limits, logout/global revocation semantics, SameSite value/cross-origin, CSRF delivery+validation mechanism, secure-cookie dev vs prod, invalidation after password reset/account deactivation/critical permission changes. | API-05; DR-AUTH-01; OI-38 |
| idempotency_keys | Idempotency response store | id; principal_type; principal_id; method; route_template; key; request_hash; response_status; response_body_ref; created_at; expires_at; state | PROPOSED: scope (principal, method+route template, key); min retention 48h; same key + different body -> 422; in progress -> 409. | OI-26; API Spec §2 |
| scheduled_jobs | Scheduled background tasks | id; run_at; job_type; status; attempts; locked_by; locked_at; idempotency_key; last_error; completed_at | PROPOSED K8: scheduler runner with row locks/skip locked; multiple instances safe; retry policy per job type. | ARCH-01; K8; Plan A7a |
| payment_pools | Logical Order net principal pool | id; order_id; pool_sequence; total_principal (net principal); currency; status; created_at | Pool mengagregasi komponen `net_principal_amount` dari transaksi Gateway dan aplikasi Store Credit; `total_principal` = **net principal** (`gross - gateway_fee`, dipotong sekali). Setiap child allocation merujuk source component dan allocation_stage (DP/ABOVE_DP/INTERIM). PROPOSED DB-02/DB-06. **PAY-01/OI-33 (Disetujui Project Owner (Ari) 4 Des 2026):** rumus lama "Store Credit = principal − fee_share" dicabut — `fee_share` hanya rekonsiliasi dan tidak dipotong ulang; OI-33 ditutup 4 Des 2026. **OI-39 (Disetujui Project Owner (Ari) 4 Des 2026, ditutup):** pool parsial sebelum total DP dicatat di Order level dengan atribusi interim deterministik (start time child paling awal, tie-break ID stabil, kewajiban DP dipenuhi satu per satu). | BR-PAY-03/09; OI-33/OI-39 (ditutup 4 Des 2026) |

Catatan sinkronisasi (5 Des 2026): kolom `blocked_start`/`blocked_end` pada
`child_bookings` dan `resource_holds` di atas tetap merupakan atribut domain
(bisnis), tetapi **bukan** penegak konkurensi. Sesuai keputusan DECIDED
(`Clarification Register:46`), konflik hold↔confirmed dicegah oleh satu model
reservasi otoritatif `resource_reservations` yang dijelaskan di §5 dan §7 —
bukan oleh constraint per tabel pada kedua entitas tersebut.

Catatan tindak lanjut non-blocking (A2a service-only, 5 Desember 2026) —
bukan blocker implementasi saat ini, tidak mengubah desain yang telah disetujui,
status OI/R, maupun Coding Gate:

1. `one_time_tokens.user_id` tetap **nullable**; belum ada keputusan untuk
   menjadikannya wajib.
2. Pembuatan user dan penerbitan token **belum atomik** dalam satu transaksi;
   perlu ditindaklanjuti pada work package terpisah.
3. Raw token hanya diproses secara internal dan **tidak boleh** mencapai response
   HTTP maupun log; invariant ini tetap berlaku saat adapter/endpoint ditambahkan.
4. Kebijakan password lengkap **belum diputuskan** (validasi saat ini minimal);
   kompleksitas, rotasi, dan lockout tetap menjadi keputusan Owner/Security.

Keempat butir di atas adalah follow-up, bukan keputusan bisnis baru dan bukan
alasan untuk membuka kembali atau mendesain ulang A2a.

# 5. Aturan relasi dan constraint yang wajib diuji

| **Area** | **Constraint / invariant** | **Catatan implementasi** |
| --- | --- | --- |
| User & RBAC | User dapat memiliki banyak Role; permission hanya melalui Role; effective permission additive; restricted delegation. | Unique active UserRole; permission cache invalidation setelah perubahan; exact permission catalogue OI-12. |
| Order | Maksimal satu Order PENDING_PAYMENT aktif per Customer. | PROPOSED physical enforcement: partial unique index on active status; SQL migration manual may be required; validate against pinned Prisma version. |
| Child Booking | Satu child tepat satu Studio; rentang aktif mencakup sesi + 2h buffer untuk STUDIO. | **DECIDED (`Clarification Register:46`):** satu tabel/view reservasi otoritatif (`resource_reservations`) untuk hold dan confirmed booking. Rentang aktif tetap berupa **generated column**; karena PostgreSQL menolak aritmetika interval di generated column (*not immutable*), nilai `ends_at + 2 jam` dimaterialisasi oleh trigger `BEFORE INSERT OR UPDATE` ke `buffered_until`, lalu generated column memakai `[starts_at, buffered_until)` untuk STUDIO dan `[starts_at, ends_at)` untuk EQUIPMENT. Status non-aktif menghasilkan NULL. Trigger menimpa setiap penulisan, sehingga tidak ada jalur yang bisa mengabaikan buffer. `btree_gist` EXCLUDE pada `studio_id` + rentang aktif mencegah konflik hold↔confirmed lintas status/customer. OI-26 tetap OPEN sampai seluruh sub-item teknis (idempotensi, partial unique PENDING_PAYMENT) diputuskan terpisah; bukti spike DB-09 dicatat di `evidence/08-oi26-db09-gap-closure.log`. |
| Equipment | Satu reservation row = satu booking untuk satu jenis equipment; `quantity` = jumlah unit diminta, integer positif. `STUDIO` tidak memakai quantity (NULL). Global quantity pool tidak melebihi `SUM(quantity)` reservation aktif pada overlap interval. | **DECIDED (konfirmasi Owner, 5 Des 2026):** `quantity Int?` (nullable) di `resource_reservations`; CHECK DB membatasi STUDIO ke `quantity IS NULL` dan EQUIPMENT ke `quantity IS NOT NULL AND quantity > 0`. Kunci semua pool row yang diperlukan dalam urutan `equipment_id` yang konsisten, hitung `COALESCE(SUM(quantity),0)` dari reservation `HELD`/`CONFIRMED` yang overlap, lalu sisipkan reservation dalam satu transaksi atomik. Backfill eksplisit: EQUIPMENT lama = 1, STUDIO = NULL. |
| Price Snapshot | Harga dan itemized charges immutable setelah booking confirmed; reschedule membuat snapshot/history baru. | Jangan update harga lama ketika katalog berubah. |
| Payment | DP direct allocation per child; proportional allocation only ABOVE_DP; exact integer sum atas **net principal**; `fee_share` rekonsiliasi saja (tidak dipotong dua kali). | 1.267/1.268 dan PAY-01/OI-33 (Disetujui Project Owner (Ari) 4 Des 2026); allocation_stage (DP/ABOVE_DP/INTERIM) and source_type required. **OI-39 (Disetujui Project Owner (Ari) 4 Des 2026, ditutup):** atribusi interim deterministik (start time child paling awal, tie-break ID stabil, kewajiban DP dipenuhi satu per satu); tidak ada child CONFIRMED sebelum total DP penuh; timeout → cancel/release/refund principal dikurangi Gateway Fee non-refundable (Fase A manual, Fase B otomatis). **PROPOSED (wajib):** SQL CHECK XOR pada `payment_allocations` antara `gateway_transaction_id` dan `store_credit_application_id`, konsisten dengan `source_type`; validasi saat migration review. |
| Store Credit | Grant ledger additive; remaining balance derived/reconciled; FEFO; expiry masing-masing grant 60 hari. | Ledger append-only; atomic debit agar tidak double-spend. |
| Cancellation | Policy cutoff terhadap latest confirmed schedule; >=24h vs <24h; Gateway Fee tidak kembali. | Boundary tests tepat 24:00:00 dan 23:59:59 wajib ada. |
| Audit | Audit Log append-only; all critical RBAC changes in Phase A-C by Super Admin and recorded. | Hash chain algorithm / keys / retention remains OI-17/OI-21. |

### KANONIKAL (4 Des 2026) - Decision table: terminal state saat DP timeout (§5)

| provider_initiated_at timely? (`< dp_deadline_at`) | Status pada deadline | DP pool lengkap? (= total DP Order) | Hasil terminal | Job pemilik |
| --- | --- | --- | --- | --- |
| Tidak / tidak ada provider acceptance | Apa pun | Tidak | CANCELLED (alasan `PAYMENT_TIMEOUT`) | `dp_deadline_expiry` |
| Tidak / tidak ada provider acceptance | Apa pun | Ya | CANCELLED (alasan `PAYMENT_TIMEOUT`; tidak ada konfirmasi parsial) | `dp_deadline_expiry` |
| Ya | SUCCESS terverifikasi sebelum deadline | Ya | CONFIRMED (bukan timeout) | payment verification |
| Ya | PENDING/UNKNOWN | Ya | Masuk grace/reconciliation s.d. `grace_expires_at`; unresolved ⇒ EXPIRED; late success ⇒ PaymentTransaction tetap SUCCESS dan refund case `MANUAL_ACTION_REQUIRED` (NEW-C-02 — Disetujui Project Owner (Ari) 4 Des 2026, berbasis 1.270), tanpa auto-confirm; auto refund/retry Fase B | `grace_expiry` |
| Ya | PENDING/UNKNOWN | Tidak | **OI-39 (Disetujui Project Owner (Ari) 4 Des 2026, ditutup):** dana parsial dicatat di Order level; atribusi interim deterministik (start time child paling awal, tie-break ID stabil) memenuhi kewajiban DP satu per satu; pada deadline/grace expiry dengan DP incomplete → Order tidak CONFIRMED, slot dilepas, dana dikembalikan ke tender asal dikurangi Gateway Fee non-refundable; Fase A = antrean aksi manual, Fase B = otomatisasi per provider (1.270 untuk auto refund/retry). | `dp_deadline_expiry` / `grace_expiry` |

Catatan: keputusan bisnis dalam tabel ini **Disetujui Project Owner (Ari) 4 Des 2026** (OI-33, OI-39, NEW-C-02/1.270); pemetaan event provider spesifik tetap PROPOSED (OI-03). Penerapan grace saat DP pool masih parsial mengikuti OI-39 yang ditutup 4 Des 2026; `grace_expires_at` mengikuti catatan `orders` (§4).

# 6. Transaction boundaries yang harus dirancang

| **Use case** | **Unit transaksi yang harus atomik** | **Failure / retry handling** |
| --- | --- | --- |
| Submit Order | Validasi semua Child Booking; create Order+Children+Price Snapshots; reserve Studio/Equipment; start 30m timer; create first PaymentTransaction status CREATED atomically; enforce one active PENDING_PAYMENT per Customer. | Jika satu langkah gagal, tidak boleh meninggalkan partial hold/partial Order. Gateway initiation terpisah dan provider acceptance mengisi provider_initiated_at (1.269 — Disetujui Project Owner (Ari) 4 Des 2026). |
| Payment webhook | Verify signature/provider status; dedupe event; persist event; update Payment; update allocation/Order state only once. | Duplicate webhook aman; order-independent/out-of-order event behavior TBD dengan provider. |
| Payment pool allocation | Stage DP: direct per-child obligation. Stage ABOVE_DP: integer proportional allocations via BR-PAY-09; record `fee_share` per Child Booking untuk rekonsiliasi saja (net principal sudah dipotong fee sekali); persist allocation_stage (DP/ABOVE_DP/INTERIM) and source tender references. | Idempotent calculation per pool transaction/version; exact sum per stage atas net principal; fee_share allocation uses same deterministic remainder rule (1.268; PAY-01/OI-33 — Disetujui Project Owner (Ari) 4 Des 2026). Interim DP mengikuti OI-39 (deterministik — Disetujui Project Owner (Ari) 4 Des 2026, ditutup). |
| Store Credit spend | Lock eligible grants FEFO; apply exact amounts; append ledger/application rows; update derived balance safely. FASE B ONLY (OI-40/PAY-06 — Disetujui Project Owner (Ari) 4 Des 2026): application atomik saat submit; credit penuh → PaymentTransaction internal STORE_CREDIT SUCCESS tanpa Gateway attempt; Fase A tidak memakai field `storeCreditApplied`. | Concurrent spends cannot consume same balance twice. |
| Cancellation | Lock Child Booking/financial records; calculate policy; release resource; issue Store Credit ledger dari **net principal allocated** (PAY-01/OI-33 — Disetujui Project Owner (Ari) 4 Des 2026; fee_share rekonsiliasi saja, tidak dipotong ulang); update Order/Child state. | Idempotency key / repeated cancel request cannot double-credit or double-release. |
| Reschedule | Validate one-time limit, cutoff/approval, availability, price delta, payment; replace schedule/reservation and create snapshot/history. | Do not reset original DP timer; only selected child changes. |
| Checkout | Confirm inspection complete and compensation settled; persist final checkout state and evidence. | Cannot transition complete with unsettled compensation. |

# 7. Index, key, retention, and timezone decisions

DECIDED (OI-38, 4 Des 2026): separate physical names for operational booking sessions (`sessions`) and authentication sessions (`auth_sessions`).
DECIDED (strategic, DR-AUTH-01, Project Owner 5 Des 2026): `auth_sessions` stores server-side opaque session records; only session-credential hash is stored (never raw session ID); cookie `HttpOnly` + `Secure` + appropriate `SameSite`; CSRF protection mandatory; server-side revocation; RBAC permissions remain database-derived. Remaining PROPOSED technical details (Backend+Frontend+Security review): absolute/idle TTL, session rotation, concurrent session limits, logout/global revocation semantics, SameSite value/cross-origin, CSRF delivery+validation mechanism, secure-cookie dev vs prod, invalidation after password reset/account deactivation/critical permission changes.

PROPOSED - money serialization: store rupiah using PostgreSQL BIGINT/Prisma BigInt; JSON API uses integer numbers only within JavaScript safe integer range (maximum 9,007,199,254,740,991). Document a business maximum below/equal to this technical limit before production data entry.

**DECIDED — model satu tabel reservasi otoritatif (`Clarification Register:46`):** `resource_reservations` menampung hold dan confirmed booking. Studio memakai `btree_gist` EXCLUDE pada `studio_id` + `active_blocked_range`, dengan rentang **generated column** `[starts_at, buffered_until)`; `buffered_until = ends_at + 2 jam` ditimpa oleh trigger `BEFORE INSERT OR UPDATE` (PostgreSQL menolak interval di generated column). EQUIPMENT memakai `[starts_at, ends_at)`. Status `CANCELLED`/`EXPIRED` menghasilkan NULL sehingga tidak conflict. Equipment memakai `quantity Int?` (STUDIO NULL, EQUIPMENT integer positif); kapasitas = `SUM(quantity)` reservation aktif yang overlap, dengan lock pool berurutan menurut `equipment_id` dan check + insert dalam satu transaksi atomik. Prisma tidak dapat menyatakan constraint ini; SQL migration yang direview menjadi sumber enforcement. Migration lama `20261204000000_db09_db10_spike` dipertahankan identik dengan HEAD; seluruh perubahan F1/F4 ada di migration lanjutan `20261205000000_oi26_db09_upgrade`, yang men-drop eksplisit `resource_reservations_studio_excl` dan CHECK lama sebelum `DROP COLUMN` (tidak mengandalkan drop otomatis). Bukti: `evidence/08-oi26-db09-gap-closure.log` dan `evidence/09-oi26-db09-f1-f4.log` (13/13 PASS, fresh + upgrade). Sub-item lain yang masih **PROPOSED** dan tidak ditutup di sini: partial unique index satu `PENDING_PAYMENT` aktif per Customer (`DDD:159`) dan idempotency key store (`API:71`, `:76–91`). OI-26 tetap **OPEN** sampai sub-item tersebut diputuskan terpisah.

Catatan tindak lanjut non-blocking (review DB-09, 5 Desember 2026):

1. Trigger `BEFORE INSERT OR UPDATE` menimpa `buffered_until`, tetapi upaya
   INSERT/UPDATE langsung yang sengaja mengirim nilai `buffered_until` salah
   belum diuji secara terpisah; bukti yang ada terbatas pada jalur tulis normal.
2. Nilai `blocked_end` lama belum dibandingkan satu per satu terhadap buffer
   STUDIO 2 jam yang diturunkan. Backfill memakai `ends_at + 2 jam` sebagai
   aturan kanonik.
3. Pada upgrade ke database yang sudah terisi, overlap reservation lama dapat
   menghalangi pemasangan EXCLUDE. Pemeriksaan konflik legacy dan remediasi
   perlu ditentukan sebelum deployment ke database terisi.

Ketiga butir di atas adalah **non-blocking follow-up work**: tidak mengubah
desain yang telah disetujui, SQL/schema/test, maupun status OI-26, R-04, dan
Coding Gate.

- Primary key strategy (UUID vs generated integer), FK on delete/update policy, naming conventions, and compound indexes remain technical recommendations; choose consistently after Prisma migration prototype.

- Candidate indexes: users(normalized_email unique), orders(customer_id,status,submitted_at), child_bookings(studio_id,starts_at,ends_at,status), resource_holds(resource_type,resource_id,starts_at,ends_at,hold_status), payment_transactions(order_id,status), payment_events(provider_event_id unique per provider), store_credit_grants(customer_id,expires_at), audit_log_entries(occurred_at,actor_id,target_type,target_id). These are suggestions to validate using expected query patterns.

- Timezone ID is Asia/Jakarta. A proposed storage approach is UTC instants in PostgreSQL timestamptz with conversion at API/display boundaries to Asia/Jakarta, but final policy must be reviewed before migration because OI-09 still requires technical detail.

- Retention periods, deletion/anonymization, archive and legal hold are not decided. Do not implement destructive cleanup until OI-21 and legal policy are resolved.

# 8. Data migration and seed strategy

- Use Prisma migrations for versioned schema changes; migration files must be reviewed and reversible where feasible.

- Seed only required system data: built-in roles, approved permission catalogue and initial reference values after permission matrix is reviewed.

- Do not seed production secrets, real Customer records, or fabricated transactional history.

- Keep demo/test data isolated from production and make test fixtures reproducible.

- Add migration checks for monetary integer types, unique email, unique active PENDING_PAYMENT per Customer, foreign-key integrity, and allocation sum reconciliation.

# 9. Open items and review checklist

| **ID** | **Pertanyaan / keputusan tersisa** | **Owner / status** |
| --- | --- | --- |
| OI-01 | Nominal/persentase DP, min/max/default dan config scope. | Product Owner + Finance - Open |
| OI-02 | Studio pricing catalogue, weekday/weekend/holiday, rate schedule, rounding. | Manager + Finance - Open |
| OI-03/04/05 | Payment gateway/vendor, fee pass-through, tax/service fee legal and calculation. | Backend + Finance + Legal - Open / Pre-launch |
| OI-08 | Final status model setiap aggregate. Dokumen State Model ini draft untuk review. | Backend + QA - Open |
| OI-09 | Timezone ID Asia/Jakarta sudah dikonfirmasi PO; storage/serialization/display policy harus ditetapkan sebelum migration/API contract. | Backend + PO - partially open |
| OI-11 | Store Credit expiry notice/correction/reversal/failed payment/account closure. | Finance + Backend - Open |
| OI-12/13 | Permission catalogue, critical list, manager/staff boundaries. | Security + PO + Operations - Open |
| OI-17/18/21 | Audit integrity, backup/DR, retention/legal hold. | Security + Infrastructure + Legal - Open |
| OI-26 | PK/FK, indexes, transaction boundaries, idempotency, exclusion constraint studio, row-lock equipment, partial unique PENDING_PAYMENT dan spike PostgreSQL/Prisma. | Backend + QA - **OPEN**. Model satu tabel reservasi = DECIDED (`register:46`) dan bukti spike DB-09/DB-10 diperbarui di `evidence/08-oi26-db09-gap-closure.log` serta `evidence/09-oi26-db09-f1-f4.log`. Tetap OPEN karena idempotensi (`API:71/76–91`) dan partial unique PENDING_PAYMENT (`DDD:159`) masih PROPOSED serta memerlukan Brief/ACC terpisah. R-04 tidak dinaikkan otomatis. |
| OI-33 | GROSS-TO-NET — `gross_collected_amount`, `gateway_fee_amount`, `net_principal_amount = gross - fee`; alokasi/Store Credit memakai net principal; `fee_share` rekonsiliasi saja, tidak dipotong dua kali (PAY-01). | **DITUTUP — Disetujui Project Owner (Ari) 4 Des 2026** |
| OI-34 | MFA scope and phase for Super Admin/Manager and step-up critical permissions. Cakupan fase (Fase D) ditetapkan 1.271 (Disetujui Project Owner (Ari) 4 Des 2026); detail teknis tetap open. | Product Owner + Security - Open |
| OI-35 | Verification/password setup token expiry and one-time/hash policy. Token 24 jam ditetapkan 1.272 (Disetujui Project Owner (Ari) 4 Des 2026); detail teknis tetap open. | Security + Backend - Open |
| OI-36 | Same-day operating hours no-midnight-crossing policy — 1.273 (Disetujui Project Owner (Ari) 4 Des 2026); detail teknis tetap open. | PO + Manager + Backend - Open |
| OI-38 | Physical naming distinction between operational sessions and authenticated sessions. | **DITUTUP (naming)** - nama kanonik `auth_sessions` diputuskan (Clarification Register:50, 4 Des 2026). Detail teknis auth session mengikuti DR-AUTH-01 strategic DECIDED (Project Owner 5 Des 2026) + detail PROPOSED. |
| OI-39 | DP parsial di Order level; atribusi interim deterministik (start time child paling awal, tie-break ID stabil), DP obligation dipenuhi satu per satu; tidak ada child CONFIRMED sebelum total DP penuh; pada deadline/grace expiry dengan DP incomplete → Order tidak confirm, slot dilepas, refund ke tender asal dikurangi Gateway Fee non-refundable (Fase A antrean manual; Fase B otomatis per provider). | **DITUTUP — Disetujui Project Owner (Ari) 4 Des 2026** |
| PAY-06 | Store Credit FASE B ONLY; Fase A tidak menerapkan Store Credit untuk DP/konfirmasi dan field `storeCreditApplied` tidak tersedia di Fase A. | **DISETUJUI — Disetujui Project Owner (Ari) 4 Des 2026** |
| PAY-07 | REKOMENDASI teknis (belum disetujui): satu tender ledger — `payment_transactions` menyimpan `transaction_type` + `tender_method` (GATEWAY/CASH/QRIS/EDC); `compensation_payments` REFERENCES transaksi tersebut dan bukan second money record; `QRIS_AT_RECEPTION`/`EDC_AT_RECEPTION` dicabut. | Product Owner + Finance + Backend - OPEN (teknis) |
| NEW-C-02 | `REFUND_REQUIRED` bukan status PaymentTransaction; refund case `MANUAL_ACTION_REQUIRED` dapat di-assign, diselesaikan, diaudit tanpa menulis ulang fakta pembayaran; late success → manual follow-up Fase A, auto refund/retry Fase B (1.270). | Product Owner + Finance + Backend + QA — berbasis 1.270 (Disetujui Project Owner (Ari) 4 Des 2026); ownership teknis tetap Backend/Finance/QA |
| OI-40 | Store Credit FASE B ONLY; application atomik saat submit; credit penuh → PaymentTransaction internal STORE_CREDIT SUCCESS tanpa attempt Gateway; field `storeCreditApplied` tidak tersedia di Fase A. | **DITUTUP — Disetujui Project Owner (Ari) 4 Des 2026** |

| **GATE DATABASE DESIGN**<br>Sebelum coding migration, Backend harus mereview entity ownership, FK/cascade policy, uniqueness, concurrency strategy, timezone approach, monetary types, and transaction boundaries. Setiap keputusan baru yang memengaruhi business rules harus melalui Product Owner dan change control. |
| --- |
