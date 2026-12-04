> Header: VMS | BUSINESS PROCESS AND STATE MODEL | CANDIDATE 0.2
> Footer: Dokumen desain kandidat - belum disetujui / belum menjadi baseline | 3 Desember 2026

**STUDIO VENUE<br>MANAGEMENT SYSTEM**

**BUSINESS PROCESS & STATE MODEL**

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
| 0.2 Candidate | 3 Desember 2026 | v0.2: explicit DP and ABOVE_DP transitions, payment initiated provider reference, Fase A edge cases, fee_share cancellation, reschedule approval state, scheduler triggers and expanded transition tests. | Candidate for Technical Review |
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

# 1. Tujuan

Dokumen ini mendefinisikan alur bisnis lintas modul dan kandidat state transition untuk mengurangi interpretasi berbeda antara Backend, Frontend, dan QA. SRS menyatakan state machine final sebagai OI-08; karena itu tabel berikut adalah rancangan awal untuk direview, bukan penambahan status bisnis final.

# 2. Prinsip state model

- Pisahkan state Order, Child Booking, Payment Transaction, Refund, Session/Operations, Checkout, Store Credit ledger, dan Role Change Request. Jangan memakai satu status generik untuk semua aggregate.

- Setiap transisi harus memiliki actor/system trigger, guard condition, side effect, Audit Log/Status History, dan retry/idempotency policy.

- Status akhir yang tidak terdefinisi di SRS ditandai TBD. Implementer tidak boleh menambahkan status final hanya untuk kemudahan coding.

- Order adalah parent settlement; Child Booking adalah unit studio, schedule, cancellation/reschedule dan operation.

- Semua decision about times use latest confirmed Child Booking schedule and Asia/Jakarta business timezone.

# 3. Alur utama - Customer self-service

| **Urutan** | **Aktor / sistem** | **Proses dan kontrol** | **Output / status** |
| --- | --- | --- | --- |
| 1 | Customer | Melihat katalog publik, detail studio, tarif, jam operasional, fasilitas, informasi availability yang boleh dipublikasi. | Tidak perlu login untuk melihat informasi publik. |
| 2 | Customer + Auth | Customer registrasi, verifikasi email, login. Self-service booking mensyaratkan email terverifikasi. | User aktif/verified sesuai status account. |
| 3 | Customer | Memilih satu atau lebih Child Booking: tepat satu studio per child, start time mengikuti granularity studio (default 15 menit), durasi kelipatan 1 jam, minimum 2 jam dari waktu submit. | Draft payload; tidak ada hold sampai submit. |
| 4 | Backend | Validasi jam operasi, studio blocks, studio overlap + buffer 2 jam, global equipment quantity dan equipment blocks; validasi harga. | Availability valid/invalid. |
| 5 | Backend transaction | Pada submit: create Order PENDING_PAYMENT, Child Booking, Price Snapshot, resource holds, timer 30 menit dan transaksi payment pertama bersamaan. Maksimal satu pending Order aktif per Customer. | Atomic create; no partial hold. |
| 6 | Payment Gateway | Customer membayar DP; backend verifikasi webhook/provider status. | DP verified -> booking confirmed; unresolved -> grace path. **KANONIKAL (OI-40/PAY-06 — Disetujui Project Owner (Ari) 4 Des 2026): Store Credit hanya FASE B (SRS §10); Fase A tidak menerapkan Store Credit untuk DP/konfirmasi dan field `storeCreditApplied` tidak diekspos di Fase A.** Di Fase B application atomik saat submit; credit penuh → PaymentTransaction internal STORE_CREDIT SUCCESS tanpa attempt Gateway. OI-40 ditutup 4 Des 2026. |
| 7 | System + Customer | Pengingat H-24/H-2 berdasarkan Child Booking aktif paling awal; pelunasan Order satu checkout. | Unpaid balance outstanding. |
| 8 | Staff | Check-in QR, identitas, booking, dan pembayaran diverifikasi Staff; akses diberikan setelah validasi. | Session tetap terikat jadwal. |
| 9 | Staff + Customer | Session, equipment handover/return, overtime, damage/dispute, compensation. | Operation records and obligations. |
| 10 | Staff + System | Inspection dan strict settlement. Checkout tidak complete jika kompensasi terkonfirmasi belum dibayar. | Checkout completion hanya setelah seluruh guard dipenuhi. |

# 4. Alur assisted booking

- Staff/Manager yang memiliki permission memasukkan nama lengkap, email, dan telepon Customer; tidak membuat password untuk Customer.

- Sistem membuat akun Customer dengan status PENDING_VERIFICATION dan mengirim tautan verifikasi/pengaturan password.

- Booking dapat diselesaikan sebelum email diverifikasi. Customer tidak dapat login sampai verifikasi selesai.

- Notifikasi booking tetap dikirim ke email yang didaftarkan. Guest booking tidak didukung.

- Semua availability, advance booking minimum 2 jam, buffer, hold, timer dan payment rules identik dengan self-service. Staff tidak boleh waive 2 jam untuk walk-in.

# 5. Order state model - kandidat

| **Current state** | **Trigger / guard** | **Next state** | **Side effects / notes** |
| --- | --- | --- | --- |
| Draft / not submitted | Customer/authorized Staff submits; all children/resources validate. | PENDING_PAYMENT | Create Order+children+snapshots; holds + 30m timer + internal transaction CREATED atomically. Gateway attempt is not initiated until provider accepts method and returns reference. |
| PENDING_PAYMENT | Total DP seluruh Child Booking terpenuhi dan payment status verified. | CONFIRMED | 1.267 (Disetujui Project Owner (Ari) 4 Des 2026): tidak ada konfirmasi parsial; seluruh child tetap PENDING_PAYMENT sampai total DP Order terpenuhi. DP allocation direct per child; ABOVE_DP proportional. **OI-39 (Disetujui Project Owner (Ari) 4 Des 2026, ditutup):** sebelum total DP penuh, dana dicatat di Order level dengan atribusi interim deterministik (start time child paling awal, tie-break ID stabil) yang memenuhi kewajiban DP satu per satu. **Store Credit FASE B ONLY (OI-40/PAY-06 — Disetujui Project Owner (Ari) 4 Des 2026); field `storeCreditApplied` tidak tersedia di Fase A; di Fase B application atomik saat submit dan credit penuh → STORE_CREDIT SUCCESS internal tanpa Gateway attempt.** |
| PENDING_PAYMENT | Deadline reached; no unresolved PENDING/UNKNOWN provider outcome. | CANCELLED | Release all holds; record timeout cancellation. |
| PENDING_PAYMENT | At deadline status PENDING/UNKNOWN. | PENDING_PAYMENT (grace/reconciliation substate TBD) | Hold at most 15 extra minutes while inquiry/reconciliation continues. |
| PENDING_PAYMENT + grace | Grace expiry job reached; still unresolved after Gateway accepted attempt before deadline. | EXPIRED | Release slots; flag late success reconciliation. Fase A late success → **NEW-C-02 (Disetujui Project Owner (Ari) 4 Des 2026, berbasis 1.270):** PaymentTransaction tetap SUCCESS dan refund case `MANUAL_ACTION_REQUIRED` untuk manual follow-up; automatic refund/retry Fase B (1.270). |
| CONFIRMED | Child schedule reaches check-in period and payment remains outstanding. | PENDING_CHECK_IN (scope per Child Booking / mapping TBD) | Staff checks full balance at reception before access. |
| CONFIRMED / PENDING_CHECK_IN | Staff marks late arrival/no-show according to configured grace and manual confirmation. | LATE / NO_SHOW (Child Booking operational status) | No auto-cancel solely on grace expiry; Staff confirms cancellation/release. |
| Operational checkout begins | Inspection or confirmed compensation remains unresolved. | CHECKOUT_PENDING | Cannot complete until inspection and all confirmed compensation obligations settled. |
| All children cancelled | Each child processed per cancellation rules. | CANCELLED | Order becomes CANCELLED if all Child Bookings cancelled. |
| PENDING_PAYMENT | DP pool below total DP at deadline or Gateway never accepted payment attempt before deadline. | CANCELLED | No Child Booking is CONFIRMED; release all holds and record reason PAYMENT_TIMEOUT. **OI-39 (Disetujui Project Owner (Ari) 4 Des 2026, ditutup):** dana parsial di Order level dengan atribusi interim deterministik (start time child paling awal, tie-break ID stabil, kewajiban DP dipenuhi satu per satu); Order tidak dikonfirmasi, slot dilepas, dana dikembalikan ke tender asal dikurangi Gateway Fee non-refundable — Fase A antrean aksi manual, Fase B otomatis per provider. (1.267/1.269 — Disetujui Project Owner (Ari) 4 Des 2026) |

**PROPOSED — cancellation reason codes (§5/§7):** `PAYMENT_TIMEOUT` (DP tidak lengkap / tidak ada provider acceptance tepat pada deadline; job pemilik `dp_deadline_expiry`) dan `UNPAID_AT_CHECK_IN` (saldo belum lunas saat check-in di resepsionis) dipakai berdampingan sebagai kode alasan pembatalan, bukan status final aggregate. Enum fisik dan daftar lengkap reason code menunggu review **OI-08**.

| MINIMUM FASE A STATE SET - USULAN K11<br>Order dan Child Booking menggunakan status PENDING_PAYMENT, CONFIRMED, CANCELLED, dan EXPIRED. PENDING_CHECK_IN, LATE, NO_SHOW, dan CHECKOUT_PENDING adalah status operasional tingkat Child Booking pada Fase C; status Order diturunkan dari status Child Booking. Pemetaan final Payment, Refund, Store Credit, Session, Checkout dan Role Request tetap perlu review pada OI-08; enum fisik belum menjadi baseline. |
| --- |

# 6. Child Booking state model - kandidat

| **Status / phase** | **Transition trigger** | **Guard / business rule** |
| --- | --- | --- |
| PENDING_PAYMENT | Order submit | Child Booking termasuk ke Order PENDING_PAYMENT dan terikat Resource Hold. |
| CONFIRMED | Only after aggregate Order DP fully satisfied and verified. | 1.267 (Disetujui Project Owner (Ari) 4 Des 2026): DP obligation is allocated directly to each child; no partial child confirmation. ABOVE_DP pool then allocated proportionally. **OI-39 (Disetujui Project Owner (Ari) 4 Des 2026, ditutup):** atribusi interim deterministik di Order level (start time child paling awal, tie-break ID stabil, kewajiban DP dipenuhi satu per satu) sebelum DP penuh; tidak ada child CONFIRMED lebih awal. |
| PENDING_CHECK_IN | At/near scheduled start with balance unpaid | Staff verifies payment at reception; no venue access until required settlement. |
| LATE | Session start has passed and configured grace elapsed without check-in | Staff contacts Customer; status not automatically cancelled. |
| NO_SHOW | Staff manually confirms no-show | Release/cancellation action requires Staff confirmation; reason/history logged. |
| CHECKOUT_PENDING | Checkout requested while inspection/compensation remains | Strict Settlement: cannot complete until obligations settled. |
| CANCELLED | Cancellation successfully processed | Policy applied to selected child; resources released; payment/credit ledger updated. |
| EXPIRED | Unresolved payment after grace and resource release (scope/status mapping TBD) | Must not auto-confirm from late success; refund case `MANUAL_ACTION_REQUIRED` (NEW-C-02 — Disetujui Project Owner (Ari) 4 Des 2026, berbasis 1.270); PaymentTransaction tetap SUCCESS bila provider sukses. |
| PENDING_PAYMENT | Total DP Order pool less than aggregate child DP obligations at deadline. | No child transitions to CONFIRMED; Order cancels/expires according to payment edge-case; resource holds released. **OI-39 (Disetujui Project Owner (Ari) 4 Des 2026, ditutup):** atribusi interim deterministik (start time child paling awal, tie-break ID stabil, kewajiban DP dipenuhi satu per satu); refund ke tender asal dikurangi Gateway Fee non-refundable (Fase A antrean manual; Fase B otomatis per provider). (1.267) |

# 7. Payment and Refund state model

| **Aggregate** | **Known status / event from SRS** | **Rules / transition behavior** | **Open mapping** |
| --- | --- | --- | --- |
| PaymentTransaction | CREATED at Order submit | Internal payment record exists; not yet an initiated provider attempt. When selected method is accepted by Gateway and provider reference returned, status PENDING and provider_initiated_at is stored. Only timestamp before DP deadline is timely (1.269 — Disetujui Project Owner (Ari) 4 Des 2026). | API/Gateway mapping OI-03; provider_reference is required evidence. |
| PaymentTransaction | SUCCESS verified | PaymentTransaction SUCCESS verified is recorded at Order level. 1.267 (Disetujui Project Owner (Ari) 4 Des 2026): after aggregate DP is fully satisfied, allocate DP directly to each Child Booking obligation; no partial confirmation. Only amounts above total DP are allocated proportionally under BR-PAY-09. **OI-39 (Disetujui Project Owner (Ari) 4 Des 2026, ditutup):** dana parsial dicatat di Order level; atribusi interim deterministik = start time Child Booking paling awal, tie-break ID stabil, memenuhi kewajiban DP satu per satu; tidak ada Child Booking CONFIRMED sebelum total DP penuh; idempotent processing is required. | PROPOSED K9 / REKOMENDASI PAY-07 (belum disetujui, teknis): `transaction_type` GATEWAY / STORE_CREDIT / CASH dengan `tender_method` GATEWAY/CASH/QRIS/EDC pada satu ledger; `QRIS_AT_RECEPTION`/`EDC_AT_RECEPTION` dicabut; confirm physical schema in DDD/API review. |
| PaymentTransaction | PENDING/UNKNOWN at 30m deadline | Only when provider_initiated_at is before dp_deadline_at: keep hold up to 15-minute grace and continue inquiry/reconciliation. If no provider acceptance before deadline, no grace hold is granted. | Define exact transition/event scheduler. |
| PaymentTransaction | Late success after slot release | Do not confirm/double-book. PaymentTransaction **tetap SUCCESS** bila provider sukses — status tidak ditulis ulang. **NEW-C-02 (Disetujui Project Owner (Ari) 4 Des 2026, berbasis 1.270):** refund case berstatus `MANUAL_ACTION_REQUIRED`; refund net principal ke metode asal; Gateway Fee tidak dikembalikan (dipotong sekali saat net principal — PAY-01/OI-33, 4 Des 2026); auto refund/retry Fase B. | Map to internal refund case, bukan status PaymentTransaction. |
| Refund (case/record, bukan PaymentTransaction) | temporary failure; permanent rejection; retry exhausted | Automatic idempotent retry pada Fase B (1.270 — Disetujui Project Owner (Ari) 4 Des 2026); permanent rejection/retry exhaustion escalated for manual resolution. | **PROPOSED refund case status enum:** `REQUESTED` → `RETRYING` → `SUCCEEDED` / `FAILED_TEMPORARY` → `FAILED_PERMANENT` / `RETRY_EXHAUSTED` → `MANUAL_RESOLUTION`, dengan **`MANUAL_ACTION_REQUIRED`** (NEW-C-02 — Disetujui Project Owner (Ari) 4 Des 2026, berbasis 1.270) untuk late success Fase A — case dapat di-assign, diselesaikan, diaudit tanpa mengubah fakta pembayaran. **PROPOSED retry policy outline:** retry idempoten dengan exponential backoff (mis. 1m/5m/15m/1h; jumlah retry maksimal TBD), lalu eskalasi ke manual resolution. Detail provider-specific dan jadwal final mengikuti **OI-03 + FR-PAY-06** (catatan: OI-06 sudah closed untuk DP-per-child, bukan referensi refund). |

**PROPOSED - monotonic provider-state ranking & rule inquiry-over-webhook (untuk memenuhi SM-10):** peringkat PROPOSED: `CREATED` = 0; `PENDING` = 1; `UNKNOWN` = 1 (tier unresolved, tidak lebih tinggi dari PENDING); `SUCCESS` = 2; `FAILED` = 2 (terminal). Aturan utama: state tidak pernah mundur ke peringkat lebih rendah — event/webhook dengan peringkat ≤ peringkat saat ini diabaikan (mis. PENDING setelah SUCCESS ditolak, sehingga state tidak mundur). **Inquiry boleh meng-override webhook** hanya bila: (a) hasil inquiry terverifikasi (tanda-tangan/validasi provider), (b) state saat ini masih non-terminal (CREATED/PENDING/UNKNOWN), dan (c) peringkat inquiry lebih tinggi dari peringkat saat ini; inquiry tidak boleh menimpa state terminal. Karena UNKNOWN dan PENDING berperingkat sama, perpindahan keduanya tidak dianggap kemunduran. Mapping event provider-spesifik dan nama status akhir tetap menjadi **OI-03**.

**PROPOSED — cancellation reason codes (lihat §5):** `PAYMENT_TIMEOUT` dan `UNPAID_AT_CHECK_IN` dipakai sebagai kode alasan pembatalan yang konsisten di seluruh aggregate; bukan status final, dan tunduk pada review OI-08.

# 8. Cancellation and reschedule process

| **Event / condition** | **Rule** | **Required side effects** |
| --- | --- | --- |
| Cancellation >=24 hours | 1.268 + **PAY-01/OI-33 (Disetujui Project Owner (Ari) 4 Des 2026):** Child Credit = **net principal allocated** to selected child (Gateway Fee sudah dipotong sekali saat membentuk net principal pool); `fee_share` hanya atribut **rekonsiliasi** dan TIDAK dikurangkan lagi. Gateway Fee is not returned. Exactly 24:00:00 included. | Use latest confirmed schedule; fee_share sourced from transaction-level fee and allocation untuk rekonsiliasi; record Store Credit ledger grant. |
| Cancellation <24 hours | DP obligation of selected child is forfeited; principal paid above that DP may become Store Credit dari **net principal allocated** (PAY-01/OI-33 — Disetujui Project Owner (Ari) 4 Des 2026; fee_share rekonsiliasi saja, tidak dipotong ulang). Gateway Fee is non-refundable. | 1.267/1.268 (Disetujui Project Owner (Ari) 4 Des 2026); child-level allocation stage and fee_share required (rekonsiliasi). |
| Partial Order cancellation | Each selected Child Booking processed independently. | Other Child Bookings remain unchanged; pool allocations and balances reconciled. |
| Full Order cancellation | Cancel all active Child Bookings; if all cancelled, Order CANCELLED. | Release all resources and update order settlement. |
| Reschedule >=24h | Customer self-service; at most one per Child Booking. | Validate availability; new Price Snapshot; higher amount paid before locking; lower difference Store Credit 60 days. |
| Reschedule <24h | Requires Manager approval. | PROPOSED state in reschedule_records: PENDING_APPROVAL -> APPROVED/REJECTED. Old schedule/resource hold remains active until approval. At approval, new availability is revalidated atomically; if unavailable, reject with reason. |
| Reschedule while DP outstanding | Allowed within original payment window; combined outstanding DP + price delta can be one transaction. | Do not reset original 30-minute timer; lock new schedule after verified success. |

# 9. Store Credit lifecycle

**Catatan fase (OI-40/PAY-06 — Disetujui Project Owner (Ari) 4 Des 2026):** seluruh lifecycle Store Credit di bagian ini berlaku **FASE B**; Fase A tidak menerapkan Store Credit untuk DP/konfirmasi dan field `storeCreditApplied` tidak tersedia di Fase A. Di Fase B application atomik saat submit; credit penuh → PaymentTransaction internal STORE_CREDIT SUCCESS tanpa attempt Gateway. OI-40 ditutup 4 Des 2026.

## PROPOSED - STORE CREDIT LIFECYCLE DETAILS

- Issue creates a Store Credit grant with its own issued amount and expiry 60 days from issue.

- Use is a payment tender, not a discount. It can cover DP fully/partially and balance; apply DP first where applicable.

- Consumption is FEFO (grant expiring soonest first); partial/repeated use allowed; remaining credit retains original expiry.

- Ledger records issue, use, partial use, expiry and any correction/reversal. Failed payment, account closure and notification details remain OI-11.

## PROPOSED - JOB SCHEDULER TRIGGERS (K8)

Fase A jobs: dp_deadline_expiry, grace_expiry, payment_reconciliation, email_retry (antrean aksi manual untuk OI-39). Fase B: refund_retry and store_credit_expiry (auto refund/retry — 1.270, Disetujui Project Owner (Ari) 4 Des 2026; otomatisasi atribusi DP per provider untuk OI-39). Fase B/C: reminders H-24/H-2, aligned with notification implementation phase. Fase D: role_request_expiry (MFA Fase D — 1.271, Disetujui Project Owner (Ari) 4 Des 2026). Job record must be idempotent and safely locked across multiple API instances.

# 10. Operational session, checkout, compensation

- Session schedule remains anchored to confirmed booking schedule; early arrival does not start session early and late arrival does not shift scheduled end.

- Manager configures late grace period. After start without check-in, status can become LATE; Staff contacts Customer and may manually mark NO_SHOW. No auto-cancel solely because grace elapsed.

- Overtime/additional equipment: Customer request -> Staff availability check (including next booking and studio 2h buffer) -> system price -> Staff approve/reject -> charge attached to Order -> payment before leaving.

- Equipment handover/return captures quantity, pre/post condition, timestamps, discrepancies, loss and damage.

- Damage is evidence-based; Customer dispute is formal; Manager makes final decision within RBAC permissions.

- Strict settlement: confirmed compensation must be settled before checkout can complete. QRIS/EDC/Cash compensation payments are recorded on Order.

# 11. Role Change Request state model

| **Status** | **Meaning** | **Transition/side effect** |
| --- | --- | --- |
| PENDING | Request submitted and awaits configured approver roles/count. | Request expiry 24h; requester cannot approve own request; no permission change before approved. |
| REVISION | Approver requests revision before final approval. | Requester edits and resubmits; approval restarts; revision history retained. |
| APPROVED | Required authorized approvals complete. | Preview is revalidated; change executes atomically; cache invalidated. |
| REJECTED | Any rejection rejects request. | Reason mandatory; no configuration change. |
| CANCELLED | Requester cancels in-progress request. | Stop approval; no change applied. |
| EXPIRED | 24h expiry reached. | Auto-cancel; no change applied. |
| RETRY_EXHAUSTED | Atomic execution failed beyond allowed retries. | Maximum 3 retries per SRS; escalate; no partial permission state. |

Aturan sementara Fase A-C: critical permission changes are made directly by Super Admin, logged to Audit Log, with no approval workflow. Once FR-RBAC-08 through FR-RBAC-16 are implemented, advanced approval workflow replaces this temporary rule completely. This is a confirmed PO rule, not a new final approval model.

# 12. Required transition tests

| **Test ID** | **Given / When** | **Expected result** |
| --- | --- | --- |
| SM-01 | Two PENDING_PAYMENT Orders submitted concurrently for same Customer. | At most one succeeds; other rejected without resource hold. |
| SM-02 | Payment PENDING/UNKNOWN exactly at 30-minute DP deadline. | Grace hold max 15 minutes; no premature release before grace ends. |
| SM-03 | Late verified success after resource hold released. | No auto-confirm; principal refund requested; Gateway Fee excluded. |
| SM-04 | Cancellation exactly 24:00:00 before latest confirmed start. | >=24h rule; all received payment less Gateway Fee -> Store Credit, dengan pemotongan fee **sekali** saat pembentukan net principal pool; Store Credit per child = net principal allocated, `fee_share` rekonsiliasi saja (PAY-01/OI-33 — Disetujui Project Owner (Ari) 4 Des 2026). |
| SM-05 | Cancellation 23:59:59 before latest confirmed start. | <24h rule; DP forfeited; additional amount above DP -> Store Credit. |
| SM-06 | Child schedule rescheduled once then a second reschedule submitted. | Second reschedule rejected per one-time limit. |
| SM-07 | Checkout while confirmed compensation unpaid. | Remain CHECKOUT_PENDING; no completion. |
| SM-08 | Role request rejected/expired/cancelled. | No permission mutation. |
| SM-09 | Gateway mengirim webhook yang sama dua kali. | Satu payment state transition/allocation saja; duplicate event di-dedupe. Fase A. |
| SM-10 | Webhook datang tidak berurutan (mis. PENDING setelah SUCCESS). | State tidak mundur; provider inquiry/sequence rule memastikan status final. Fase A. |
| SM-11 | Gateway provider acceptance tepat 30:00 vs setelah deadline. | provider_initiated_at must be strictly earlier than dp_deadline_at; exactly 30:00 is not before the deadline and is therefore not timely under 1.269 (Disetujui Project Owner (Ari) 4 Des 2026). Fase A. |
| SM-12 | Gateway PENDING/UNKNOWN tetap unresolved tepat 45:00 (30m + 15m). | Job grace expiry melepas hold. Jika payment success baru diterima setelah release, **NEW-C-02 (Disetujui Project Owner (Ari) 4 Des 2026, berbasis 1.270):** PaymentTransaction tetap SUCCESS dan refund case ditandai `MANUAL_ACTION_REQUIRED` untuk manual follow-up; jangan menandai case tersebut sebelum late success terjadi. Fase A. |
| SM-13 | Race antara hold release dan late-success webhook. | Satu transaksi menentukan release; late success tidak auto-confirm/double-book; PaymentTransaction tetap SUCCESS dan refund case `MANUAL_ACTION_REQUIRED` (NEW-C-02 — Disetujui Project Owner (Ari) 4 Des 2026, berbasis 1.270). Fase A. |
| SM-14 | Cancellation request yang sama diproses dua kali. | Idempotency mencegah double release dan double credit. Fase B. |
| SM-15 | Dua permintaan spend Store Credit berjalan serentak. | Ledger lock/transaction mencegah double spend; saldo tidak negatif. Fase B. |
| SM-16 | Jumlah principal allocation per stage dibanding pool terkait. | Jumlah selalu tepat sama dengan DP pool atau ABOVE_DP pool; tidak memakai float. Fase A. |
| SM-17 | Self-service dan assisted submit bersamaan untuk Customer sama. | Maksimal satu Order PENDING_PAYMENT; request kedua ditolak tanpa hold. Fase A. |
| SM-18 | Reschedule dan cancel berjalan serentak pada Child Booking sama. | Concurrency guard memastikan hanya satu perubahan menang; jadwal/history/ledger konsisten. Fase B. |
| SM-19 | Dua submit bersamaan dari Customer BERBEDA untuk studio yang overlap termasuk buffer 2 jam, dengan quantity equipment global terbatas. | Tepat satu submit berhasil; yang lain ditolak **409 RESOURCE_UNAVAILABLE**; tidak ada partial hold; jaminan concurrency lintas-tabel (`resource_holds` + `child_bookings`) + buffer 2 jam dan lock equipment. Fase A. |
| SM-20 | Rangkaian test konkuren: (a) race idempotency key sama; (b) refund retry vs manual resolution; (c) cancel vs reschedule `PENDING_APPROVAL`; (d) LATE grace expiry; (e) aktivasi studio block dengan konflik belum selesai; (f) perubahan DP config saat `PENDING_PAYMENT`; (g) cancel vs webhook SUCCESS in-flight. | (a) satu efek/response, duplikat ditolak (422 body beda / 409 in-progress); (b) tidak double-refund, eskalasi manual konsisten; (c) satu perubahan menang, history/ledger konsisten; (d) tidak auto-cancel hanya karena grace lewat — status LATE + konfirmasi Staff; (e) block tidak aktif sebelum konflik selesai; (f) Order `PENDING_PAYMENT` memakai DP snapshot lama, config baru tidak mengubahnya; (g) satu transaksi menentukan hasil, tidak double-book dan tidak auto-confirm dari late success. Fase A/B per kasus. |

# 13. Open Items

| **ID** | **Masih perlu diputuskan / keputusan tercatat** | **Status** |
| --- | --- | --- |
| OI-08 | Status model final dan aggregate ownership; draft ini untuk review. | Open |
| OI-10 | Nilai Late Arrival Grace Period. | Open |
| OI-11 | Store Credit expiry notification/correction/reversal/failed payment/account closure. | Open |
| OI-12/13 | Permission matrix and Manager/Staff boundaries. | Open |
| OI-03 | Provider-specific payment/refund event state mapping. | Open |
| OI-09 | Timezone serialization and display. | Open |
| OI-33 | GROSS-TO-NET — `net_principal_amount = gross_collected_amount - gateway_fee_amount`; alokasi/Store Credit memakai net principal; `fee_share` rekonsiliasi saja, tidak dipotong dua kali (PAY-01). | **DITUTUP — Disetujui Project Owner (Ari) 4 Des 2026** |
| OI-34 | MFA coverage and phase for Super Admin/Manager and critical action step-up. Fase D ditetapkan 1.271 (Disetujui Project Owner (Ari) 4 Des 2026); detail teknis tetap open. | Open (teknis) |
| OI-35 | Assisted Customer verification/password setup token expiry. Token 24 jam ditetapkan 1.272 (Disetujui Project Owner (Ari) 4 Des 2026); detail teknis tetap open. | Open (teknis) |
| OI-36 | Operating hours no-midnight-crossing policy — 1.273 (Disetujui Project Owner (Ari) 4 Des 2026); detail teknis tetap open. | Open (teknis) |
| OI-37 | Public endpoint rate limit thresholds and response scope. | Open |
| OI-38 | Physical naming distinction between operational sessions and authentication sessions (auth_sessions proposed). | Open (keputusan teknis) |
| OI-39 | DP parsial dicatat di Order level; atribusi interim deterministik (start time Child Booking paling awal, tie-break ID stabil) memenuhi kewajiban DP satu per satu; tidak ada child CONFIRMED sebelum total DP penuh; pada deadline/grace expiry dengan DP incomplete -> Order tidak confirm, slot dilepas, refund ke tender asal dikurangi Gateway Fee non-refundable (Fase A antrean manual; Fase B otomatis per provider). | **DITUTUP — Disetujui Project Owner (Ari) 4 Des 2026** |
| PAY-06 | Store Credit FASE B ONLY; Fase A tidak memakai credit untuk DP/konfirmasi dan field `storeCreditApplied` tidak tersedia di Fase A. | **DISETUJUI — Disetujui Project Owner (Ari) 4 Des 2026** |
| PAY-07 | REKOMENDASI teknis (belum disetujui): satu tender ledger — `payment_transactions` (`transaction_type` + `tender_method` GATEWAY/CASH/QRIS/EDC); `compensation_payments` REFERENCES transaksi tersebut, bukan second money record; `QRIS_AT_RECEPTION`/`EDC_AT_RECEPTION` dicabut. | Open (teknis) |
| NEW-C-02 | `REFUND_REQUIRED` bukan status PaymentTransaction; refund case `MANUAL_ACTION_REQUIRED` dapat di-assign, diselesaikan, diaudit tanpa menulis ulang fakta pembayaran; late success → manual follow-up Fase A, auto refund/retry Fase B (1.270). | Berbasis 1.270 (Disetujui Project Owner (Ari) 4 Des 2026); ownership teknis tetap Backend/Finance/QA |
| OI-40 | Store Credit FASE B ONLY; application atomik saat submit; credit penuh → PaymentTransaction internal STORE_CREDIT SUCCESS tanpa attempt Gateway; field `storeCreditApplied` tidak tersedia di Fase A. | **DITUTUP — Disetujui Project Owner (Ari) 4 Des 2026** |
