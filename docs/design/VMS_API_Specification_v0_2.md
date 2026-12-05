> Header: VMS | API SPECIFICATION | CANDIDATE 0.2
> Footer: Dokumen desain kandidat - belum disetujui / belum menjadi baseline | 3 Desember 2026

**STUDIO VENUE<br>MANAGEMENT SYSTEM**

**API SPECIFICATION**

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
| 0.2 Candidate | 3 Desember 2026 | v0.2: two-step payment contract, assisted customer find-or-create, sessions/idempotency, phased endpoint inventory, rate limiting, token expiry, missing operational endpoints. | Candidate for Technical Review |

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

# 1. Tujuan dan status kontrak

Dokumen ini adalah kontrak API kandidat untuk sinkronisasi backend NestJS dan frontend Next.js. Endpoint dan payload bersifat usulan teknis sampai disetujui Backend, Frontend, QA, serta Product Owner untuk behavior bisnis. OI-25 pada SRS menyatakan endpoint, schema validasi, pagination, error response dan versioning masih harus difinalisasi.

| **KEPUTUSAN YANG TIDAK BOLEH BERUBAH**<br>Backend adalah sumber kebenaran untuk authentication, permission, availability, price snapshot, payment verification, resource hold, cancellation, reschedule, dan Store Credit. Redirect browser tidak membuktikan pembayaran sukses. Semua nominal uang integer rupiah. |
| --- |

# 2. Konvensi API kandidat

| **Area** | **Usulan teknis untuk review** | **Status** |
| --- | --- | --- |
| Base path | /api/v1 | Usulan; OI-25 |
| Format | JSON UTF-8; timestamps ISO 8601; timezone business Asia/Jakarta. API timestamps are ISO 8601; timezone ID Asia/Jakarta confirmed. Storage/serialization conversion remains technical review OI-09. | Sebagian keputusan; OI-09 |
| Authentication | DR-AUTH-01 **strategic DECIDED (Project Owner, 5 Des 2026):** server-side opaque session cookie; persistent session records in PostgreSQL table `auth_sessions` (canonical, OI-38); store only a hash of the session credential (never raw session ID); cookie attributes `HttpOnly`, `Secure`, and an appropriate `SameSite` policy; CSRF protection mandatory; server-side session revocation; RBAC permissions remain database-derived (session credential is not permission truth). **Technical details remain PROPOSED (Backend+Frontend+Security review):** absolute/idle TTL, session rotation, concurrent session limits, logout/global revocation semantics, SameSite value/cross-origin config, CSRF token delivery+validation mechanism, secure-cookie behavior in local dev vs prod, session invalidation after password reset/account deactivation/critical permission changes. | DECIDED (strategic) / PROPOSED (technical details) |
| Authorization | Server-side permission check pada setiap endpoint; frontend route hiding bukan security control. | Wajib |
| Validation | Request DTO/schema divalidasi server-side; error per field dapat dikembalikan. | Wajib |
| Money | Nominal dikirim sebagai integer rupiah, bukan floating point atau string desimal. | Wajib |
| Pagination | Offset pagination envelope `{data, meta:{page,pageSize,total}}` for internal list endpoints. | PROPOSED - OI-25 OPEN |
| Idempotency | Scope = (principal, HTTP method + route template, key); minimum retention 48 hours. Same key + same request body returns stored response; same key + different body returns 422 IDEMPOTENCY_KEY_REUSED; same request still running returns 409. | PROPOSED - OI-26 / API review |
| Errors | Satu error envelope konsisten dengan code, message, details, traceId; status mapping 400/401/403/404/409/422/429. | Usulan teknis - OI-25 OPEN |
| Versioning | Path versioning /api/v1; compatibility/deprecation policy remains for review. | PROPOSED - review Backend/Frontend |
| Rate limit scope | Per-IP rate limit extended beyond public catalog and availability to also cover POST /auth/login, POST /auth/register, POST /auth/password/forgot, and POST /assisted/customers (customer lookup/find-or-create). Numeric thresholds remain OI-37 (Backend + Security); availability only returns time windows, never Customer/booking records; auth/assisted responses must avoid account enumeration. | PROPOSED - OI-37 |

### Idempotency applicability matrix - PROPOSED (OI-26 / OI-25; not final)

| **Command** | **Idempotency-Key** | **Key scope** | **Retention** | **Replay behavior** | **request_hash mismatch** | **In-flight (same key)** |
| --- | --- | --- | --- | --- | --- | --- |
| POST /orders (submit, including Fase B storeCredit.apply) | Required | (principal, HTTP method + route template `/api/v1/orders`, key) | Minimum 48 hours | Return stored 201 response, but refresh time-bound fields per rule below; no second Order/hold/payment. | 422 IDEMPOTENCY_KEY_REUSED | 409 (command still running) |
| POST /orders/{id}/payments/quote | Required | (principal, POST, route template `/orders/{orderId}/payments/quote`, key) | Minimum 48 hours | Return stored quote; refresh expiry/version or require re-quote rather than replay an expired quote. | 422 IDEMPOTENCY_KEY_REUSED | 409 |
| POST /orders/{id}/payments/initiate | Required | (principal, POST, route template `/orders/{orderId}/payments/initiate`, key) | Minimum 48 hours | Return stored result; never treat replay as a new provider initiation. | 422 IDEMPOTENCY_KEY_REUSED | 409 |
| POST /orders/{id}/store-credit/applications | Required | (principal, POST, route template, key) | Minimum 48 hours | Return stored application result; no double spend, FEFO ledger lock. | 422 IDEMPOTENCY_KEY_REUSED | 409 |
| Child cancellation / reschedule / reschedule approve | Required | (principal, POST, route template, key) | Minimum 48 hours | Return stored outcome; no double release or second reschedule. | 422 IDEMPOTENCY_KEY_REUSED | 409 |
| POST /assisted/customers | Required | (principal, POST, `/assisted/customers`, key) | Minimum 48 hours | Return existing Customer (find-or-create); no duplicate account/email. | 422 IDEMPOTENCY_KEY_REUSED | 409 |
| RBAC governance mutations (Fase D: request create/approve/reject/revise/cancel, archive/restore, rollback) | Required | (principal, POST, route template, key) | Minimum 48 hours | Return stored request/transition state; no duplicate execution. | 422 IDEMPOTENCY_KEY_REUSED | 409 |
| POST /integrations/payment-gateway/webhook | Not applicable - dedupe by provider event id + payload hash instead | provider event identifier (+ payload hash) | Follow log retention (OI-21) | Dedupe repeated delivery; one state transition/allocation only. | n/a (event-id dedupe, not key reuse) | n/a |
| POST /auth/login, /auth/register, /auth/password/forgot, /auth/password/reset | Not required (rate-limited, enumeration-safe); may be re-evaluated in OI-26 | n/a | n/a | n/a | n/a | n/a |
| All GET/list endpoints | Not required | n/a | n/a | n/a | n/a | n/a |

RULE (time-bound replay): a replayed response MUST NOT carry stale `dpDeadlineAt` or stale quote expiry/version. Recompute/refresh those fields from current state, or return 409 and require a fresh submit/quote. A replay is a stored-response read, never a new state transition.

# 3. Error envelope kandidat

PROPOSED API conventions: /api/v1 path versioning; satu envelope pagination untuk list internal adalah `{data, meta:{page,pageSize,total}}` (menggantikan `{items,page,pageSize,total,hasMore}`); satu error envelope dengan code, message, details, traceId dan status mapping 400, 401, 403, 404, 409, 422, 429. Rate-limit per IP mencakup public catalog/availability, /auth/login, /auth/register, /auth/password/forgot, dan /assisted/customers; angka threshold tetap OI-37. Availability response hanya mengungkap availability time window, bukan booking atau Customer data.

DR-AUTH-01 - **strategic DECIDED (Project Owner, 5 Des 2026):** gunakan server-side sessions dengan opaque session identifier pada cookie `HttpOnly`, `Secure`, dan kebijakan `SameSite` yang sesuai; server menyimpan record di `auth_sessions` (nama kanonik OI-38) dan hanya menyimpan hash kredensial sesi (bukan raw session ID); revokasi sesi dikelola server-side; CSRF protection wajib; permission RBAC tetap berasal dari database (sesi bukan sumber kebenaran permission). **Detail teknis masih PROPOSED (review Backend+Frontend+Security):** TTL absolut/idle, session rotation, batas sesi konkuren, semantik logout/global revocation, nilai SameSite/cross-origin, mekanisme delivery+validasi CSRF, perilaku secure-cookie di dev lokal vs produksi, dan invalidasi sesi setelah reset password/deaktivasi/perubahan permission kritis. Token alternative tidak lagi dipilih sebagai strategi utama.

{<br> "error": {<br> "code": "RESOURCE_UNAVAILABLE",<br> "message": "Selected studio or equipment is unavailable.",<br> "details": [{ "field": "childBookings[0].studioId", "reason": "OVERLAP_OR_BLOCK" }],<br> "traceId": "<request-correlation-id>"<br> }<br>}

Contoh di atas adalah format usulan, bukan payload final. Jangan membocorkan stack trace, credential, raw payment payload, token, atau data pribadi yang tidak diperlukan.

# 4. Endpoint inventory

ASSISTED CUSTOMER CONTRACT - PROPOSED K9 / OI-35. Use one flow: POST /assisted/customers (find-or-create) then POST /orders with customerId. Do not send embedded customer object in POST /orders. GET /assisted/customers?email= uses customer:lookup and returns minimal data without sensitive disclosure. Existing normalized email returns existing Customer; public register remains generic to prevent account enumeration. Verification/password setup link proposed 24h, one-time, token hash (1.272, OI-35).

CUSTOMER REGISTRATION CONTRACT - B3-INC-03 (Supervisor-accepted implementation; Owner decision WF-17, 2026-12-06). `POST /auth/register` is public (rate-limited; numeric threshold OI-37 remains OPEN). Required request body fields: `fullName` (string, non-empty), `email` (string, non-empty, basic email shape), `password` (string, non-empty, max 1024 chars; no new password policy decided), `phone` (string, non-empty). Unknown properties are rejected. Contract-level invalid requests return HTTP 400 with non-enumerating validation error (`INVALID_REQUEST`); this is endpoint-specific behavior and does not settle the global OI-25 error-envelope convention.

Approved anti-enumeration response (identical for newly accepted registration and duplicate-email registration): HTTP `202 Accepted` with exact body:
```json
{
  "message": "Your request has been received. If further action is available, instructions will be sent to the provided email address."
}
```
The response MUST NOT disclose whether the email already exists, account status, user ID, registration outcome details, verification token/token hash, password/password hash, or internal database information. A generic message with different HTTP status codes is insufficient.

Implementation boundary (accepted, not new Owner policy): request delegates to `AccountService.registerCustomer()`. Email uniqueness is treated as duplicate only when Prisma P2002 metadata identifies the email constraint; other unique-constraint errors are not silently treated as duplicate email. `EMAIL_DELIVERY_FAILED` after account creation returns the same generic HTTP 202 response and emits a sanitized operational signal (no email/token/password/hash/SMTP credential/body). `TOKEN_DELIVERY_NOT_CONFIGURED` remains fail-closed before user-creation/uniqueness side effects and is not mapped to a misleading accepted 202 response. No raw token, password, hash, SMTP credential, or database error is exposed. Outstanding limitations: no public verification resend/recovery endpoint; SMTP failure after account creation can leave account `PENDING_VERIFICATION` with unused verification token; live PostgreSQL verification of actual P2002 metadata shape not completed (HTTP tests mock-based); status/body equality does not guarantee response-time equality (no timing mitigation approved).

PAYMENT SUBMIT/QUOTE/INITIATE CONTRACT - Disetujui Project Owner (Ari) 4 Des 2026 untuk PAY-01/OI-33, OI-39, dan OI-40/API-15/PAY-06; technical detail remains PROPOSED pending OI-25. POST /orders creates Order, holds, DP deadline and internal PaymentTransaction CREATED, and returns dpTotal and DP per child. Payment list and cancellation/refund responses expose the gross-to-net model: `gross_collected_amount`, `gateway_fee_amount`, and `net_principal_amount = gross_collected_amount - gateway_fee_amount`; Child Booking allocation and Store Credit use net principal, while `fee_share` is a reconciliation attribute only and must not be deducted again. `storeCreditApplied` is FASE B ONLY and is absent from the Fase A submit response; in Fase B the credit is applied atomically at submit before computing the Gateway remainder. Full credit creates an internal `STORE_CREDIT` transaction `SUCCESS` with no Gateway attempt; any remainder is quoted/initiated only for that remainder. POST /orders/{id}/payments/quote accepts selected method and returns gatewayFee/total due. POST /orders/{id}/payments/initiate accepts selected method and acceptedFee; if current fee differs, return 409 and require a new quote. Only Gateway acceptance with provider reference sets status PENDING and provider_initiated_at. OI-40 / API-15 / PAY-06 Store Credit FASE B ONLY dan PAY-01 / OI-33 gross-to-net Disetujui Project Owner (Ari) 4 Des 2026.

| **Domain** | **Method** | **Path (candidate)** | **Access** | **Trace** | **Purpose / critical behavior** | Fase |
| --- | --- | --- | --- | --- | --- | --- |
| Public catalog | GET | /public/studios | Publik | FR-PUB-01 | Daftar studio aktif dan informasi aman dipublikasikan. Filter/pagination TBD. | A |
| Public catalog | GET | /public/studios/{studioId} | Publik | FR-PUB-01 | Detail studio, facilities, rate display, operating hours. | A |
| Availability | GET | /public/studios/{studioId}/availability | Publik terbatas | FR-BKG-02/03/04 | Tanggal/duration query; expose only safe availability result, not private booking/customer details. | A |
| Authentication | POST | /auth/register | Publik | FR-AUTH-01; WF-17 (Owner decision 2026-12-06) | Customer self-registration (public). Required fields: `fullName`, `email`, `password`, `phone`. Returns HTTP 202 with generic anti-enumeration response for both newly accepted registration and duplicate-email request (identical status/body; no account-existence disclosure). Invalid/missing/unknown-field requests are rejected (400, contract-level validation). Rate-limited (numeric threshold OI-37 OPEN). Delivery/config failures handled per accepted boundary (see contract note). | A |
| Authentication | POST | /auth/verify-email | Token one-time | FR-AUTH-02 | Consume valid/unexpired/single-use verification token atomically; on success set `emailVerifiedAt` and transition Customer `accountStatus` `PENDING_VERIFICATION` -> `ACTIVE` (existing value). Invalid/expired/consumed token does not activate. Verification must not reactivate a deactivated account. Assisted accounts may have booking before verification but login remains blocked until eligible. | A |
| Authentication | POST | /auth/login | Publik | FR-AUTH-02/03 | Customer login eligible only when `accountStatus = ACTIVE`, `emailVerifiedAt` is not null, and password has been successfully established. Reject non-eligible accounts (including PENDING_VERIFICATION). Credentials/session strategy TBD. | A |
| Authentication | POST | /auth/logout | Authenticated | Auth lifecycle | Invalidate current session/token per selected auth strategy. | A |
| Authentication | POST | /auth/password/forgot | Publik | FR-AUTH-03 | Send reset link/OTP to registered email; avoid account enumeration. | A |
| Authentication | POST | /auth/password/reset | Token one-time | FR-AUTH-03 | Set new password after valid reset proof. | A |
| Accounts | POST | /internal/invitations | Permission based | FR-AUTH-04/05 | Create internal account invitation; Super Admin creates Manager, Manager creates Staff subject to permission. | A |
| Accounts | POST | /internal/invitations/{id}/resend | Permission based | FR-AUTH-06 | Resend rotates old token; 5-minute validity. | A |
| Accounts | POST | /assisted/customers | Permission based | 1.254; FR-BKG-01a | Find-or-create Customer by normalized email with safe response; if existing, return existing Customer without creating duplicate account. Create new Customer PENDING_VERIFICATION and send one-time verification/password setup link (proposed 24h). | A |
| Accounts | POST | /accounts/{userId}/deactivation | Permission based | FR-AUTH-07/08 | Deactivate; preserve history; booking is not silently cancelled. | A |
| Accounts | POST | /accounts/{userId}/reactivation | Permission based/self flow | FR-AUTH-10 | Reactivation authority depends on deactivation initiator. | A |
| RBAC | GET | /rbac/roles | Permission based | FR-RBAC-01 | List built-in/custom roles and archive status. | A |
| RBAC | POST | /rbac/roles | Permission based | FR-RBAC-01 | Create Custom Role. | A |
| RBAC | GET | /rbac/permissions | Permission based | FR-RBAC-01/03 | Permission catalogue; exact catalogue OI-12. | A |
| RBAC | PUT | /rbac/roles/{roleId}/permissions | Permission based | FR-RBAC-03/05/07 | Replace/update role permissions; enforce delegation, last admin, critical rule. Early Fase A-C critical changes only direct Super Admin + Audit Log, no approval. | A |
| RBAC | POST | /rbac/users/{userId}/roles | Permission based | FR-RBAC-02/04 | Assign roles; restricted delegation; effective permissions additive. | A |
| RBAC | GET | /rbac/users/{userId}/effective-permissions | Permission based | FR-RBAC-02/05 | View effective permission explanation, not grant direct permissions. | A |
| Studio | POST | /studios | Permission based | FR-STU-01 | Create studio/profile/rate. | A |
| Studio | PATCH | /studios/{studioId} | Permission based | FR-STU-01/02 | Update allowed studio fields, start granularity and hours. | A |
| Studio | PUT | /studios/{studioId}/operating-hours | Permission based | FR-STU-02 | Set day/open-close schedules. | A |
| Studio | POST | /studios/{studioId}/blocks | Permission based | FR-STU-03 | Create full-day/partial block; reject activation until existing confirmed conflicts resolved. | A |
| Studio | PUT | /studios/{studioId}/facilities | Permission based | FR-STU-04 | Manage built-in facilities. | A |
| Equipment | GET | /equipment | Public or permission scoped | FR-EQP-01 | Public-safe catalog or internal stock view depending endpoint access. | A |
| Equipment | POST | /equipment | Permission based | FR-EQP-01/03 | Create global equipment catalog. | A |
| Equipment | PATCH | /equipment/{equipmentId} | Permission based | FR-EQP-01/03 | Update quantity, price method HOURLY/PER_BOOKING, rates. | A |
| Equipment | POST | /equipment/{equipmentId}/blocks | Permission based | FR-EQP-04 | Block global equipment; require conflict resolution first. | A |
| Availability | POST | /availability/check | Public/auth scoped | FR-BKG-04 | Check multiple Child Booking studio and global equipment requirements. | A |
| Orders | POST | /orders | Customer or permission-based Staff/Manager | FR-BKG-01; FR-ORD-01; FR-PAY-02 | Create parent Order, Child Bookings, Price Snapshots, all resource holds, 30m timer and internal PaymentTransaction status CREATED atomically. Response includes dpTotal, DP per child, and the gross-to-net breakdown (`gross_collected_amount`, `gateway_fee_amount`, `net_principal_amount`); `storeCreditApplied` is FASE B ONLY and absent from the Fase A submit response. Request carries customerId for assisted channel; no inline customer object. No partial confirmation; all DP must be satisfied. **OI-39 Disetujui Project Owner (Ari) 4 Des 2026** (deterministic interim DP attribution: earliest Child Booking start time, then stable ID as tie-breaker; fill each child DP obligation one by one; no child CONFIRMED before total Order DP is satisfied; at deadline/grace with incomplete DP → cancel, release, refund principal to the original tender minus the non-refundable fee, with `fee_share` reconciliation-only and never deducted twice; Fase A manual queue, Fase B automation). | A (Store Credit application Fase B) |
| Orders | GET | /orders | Customer own / permission based | FR-ORD-02 | List Order records for the authenticated Customer or permitted internal actor; apply owner/data-scope checks and pagination. Do not create holds or payment transactions. | A (Store Credit application Fase B) |
| Orders | GET | /orders/{orderId} | Owner/permission based | FR-ORD-02 | View Order and Child Booking details, pricing/payment status. | A |
| Payments | GET | /orders/{orderId}/payments | Owner/permission based | FR-PAY-01/02 | List Order payment transactions and tender records, including transaction type, `tender_method` (GATEWAY/CASH/QRIS/EDC), status, `gross_collected_amount`, `gateway_fee_amount`, `net_principal_amount`, and relevant Child Booking allocations. `net_principal_amount` is the net principal used for allocation and Store Credit; `fee_share` is a reconciliation attribute per Child Booking and must not be deducted again. Apply owner and permission checks. | A |
| Payments | POST | /orders/{orderId}/payments | Owner/permission based | FR-PAY-07/08 | SUPERSEDED - do not implement. The canonical Fase A flow is POST /orders/{id}/payments/quote followed by POST /orders/{id}/payments/initiate. Keep this row only as trace history; remove from active API baseline. | Superseded / no implementation |
| Payment Gateway | POST | /integrations/payment-gateway/webhook | Provider signed request | FR-PAY-01/03-06 | Verify signature/provider identity, persist event, dedupe and reconcile; no browser redirect callback treated as proof. | A |
| Payment Gateway | POST | /integrations/payment-gateway/reconcile | Service/internal permission | FR-PAY-04/05/06 | Provider status inquiry and reconciliation; service-only or permission protected. | A |
| Cancellation | POST | /orders/{orderId}/children/{childId}/cancellation | Owner/permission based | FR-CAN-01/02/03 | Evaluate policy on latest confirmed schedule; idempotent; release selected child resources. | B |
| Reschedule | POST | /orders/{orderId}/children/{childId}/reschedule | Owner/permission based | FR-RSCH-01-04 | Max once/child; >=24h self-service, <24h Manager approval; do not reset original DP timer. | B |
| Store Credit | GET | /customers/{customerId}/store-credit | Owner/permission based | FR-CRED-01/02 | List grants/ledger and valid balances. | B |
| Store Credit | POST | /orders/{orderId}/store-credit/applications | Owner/permission based | FR-CRED-02; BR-CRED-04; OI-40; PAY-06 | FASE B ONLY. The canonical Fase B sequence applies credit atomically at submit before computing the Gateway remainder; full credit creates an internal `STORE_CREDIT` transaction `SUCCESS` with no Gateway attempt, and any remainder is quoted/initiated only for that remainder. `storeCreditApplied` appears only in Fase B submit/quote responses, never in Fase A. This separate post-submit application endpoint stays in inventory as documented technical work (Backend owner); OI-40 / API-15 / PAY-06 Store Credit FASE B ONLY Disetujui Project Owner (Ari) 4 Des 2026. | B |
| Operations | POST | /children/{childId}/check-in-requests | Customer/auth | FR-OPS-01/02 | Create QR check-in request; actual access remains Staff validated. | C |
| Operations | POST | /check-in-requests/{requestId}/validate | Staff/permission | FR-OPS-02 | Validate QR, identity, booking and payment; grant access only after success. | C |
| Operations | POST | /children/{childId}/overtime-requests | Customer/auth | FR-OPS-04 | Request overtime/additional equipment; not effective until Staff approves. | C |
| Operations | POST | /children/{childId}/equipment-handover | Staff/permission | FR-OPS-05 | Record issue quantity/condition/time. | C |
| Operations | POST | /children/{childId}/equipment-return | Staff/permission | FR-OPS-05/06 | Record return quantity/condition/discrepancies. | C |
| Operations | POST | /children/{childId}/damage-cases | Customer/Staff auth | FR-OPS-06/07 | Submit report/evidence; no automatic final settlement. | C |
| Operations | POST | /damage-cases/{caseId}/decision | Manager/permission | FR-OPS-07/08 | Decision/compensation according to permission and evidence. | C |
| Operations | POST | /children/{childId}/checkout | Customer/Staff as authorized | FR-OPS-08/10 | Must enforce inspection and strict settlement; no completed checkout with unpaid confirmed compensation. | C |
| Notifications | GET | /notifications | Authenticated | FR-NOT-07 | Persistent in-app notification center. | D |
| Notifications | PATCH | /notifications/{notificationId} | Owner | FR-NOT-07/09 | Read/archive state. | D |
| Reports | GET | /reports/{reportCode} | Permission based | FR-RPT-01-08 | Role-filtered report, KPI formulas TBD OI-16. | D |
| Audit | GET | /audit-log | Audit permission | FR-AUD-04/06 | Search/export with access itself audited; Phase A-C basic technical/business logging only as scoped by Fase mapping. | D |
| Accounts | GET | /assisted/customers?email={email} | customer:lookup | FR-BKG-01a; OI-12 | Find existing Customer for assisted booking; return only minimum needed fields and never disclose sensitive account data. | A |
| Payments | POST | /orders/{orderId}/payments/quote | Owner/permission based | FR-FEE-01; FR-PAY-02 | Quote fee for selected method and principal amount; response includes fee/amount breakdown and quote expiry/version. | A |
| Payments | POST | /orders/{orderId}/payments/initiate | Owner/permission based | FR-PAY-03; 1.269 | Initiate selected payment method with acceptedFee; call Gateway; only provider acceptance + provider reference sets PENDING/provider_initiated_at. If accepted fee changed, return 409. | A |
| Store Credit | Submit field | POST /orders (storeCredit.apply) | Customer/permission based | BR-CRED-04; OI-40; PAY-06 | FASE B ONLY: Store Credit is selected and applied atomically at submit, before computing the Gateway remainder. Full DP coverage creates an internal `STORE_CREDIT` transaction `SUCCESS` with no Gateway attempt; otherwise quote/initiate only the remaining Gateway amount. `storeCreditApplied` appears only in Fase B submit/quote responses and is absent from Fase A. OI-40 / API-15 / PAY-06 Store Credit FASE B ONLY Disetujui Project Owner (Ari) 4 Des 2026; canonical sequence is atomic apply at submit (no silent path selection). | B |
| Orders | POST | /orders/{orderId}/cancellation | Owner/permission based | FR-CAN-01/03 | Cancel whole Order; process child items according to latest confirmed schedule and each child allocation/fee_share. | B |
| Reschedule | POST | /orders/{orderId}/children/{childId}/reschedule/approve | Manager/permission | BR-RSCH-02 | Approve/reject pending under-24h reschedule; revalidate new availability atomically. | B |
| Studio config | GET | /studios/{studioId}/dp-configuration | Permission based | BR-PAY-02 | Read effective DP configuration for studio/global configuration scope. | A |
| Studio config | PUT | /studios/{studioId}/dp-configuration | payment:dp-config:manage | FR-PAY-02 | Update fixed/percentage DP settings; validation boundaries remain OI-01. | A |
| Refund | POST | /refunds/{refundId}/manual-resolution | Permission based | FR-PAY-05/06 | Record authorized manual handling for Fase A refund cases with status `MANUAL_ACTION_REQUIRED`; the PaymentTransaction remains `SUCCESS` when the provider succeeded. Automated provider refund/retry stays Fase B. | A (manual refund-case follow-up; automated refund/retry remains Fase B) |
| Operations | POST | /children/{childId}/late | operations:noshow:mark | FR-OPS-03 | Mark Child Booking LATE according to operational grace; record actor/time. | C |
| Operations | POST | /children/{childId}/no-show | operations:noshow:mark | FR-OPS-03 | Staff confirms NO_SHOW and release/cancellation according to policy. | C |
| Operations | POST | /damage-cases/{caseId}/dispute | Customer owner | FR-OPS-07 | Customer submits dispute with reason/evidence. | C |
| Operations | POST | /compensations/{compensationId}/payments | Staff/permission | FR-OPS-09; PAY-07 | Record a compensation payment against the Order by referencing the single `payment_transactions` row (which carries `tender_method` = GATEWAY/CASH/QRIS/EDC); do not create a second money record. Alternative untuk FR-PAY-07 (didokumentasikan, PROPOSED - OI-25): tambah discriminator `paymentPurpose` = COMPENSATION (default) atau FULL_BALANCE pada endpoint ini; jalur kanonik saat ini adalah dedicated POST /orders/{orderId}/payments/full-balance. | C |
| Operations | POST | /overtime-requests/{requestId}/decision | operations:overtime:decide | FR-OPS-04 | Staff/authorized actor approves/rejects overtime or extra equipment. | C |
| Studio blocks | GET | /studios/{studioId}/blocks/conflicts | Permission based | FR-STU-03 | List confirmed booking/resource conflicts affected by proposed block; no block activation until resolved. | A |
| Accounts | GET | /internal/accounts | Permission based | FR-AUTH-04/07 | List internal accounts according to permission and data scope. | A |
| Refund follow-up | GET | /refund-cases?status=MANUAL_ACTION_REQUIRED | Permission based | FR-PAY-05; 1.270 | List late-success refund cases with status `MANUAL_ACTION_REQUIRED` for authorized manual follow-up; the PaymentTransaction stays `SUCCESS` on provider success, with no auto-confirm and no automatic refund in Fase A. 1.270 Disetujui Project Owner (Ari) 4 Des 2026. | A |
| Operations (scoped list) | GET | /reschedule-approvals?status=PENDING | Manager/permission | FR-RSCH-02 | Scoped list of pending under-24h reschedule approvals; server filters by data scope; approval revalidates availability atomically. | C |
| Operations (scoped list) | GET | /check-in-requests?status=PENDING | Staff/permission | FR-OPS-01/02 | Scoped queue of pending QR check-in requests; no access granted by listing alone. | C |
| Operations (scoped list) | GET | /overtime-requests?status=PENDING | Staff/permission | FR-OPS-04 | Scoped queue of pending overtime/extra-equipment requests awaiting decision. | C |
| Operations (scoped list) | GET | /disputes?status=OPEN | Manager/permission | FR-OPS-07 | Scoped queue of open damage disputes; final decision remains permission gated. | C |
| Payments (reception) | POST | /orders/{orderId}/payments/full-balance | Staff/permission (reception) | FR-PAY-07; PAY-07 | Dedicated reception full-balance collection before access: QRIS/EDC/Cash recorded through `tender_method` on the single `payment_transactions` row, verified by Staff, strict settlement; any compensation/full-balance record references that transaction and creates no second money record. Refusal cancels Order with DP forfeited. PROPOSED alternative: paymentPurpose discriminator on /compensations/{compensationId}/payments (FULL_BALANCE vs COMPENSATION) - documented, not selected (OI-25). | C |
| RBAC governance | POST | /rbac/role-requests | Requester/permission | FR-RBAC-08/10/15; SM §11 PENDING | Create critical permission/role change request with mandatory justification and Full Impact Preview; requester cannot approve own request; 24h expiry (Fase D). | D |
| RBAC governance | GET | /rbac/role-requests?status={PENDING,REVISION,APPROVED,REJECTED,CANCELLED,EXPIRED,RETRY_EXHAUSTED} | Requester/approver/permission | FR-RBAC-08..16; SM §11 | Scoped list of role change requests by SM §11 state; PROPOSED pending OI-25. | D |
| RBAC governance | GET | /rbac/role-requests/{requestId}/impact-preview | Requester/approver/permission | FR-RBAC-15/24 | Role, permission before/after, additions/removals, affected users and reason; revalidated before execution. | D |
| RBAC governance | POST | /rbac/role-requests/{requestId}/approve | Eligible approver role | FR-RBAC-08/13/15; SM §11 PENDING→APPROVED | Revalidate approver current authorization per decision; on complete approval, apply atomically and invalidate cache. | D |
| RBAC governance | POST | /rbac/role-requests/{requestId}/reject | Eligible approver role | FR-RBAC-10; SM §11 PENDING→REJECTED | One authorized rejection rejects request; reason mandatory; no configuration change. | D |
| RBAC governance | POST | /rbac/role-requests/{requestId}/revise | Eligible approver role | FR-RBAC-11; SM §11 PENDING→REVISION | Request revision; requester edits and resubmits, approval restarts, revision history retained; not editable after APPROVED. | D |
| RBAC governance | POST | /rbac/role-requests/{requestId}/cancel | Requester | FR-RBAC-11; SM §11 PENDING/REVISION→CANCELLED | Cancel in-progress request; stop approval; no change applied, event recorded. | D |
| RBAC governance | POST | /rbac/role-requests/{requestId}/submit-again | Requester | FR-RBAC-16; SM §11 RETRY_EXHAUSTED | Retry atomic execution with unchanged content without re-approval (max 3 retries); changed content requires a new request and approval. | D |
| RBAC governance | POST | /rbac/roles/{roleId}/archive | role:manage | FR-RBAC-17/19 | Soft archive only after reassignment of affected users; archived role cannot be assigned and contributes no effective permission; history retained. | D |
| RBAC governance | POST | /rbac/roles/{roleId}/restore | role:manage | FR-RBAC-20/24 | Restore archived role with per-user selective reassignment and Full Impact Preview; archived status unchanged until restore. | D |
| RBAC governance | GET | /rbac/roles/{roleId}/versions | role:read | FR-RBAC-22 | Role version history; old versions never overwritten. | D |
| RBAC governance | POST | /rbac/roles/{roleId}/rollback | role:rollback | FR-RBAC-22/23 | Move active pointer to historical version without creating a new version; Full Impact Preview and Critical Permission approval required; allowed on archived role. | D |

Idempotency applicability for all commands above: see §2 idempotency applicability matrix (PROPOSED - OI-26 / OI-25). List endpoints use the single pagination envelope {data, meta:{page,pageSize,total}} (PROPOSED - OI-25 OPEN).

### Endpoint → permission code mapping (technical mapping; OI-12/SEC-05 dan OI-13 Disetujui Project Owner (Ari) 4 Des 2026)

Kode di bawah berasal dari RBAC Permission Matrix v0.2 §5 dan BUKAN grant final meskipun katalognya telah Disetujui Project Owner (Ari) 4 Des 2026 (OI-12/SEC-05: role:read, permission:read, payment:initiate, account:read, notification:*; OI-13: default role boundaries sebagai seed basis). Pemetaan endpoint ke permission tetap pekerjaan teknis Backend/QA, bukan menunggu persetujuan PO. Ownership/scope guard tetap wajib di sisi server meskipun role memberi izin; pengecualian public tidak membuka data Customer/booking.

| **Endpoint (method + path)** | **Permission code (approved; technical mapping - OI-12/SEC-05, OI-13 Disetujui Project Owner (Ari) 4 Des 2026)** | **Ownership / scope guard** |
| --- | --- | --- |
| GET /public/studios, GET /public/studios/{studioId} | public:studio:read (approved) | Publik; hanya field aman; rate limited. |
| GET /public/studios/{studioId}/availability, POST /availability/check | availability:check (approved) | Publik terbatas; time-window only; rate limited; bukan data booking/Customer. |
| POST /auth/login, /auth/register, /auth/password/forgot, /auth/password/reset | tidak ada permission code (publik, rate limited) | Enumeration-safe response; session/token one-time proof. |
| POST /assisted/customers | customer:account:create-assisted (approved) | Staff/Manager hanya bila granted; rate limited; no password creation by Staff. |
| GET /assisted/customers?email= | customer:lookup (approved) | Assisted only; normalized email; minimum fields; no sensitive account state. |
| POST /internal/invitations, /internal/invitations/{id}/resend | account:invite, account:invite:resend (approved) | Role governance scope; token rotation and short expiry. |
| POST /accounts/{userId}/deactivation, /reactivation | user:deactivate, user:reactivate (SRS canonical) | Authority depends on deactivation initiator; last-admin protection; preserve history. |
| GET /rbac/roles, GET /rbac/roles/{roleId}/versions | role:read (approved) | Business/system scope; archive status visible; no direct grant. |
| POST /rbac/roles, /roles/{roleId}/archive, /roles/{roleId}/restore | role:manage (bundle disengaja) | Restricted delegation; fine-grained codes mungkin dibutuhkan Fase D (technical detail; Backend owner). |
| GET /rbac/permissions, GET /rbac/users/{userId}/effective-permissions | permission:read (approved) | Read-only; effective permission explanation, bukan direct grant. |
| PUT /rbac/roles/{roleId}/permissions | permission:manage (SRS canonical) | Critical; Super Admin direct + fail-closed audit Fase A-C; approval workflow Fase D. |
| POST /rbac/users/{userId}/roles | user:assign-role (approved slug; canonical SRS user:assign_role) | Delegation cannot exceed actor effective permissions; additive; last-admin guard. |
| RBAC request create/approve/reject/revise/cancel/submit-again | rbac:request:* (technical slug - Fase D) | Requester cannot approve own; approver authorization revalidated; SM §11 states. |
| POST /rbac/roles/{roleId}/rollback | role:rollback (SRS canonical) | Critical; Full Impact Preview; approval for Critical Permission delta. |
| POST /studios, PATCH /studios/{studioId}, PUT /studios/{studioId}/operating-hours, PUT /facilities | studio:create, studio:update, studio:hours:manage, studio:facility:manage (approved) | Business configuration scope; no default Staff grant. |
| POST /studios/{studioId}/blocks, GET /studios/{studioId}/blocks/conflicts | studio:block:create, studio:block:resolve (approved) | Conflict resolution before activation; no cross-tenant disclosure. |
| GET /equipment | equipment:read internal scoped; public-safe subset via equipment:read-public (approved) | Internal stock/rates only with permission; public subset excludes sensitive stock/cost data. |
| POST /equipment, PATCH /equipment/{equipmentId}, POST /equipment/{equipmentId}/blocks | equipment:manage, equipment:block:manage (approved) | Business scope; conflict resolution before block. |
| POST /orders | order:create (approved) | CUSTOMER = own customerId only; Staff/Manager assisted scope; bookingChannel server-derived. |
| GET /orders, GET /orders/{orderId} | order:read-own, order:read-business (approved) | Owner scope for Customer; business scope for internal actor; role alone does not bypass ownership. |
| POST /orders/{id}/payments/quote, /payments/initiate | payment:quote, payment:initiate (approved) | Owner/permission; stale fee → 409; provider acceptance authoritative; Idempotency-Key required. |
| GET /orders/{orderId}/payments, GET /refund-cases?status=MANUAL_ACTION_REQUIRED | payment:read-own, payment:read-business, refund:read (approved) | Owner/Finance scope; no raw gateway payload; refund-case list authorized only. |
| GET/PUT /studios/{studioId}/dp-configuration | payment:dp-config:read, payment:dp-config:manage (approved) | Manager/System business scope; validation boundaries OI-01. |
| POST /orders/{id}/children/{childId}/cancellation, /orders/{id}/cancellation | booking:cancel:own, booking:cancel:manage (approved) | Owner/policy cutoff; latest confirmed schedule; idempotent release. |
| POST /orders/{id}/children/{childId}/reschedule, /reschedule/approve | booking:reschedule:own, booking:reschedule:approve (approved) | Owner one-time/cutoff; Manager approval under 24h; timer unchanged. |
| GET /customers/{customerId}/store-credit, POST /orders/{id}/store-credit/applications, POST /orders storeCredit.apply | store-credit:read-own, store-credit:apply (approved) | Owner + FEFO + idempotency + ledger lock; OI-40 / API-15 / PAY-06 Store Credit FASE B ONLY Disetujui Project Owner (Ari) 4 Des 2026. |
| POST /children/{childId}/check-in-requests, /check-in-requests/{requestId}/validate | operations:checkin:validate (approved) | Customer own submission; Staff validation grants access only after success. |
| POST /children/{childId}/overtime-requests, /overtime-requests/{requestId}/decision | operations:overtime:decide (approved) | Request not effective until authorized decision (OI-13). |
| POST /children/{childId}/equipment-handover, /equipment-return, /late, /no-show | operations:equipment-handover, operations:noshow:mark (approved) | Assigned operational scope; reason/history recorded. |
| POST /children/{childId}/damage-cases, /damage-cases/{caseId}/decision, /damage-cases/{caseId}/dispute | operations:damage:record, operations:dispute:decide (approved) | Owner evidence; Manager final decision; dispute owner only. |
| POST /orders/{orderId}/payments/full-balance, POST /compensations/{compensationId}/payments | payment:initiate (approved) + operations scope | Reception Staff validation; strict settlement before checkout (FR-PAY-07/FR-OPS-10). |
| GET /notifications, PATCH /notifications/{notificationId} | notification:read (approved) | Owner only; no cross-user notification access. |
| GET /reports/{reportCode} | reports:read:operational, reports:read:financial (approved) | Role-filtered scope; PII/financial masking; KPI formulas OI-16. |
| GET /audit-log | audit:read, audit:export (approved) | Access itself audited; separation of duties; OI-17. |

Single pagination envelope for all list endpoints (PROPOSED - OI-25 OPEN): `{ "data": [...], "meta": { "page": 1, "pageSize": 20, "total": 57 } }`. Offset pagination; no `hasMore`/`items` variant; no private fields leaked through filtering. Errors use one envelope with HTTP 400/401/403/404/409/422/429.

### Fase B response variant - full Store Credit covering DP - OI-40 / API-15 / PAY-06 Disetujui Project Owner (Ari) 4 Des 2026

Contoh varian FASE B ONLY untuk jalur storeCredit.apply pada POST /orders: credit diterapkan atomik saat submit sebelum sisa Gateway dihitung, dan `storeCreditApplied` hanya muncul pada response submit/quote Fase B (tidak ada di Fase A). Jalur alternatif (POST /orders/{orderId}/store-credit/applications setelah submit) tetap dicatat sebagai pekerjaan teknis (Backend owner); OI-40 / API-15 / PAY-06 Store Credit FASE B ONLY Disetujui Project Owner (Ari) 4 Des 2026 dengan urutan kanonik apply atomik saat submit sebelum sisa Gateway dihitung (tanpa memilih jalur secara diam-diam).

```
201 Created
{
  "orderId": "<order-id>",
  "status": "CONFIRMED",
  "submittedAt": "<timestamp>",
  "dpDeadlineAt": null,
  "resourceHold": "RELEASED_CONFIRMED",
  "dpTotal": 50000,
  "storeCreditApplied": 50000,
  "gatewayAmountDue": 0,
  "initialPayment": { "transactionId": "<id>", "transactionType": "STORE_CREDIT", "status": "SUCCESS" },
  "gatewayInitiationRequired": false,
  "childBookings": [{ "childBookingId": "<id>", "status": "CONFIRMED" }]
}
```

Nominal Rp50.000 adalah konfigurasi pengujian R-07, bukan nilai bisnis disetujui. Idempotency-Key wajib; replay tidak boleh menggandakan pemotongan Store Credit (SM-15).

# 5. Contract detail - submit Order

Contoh berikut menjelaskan intent kontrak untuk dibahas bersama. Nama field, nested structure, validation code, dan schema final harus dikunci dalam API review. Satu Child Booking mengacu ke tepat satu Studio; studio yang sama boleh berulang selama interval + buffer tidak overlap.

| **PENENTUAN CHANNEL**<br>Booking channel harus diturunkan server-side dari authenticated principal: CUSTOMER menjadi SELF_SERVICE; Staff/Manager yang memiliki permission menjadi ASSISTED. Client-supplied `bookingChannel` MUST be ignored for authorization and explicitly rejected with 422 when present; it is never proof of authorization or a way to bypass account/email policy. |
| --- |

ALLOWLIST (locked example - PROPOSED pending OI-25): request body hanya boleh berisi `customerId` dan `childBookings[]` dengan field `studioId`, `startAt`, `durationHours`, `equipment[].equipmentId`, `equipment[].quantity`. Field di luar allowlist (nested customer object, price snapshot, status, dan payment result) ditolak 422; `bookingChannel` adalah kasus khusus: upaya eskalasi channel oleh CUSTOMER menghasilkan 403 (lihat negative tests di bawah), bukan 422 generik. `customerId` wajib: untuk CUSTOMER harus sama dengan principal; untuk Staff/Manager assisted diambil dari POST /assisted/customers.

POST /api/v1/orders<br>Idempotency-Key: <client-generated-unique-key><br>{<br> "customerId": "<customer-id-dari-POST-/assisted/customers-atau-principal-own>",<br> "childBookings": [<br> {<br> "studioId": "<studio-id>",<br> "startAt": "<ISO-8601 instant>",<br> "durationHours": 2,<br> "equipment": [{ "equipmentId": "<equipment-id>", "quantity": 1 }]<br> }<br> ]<br>}

201 Created<br>{<br> "orderId": "<order-id>",<br> "status": "PENDING_PAYMENT",<br> "submittedAt": "<timestamp>",<br> "dpDeadlineAt": "<submittedAt + 30 minutes>",<br> "resourceHold": "ACTIVE",<br> "dpTotal": 50000,<br> "childBookingDp": [{ "childBookingId": "<id>", "dpRequired": 50000 }],<br> "gatewayAmountDue": 50000,<br> "initialPayment": { "transactionId": "<id>", "transactionType": "GATEWAY", "status": "CREATED" },<br> "childBookings": [{ "childBookingId": "<id>", "status": "PENDING_PAYMENT" }]<br>}<br>Gateway checkoutUrl is returned only by POST /orders/{id}/payments/initiate after provider acceptance. `storeCreditApplied` tidak dikirim pada response submit Fase A (FASE B ONLY, OI-40 / API-15 / PAY-06 Disetujui Project Owner (Ari) 4 Des 2026); payment list dan cancellation/refund response mengekspos `gross_collected_amount`, `gateway_fee_amount`, dan `net_principal_amount`, dengan `fee_share` sebagai atribut rekonsiliasi yang tidak dikurangkan lagi. Nominal Rp50.000 pada contoh adalah konfigurasi pengujian R-07, bukan nilai bisnis yang disetujui.

| **PENTING**<br>Order submit harus atomik: validasi; create Order/Child Booking/Price Snapshot; lock resource; mulai 30 menit; dan create payment transaction pertama. Jika resource tidak tersedia, konflik harus dikembalikan tanpa menyisakan partial hold/Order. Satu Customer tidak boleh memiliki dua Order PENDING_PAYMENT aktif. |
| --- |

### Negative contract tests - POST /orders (PROPOSED - OI-25)

| **Test ID** | **Given (principal)** | **When (request body)** | **Expected** |
| --- | --- | --- | --- |
| POST-NEG-01 | CUSTOMER | Submit with `bookingChannel: "ASSISTED"` | 403 - channel escalation via payload is forbidden; channel is server-derived. Authorization denial takes precedence over generic 422 allowlist rejection for this field. |
| POST-NEG-02 | CUSTOMER | Submit with `customerId` of another Customer | 403 - ownership/data-scope denial; no Order, hold, or payment transaction created. |

Catatan uji: gunakan 404 hanya bila kebijakan non-disclosure OI-25 memilih penyembunyian keberadaan resource; untuk dua kasus di atas kontrak ini menetapkan 403. Pastikan tidak ada state change pada kedua kasus.

# 6. Contract detail - assisted booking

POST /api/v1/assisted/customers<br>{<br> "fullName": "<name>",<br> "email": "<email>",<br> "phone": "<phone>"<br>}<br><br>201 Created<br>{ "customerId": "<id>", "accountStatus": "PENDING_VERIFICATION" }<br><br>Then submit the Order using POST /api/v1/orders with customerId and childBookings. Do not embed a customer object in the Order payload. The Customer receives verification/password setup email (1.272 Disetujui Project Owner (Ari) 4 Des 2026; proposed 24h expiry tetap OI-35); booking may complete while PENDING_VERIFICATION, but Customer login remains blocked until verification.

CANONICAL ORCHESTRATION (technical contract decision, not a business rule): POST /assisted/customers (find-or-create) then POST /orders with customerId. **SUPERSEDED - DO NOT IMPLEMENT:** the alternative single transactional/single-endpoint workflow that embeds a Customer object in POST /orders. It is kept only as trace history and must not appear in the active API baseline. API design must still guarantee account PENDING_VERIFICATION, verification/password setup email delivery request, booking notification to supplied email, and no Customer login until verification. Guest booking is not supported. Do not expose password creation by Staff.

# 7. Contract detail - payment webhook

- Verify provider signature/authentication before accepting event as trusted. Exact signature scheme depends on provider (OI-03).

- Persist provider event identifier and payload hash before business processing; deduplicate repeated event delivery.

- Provider status inquiry is authoritative when webhook status is ambiguous or missing.

- Payment success must be linked to payment transaction, Order and allocation records. Browser redirect is informational only.

- On-time initiation before original deadline can be timely even if final success arrives later; booking confirmation waits for verified provider status.

- If payment becomes successful only after slot release, do not auto-confirm: create/attach a refund case with status `MANUAL_ACTION_REQUIRED` for authorized manual follow-up in Fase A, while the PaymentTransaction remains `SUCCESS` on provider success; automatic refund/retry stays Fase B. Refund the net principal to the original tender and preserve the non-refundable gateway fee; `fee_share` is reconciliation-only and must not be deducted again.

# 8. Contract detail - cancellation and reschedule

| **Command** | **Validation** | **Result contract** |
| --- | --- | --- |
| Cancel Child Booking | Owner or authorized actor; status cancelable; latest confirmed schedule cutoff; policy evaluation in Asia/Jakarta. | Return cancellation outcome: tier, `gross_collected_amount`, `gateway_fee_amount`, `net_principal_amount` (net principal allocated; basis for Store Credit), per-child `fee_share` as a reconciliation attribute only (never deducted again), forfeited DP obligation, Store Credit issuance (if any), and released resources. |
| Cancel whole Order | Apply per active Child Booking independently; if all children cancelled Order becomes CANCELLED. | Return each Child Booking result; no hidden cross-child state changes. |
| Reschedule | Max one per Child Booking; >=24h self-service; <24h Manager approval; new slot availability; duration not shorter; equipment available. | Create new Price Snapshot/history; higher price requires payment; lower price Store Credit 60 days; timer unchanged. |

Semua command pada bagian ini wajib Idempotency-Key (lihat matriks §2) agar retry tidak menggandakan pelepasan resource, Store Credit, atau reschedule. Response list/query terkait (mis. GET /reschedule-approvals) memakai envelope pagination `{data, meta:{page,pageSize,total}}` - PROPOSED, OI-25 OPEN.

# 9. Security, permission, and response rules

- All sensitive endpoints require backend RBAC checks. Exact permission slug and role mapping are in RBAC Permission Matrix v0.2 Candidate; the §4 mapping table uses those codes (role:read, permission:read, payment:initiate, account:read, notification:* Disetujui Project Owner (Ari) 4 Des 2026, OI-12/SEC-05). Endpoint-to-permission mapping remains technical work with Backend/QA owners (OI-13 approved as default role seed basis), not pending PO approval.

- Customer data endpoints must enforce own-resource scope; role membership alone does not bypass ownership or permission checks. Ownership denial returns 403 for an authenticated principal addressing another principal's resource; use 404 only under an approved non-disclosure policy (OI-25) to avoid existence leakage.

- Critical permission changes in Fase A-C: direct Super Admin action, Audit Log required, no approval workflow until FR-RBAC-08 through 16 are implemented.

- Fase A-C fail-closed audit rule — DECIDED (authoritative source: `docs/decisions/VMS_Stage2_Clarification_Register_v0_1.md:65`, SEC-07, Disetujui 4 Des 2026; status wording disinkronkan 5 Des 2026): every critical permission mutation and its Audit Log append MUST be committed in one durable transaction. If the audit append fails, the permission mutation MUST be rolled back and the request denied; no mutation without audit and no best-effort/asynchronous logging. This applies to Super Admin direct changes under FR-RBAC-07 / 1.263 and to atomic execution in FR-RBAC-16; permission cache is invalidated only after both commits succeed. R-05/R-06 approval status is unchanged.

- Do not return raw credential hash, verification/reset/invitation token, secret, complete webhook secrets, internal Audit Log chain keys, or unrestricted technical logs.

- List responses use the single pagination envelope `{data, meta:{page,pageSize,total}}` (PROPOSED - OI-25 OPEN). Time-bound fields in replayed idempotency responses must be refreshed per the §2 rule.

### Code → HTTP status mapping (PROPOSED - menunggu OI-25)

| **Error code (kandidat)** | **HTTP** | **Catatan** |
| --- | --- | --- |
| VALIDATION_ERROR / INVALID_FIELD | 400 | Field di luar allowlist, format salah, nominal bukan integer rupiah. |
| UNAUTHENTICATED | 401 | Session/token tidak valid atau expired. |
| PERMISSION_DENIED / BOOKING_CHANNEL_FORGED | 403 | Tanpa permission, eskalasi `bookingChannel`, atau aksi lintas principal. |
| OWNERSHIP_DENIED | 403 | Default untuk akses resource milik principal lain; 404 dipakai hanya bila OI-25 menyetujui non-disclosure. |
| RESOURCE_NOT_FOUND | 404 | Resource tidak ada; hindari membocorkan keberadaan resource milik orang lain. |
| RESOURCE_UNAVAILABLE / OVERLAP_OR_BLOCK | 409 | Konflik jadwal, block, atau resource hold. |
| DUPLICATE_PENDING_ORDER | 409 | Satu Customer sudah punya Order PENDING_PAYMENT aktif (SM-01/SM-17). |
| STALE_FEE / QUOTE_EXPIRED | 409 | `acceptedFee` berbeda dari quote saat ini; wajib quote ulang (POST /orders/{id}/payments/quote). |
| STALE_STATE / CONCURRENCY_CONFLICT | 409 | Status berubah saat transaksi, reschedule vs cancel race (SM-18). |
| IDEMPOTENCY_KEY_REUSED | 422 | Key sama dengan `request_hash` berbeda; scope lihat §2. |
| IN_FLIGHT (same key masih diproses) | 409 | Idempotency-Key sama masih berjalan. |
| RATE_LIMITED | 429 | Melewati threshold OI-37 pada catalog/availability/login/register/password-forgot/assisted lookup. |
| INTERNAL_ERROR | 500 | Generic; traceId saja, tanpa stack trace/data sensitif. |

Final code mapping, pagination, dan versioning tetap menjadi keputusan OI-25; tabel ini bukan baseline.

# 10. Open items API

| **ID** | **Dampak API** | **Tindak lanjut** |
| --- | --- | --- |
| OI-03 | Gateway methods, webhook contract, refund/inquiry, payment methods. | OPEN - Provider capability review with Backend + Finance. |
| OI-12/13 | Permission catalogue and Staff/Manager boundary. | Disetujui Project Owner (Ari) 4 Des 2026 (OI-12/SEC-05 atomic codes; OI-13 default role boundaries as seed basis); endpoint-to-permission mapping is technical work with Backend/QA owners, no longer pending PO approval. |
| OI-14/15 | Invitation/email/WhatsApp delivery and retry. | Select provider and event/expiry behavior. |
| OI-16 | Report catalogue, KPI formulas and scheduling. | Define report contract when Fase D planned. |
| OI-25 | API paths/payloads/versioning, satu pagination envelope `{data, meta:{page,pageSize,total}}`, satu error envelope dengan HTTP 400/401/403/404/409/422/429 (termasuk IDEMPOTENCY_KEY_REUSED 422, stale fee 409, rate limit 429, ownership denial 403/404), negative contract tests, Fase C reception `tender_method` (PAY-07), dan terminologi refund-case `MANUAL_ACTION_REQUIRED` (NEW-C-02). | OPEN - Backend + Frontend + QA contract review. |
| OI-26 | Idempotency key scope, DB transaction/locking, applicability matrix (required commands, key scope, 48h retention, request_hash mismatch 422, in-flight 409, no stale dpDeadlineAt/quote expiry on replay). | Align API key scope and command semantics with DDD; Backend + QA review. |
| OI-33 / PAY-01 | Gross-to-net model: expose `gross_collected_amount`, `gateway_fee_amount`, and `net_principal_amount` on the payment list and cancellation/refund responses; allocation and Store Credit use net principal; `fee_share` is a reconciliation attribute per Child Booking and must not be deducted again. | Disetujui Project Owner (Ari) 4 Des 2026 (gross-to-net canonical); implementation aligns with BR-CAN-02, DDD, and State Model. |
| OI-34 | MFA coverage for SUPER_ADMIN/MANAGER and step-up for critical permission changes. | Disetujui Project Owner (Ari) 4 Des 2026 (1.271): MFA and step-up for critical permission changes placed in Fase D via NFR-SEC-01a; Fase A-C uses password policy, brute-force protection, and Audit Log. |
| OI-35 | Assisted Customer verification/password setup token expiry, one-time use, and hash storage. | Confirm proposed 24-hour expiry and Security/Backend token policy before endpoint baseline. |
| OI-36 | Studio operating hours must not cross midnight in v1. | Disetujui Project Owner (Ari) 4 Des 2026 (1.273/OI-36): v1 uses same-day operating hours; no crossing midnight. |
| OI-37 | Per-IP rate limit thresholds for public catalog, availability, /auth/login, /auth/register, /auth/password/forgot, and /assisted/customers. | Backend + Security set numeric thresholds before public exposure; availability response remains time-window-only; auth/assisted responses avoid account enumeration. |
| OI-38 | Distinct physical table names for operational sessions vs authentication sessions. | Align API session lifecycle with DDD auth_sessions naming; Backend review. |
| OI-39 | Deterministic interim DP attribution before total DP is satisfied: earliest Child Booking start time, then stable ID tie-breaker; fill each child DP obligation one by one; no child CONFIRMED before total DP; at deadline/grace with incomplete DP → cancel, release, refund principal minus non-refundable fee; Fase A manual queue, Fase B automation. | Disetujui Project Owner (Ari) 4 Des 2026; technical specification of order-level accounting, child attribution, and timeout outcome remains with Backend/Finance owners. |
| OI-40 / API-15 / PAY-06 | Disetujui Project Owner (Ari) 4 Des 2026 - Store Credit is FASE B ONLY: applied atomically at submit before computing the Gateway remainder; full credit → internal `STORE_CREDIT` `SUCCESS` with no Gateway attempt; remainder → quote/initiate only for the remainder. `storeCreditApplied` appears only in Fase B submit/quote responses, never in Fase A. The post-submit application endpoint remains in inventory as documented technical work (Backend owner). | Approved canonical sequence: atomic apply at submit before Gateway remainder; no silent path selection. 1.267-1.274 Disetujui Project Owner (Ari) 4 Des 2026. |

| **API CONTRACT GATE**<br>Backend and Frontend should not implement against ad-hoc assumed payloads. Coding for a feature may start only after its endpoint, schema, auth, permission, errors, state effects, and test examples are accepted by both owners. |
| --- |
