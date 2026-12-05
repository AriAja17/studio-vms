# VMS R-05 / R-06 Team Contract Review Pack v0.1

**Status:** APPROVED — R-05 and R-06 team review complete, 4 Desember 2026.
**Revisi:** v0.1.1 — 4 Desember 2026 — approval record ditambahkan; konten teknis tidak diubah.
**Branch:** `review/r05-r06-team-contracts` saat penyusunan; amandemen approval dicatat di branch kerja saat ini tanpa branch baru.
**Scope:** documentation and technical coordination only. No production implementation. No coding gate opening.
**Business baseline:** Project Owner approvals of 4 December 2026 remain unchanged.

> Ini adalah catatan hasil review tim, bukan persetujuan coding. Isi teknis (endpoint, permission, business rules, technical defaults, dan Open Items) tidak diubah oleh amandemen approval 4 Desember 2026. Formulir/tanda tangan formal tidak diperlukan.

---

## 1. Executive summary

This pack consolidates the Phase A API contract (R-05) and Phase A RBAC permission mapping (R-06) for review by Backend Developer, Frontend Developer and QA/Test Lead. Team agreement was confirmed to the Project Owner on **2026-12-04**, so R-05 and R-06 are now **PASS / APPROVED — Team Review Complete** (§9); formal signatures were not required. This approval covers the review pack only: it does not approve an endpoint, permission grant, business rule, proposed technical default or production implementation, and it does not close any unresolved Open Item in §8. The coding gate remains CLOSED (`docs/design/VMS_Technical_Implementation_Plan_v0_2.md:190-191`; `docs/decisions/VMS_Stage2_PostRevision_Technical_Review_v0_2.md:418-419`).

Key results:

- **45 active Fase A endpoints** were extracted from API Specification v0.2 §4. Superseded `POST /orders/{orderId}/payments` and the embedded-Customer submit variant are excluded (`docs/design/VMS_API_Specification_v0_2.md:145`, `:296`).
- **63 permission codes** in RBAC Matrix v0.2 §5 are approved 4 December 2026 as OI-12/SEC-05 + OI-13 seed basis, but are not final grants (`docs/design/VMS_RBAC_Permission_Matrix_v0_2.md:102-172`).
- The six canonical FR-RBAC-07 critical names are preserved exactly; the only slug difference is `user:assign-role` implementation vs canonical `user:assign_role` (`docs/core/VMS_SRS_Stage1_Candidate_v1_4.md:359`; `docs/design/VMS_RBAC_Permission_Matrix_v0_2.md:174`).
- 40 of 45 endpoints have an explicit permission/public rule; five are marked REVIEW ITEM rather than silently granted.
- Approved business decisions are preserved: server-derived booking channel, assisted Customer sequence, two-step payment, provider acceptance authoritative, no `storeCreditApplied` in Fase A, gross-to-net accounting, OI-39 partial DP attribution and Store Credit Fase B only.
- Unresolved technical proposals are marked PROPOSED/REVIEW ITEM, including DR-AUTH-01, pagination/error envelope, idempotency, numeric rate limits, timestamp storage conversion and the fail-closed audit conflict.

**Source documents reviewed (exact paths):**

1. `docs/core/VMS_SRS_Stage1_Candidate_v1_4.md`
2. `docs/core/VMS_Project_Overview_v1_5.md`
3. `docs/core/README_VMS_Stage2_v0_2.md`
4. `docs/design/VMS_API_Specification_v0_2.md`
5. `docs/design/VMS_RBAC_Permission_Matrix_v0_2.md`
6. `docs/design/VMS_System_Architecture_Document_v0_2.md`
7. `docs/design/VMS_Business_Process_State_Model_v0_2.md`
8. `docs/design/VMS_Technical_Implementation_Plan_v0_2.md`
9. `docs/design/VMS_Stage2_Technical_Document_Register_v0_2.md`
10. Decision records: `docs/decisions/VMS_Stage2_Clarification_Register_v0_1.md`, `docs/decisions/VMS_Stage2_Recommendation_Register_v0_1.md`, `docs/decisions/VMS_Stage2_PostRevision_Technical_Review_v0_2.md`.

Supporting cross-checks: `docs/design/VMS_Database_Design_Document_v0_2.md`, `docs/design/VMS_Integration_Deployment_Design_v0_2.md`, `AGENTS.md`, `docs/AGENTS.md`. Stage 2 remains Candidate / not baselined (`docs/core/README_VMS_Stage2_v0_2.md:5`, `:12`).

## 2. R-05 API conventions and endpoint contract

Source for this section: `docs/design/VMS_API_Specification_v0_2.md` (hereafter `API:`), cross-checked against RBAC Matrix and decision records. The API Specification itself is `CANDIDATE FOR TECHNICAL REVIEW - BELUM DISETUJUI / BELUM BASELINED` (`API:12-14`).

### 2.1 Approved business rules versus proposed technical conventions

| Classification | Item | Source / status |
|---|---|---|
| Approved business decision | Booking channel derived server-side from authenticated principal; client `bookingChannel` cannot grant authorization | `API:271`, `API:287`; 1.254 / OI-13 lineage |
| Approved business decision | Canonical assisted flow = `POST /assisted/customers` then `POST /orders` with returned `customerId`; embedded-Customer workflow is SUPERSEDED | `API:105`, `API:122`, `API:294`, `API:296` |
| Approved business decision | No `storeCreditApplied` in Fase A; Store Credit is Fase B only | `API:141`, `API:244-265`, `API:373`; OI-40/API-15/PAY-06 |
| Approved business decision | Two-step payment: quote then initiate; provider acceptance + provider reference is authoritative; browser redirect is not proof | `API:146`, `API:165-166`, `API:278`, `API:306` |
| Approved business decision | Order submit atomically creates Order, Child Bookings, Price Snapshots, all holds, 30-minute DP timer and initial `CREATED` PaymentTransaction | `API:141`, `API:280`; SM §3 |
| Approved business decision | One active `PENDING_PAYMENT` Order per Customer; no partial Child Booking confirmation; OI-39 deterministic interim DP attribution | `API:141`, `API:372`, `API:280` |
| Approved business decision | Integer rupiah money; Asia/Jakarta business timezone; 15-minute granularity; 2-hour studio buffer | `API:69`, `API:65`; SRS/OI-09/OI-36 lineage |
| Mandatory technical convention in Candidate API spec | Server-side permission check on every endpoint; client route hiding is not a security control | `API:67`, `API:324` |
| Mandatory technical convention in Candidate API spec | Server-side DTO/schema validation with per-field errors | `API:68` |
| PROPOSED — needs Backend/Frontend/QA agreement | Base path `/api/v1`, path versioning, compatibility/deprecation policy | `API:64`, `API:73`, `API:95` |
| PROPOSED — needs Backend/Frontend/Security agreement | DR-AUTH-01 session cookie (opaque, `httpOnly`, `Secure`, `SameSite=Lax`, sessions table, immediate revocation, CSRF) vs token alternative | `API:66`, `API:97` |
| PROPOSED — needs Backend/Frontend/QA agreement | Pagination envelope `{data, meta:{page,pageSize,total}}`; no `items`/`hasMore` variant | `API:70`, `API:95`, `API:242`, `API:364` |
| PROPOSED — needs Backend/Frontend/QA agreement | Error envelope `{error:{code,message,details,traceId}}` and code→HTTP map | `API:72`, `API:93-101`, `API:336-354` |
| PROPOSED — needs Backend/QA agreement | Idempotency scope `(principal, method + route template, key)`, ≥48h retention, `422` mismatch / `409` in-flight, time-bound field refresh rule | `API:71`, `API:76-91` |
| PROPOSED — needs Security/Backend agreement | Rate-limit scope per-IP; numeric thresholds unresolved (OI-37) | `API:74`, `API:351`, `API:370` |
| PROPOSED — needs Backend/QA review | Storage/serialization conversion for timestamps (OI-09) | `API:65` |

**Recommended defaults (not team decisions):** use `/api/v1` path versioning; use the `{data, meta:{page,pageSize,total}}` envelope; use the single error envelope; keep the proposed idempotency matrix with time-bound field refresh; and keep DR-AUTH-01 as the working default while the token alternative stays open. Trade-off: path versioning and a single envelope are easy for two developers to implement consistently, but deprecation policy and cursor pagination are deferred; the cookie default simplifies revocation and immediate permission changes but requires CSRF handling, while tokens ease CORS but complicate revocation. These recommendations remain PROPOSED and are not treated as approved by the R-05/R-06 team review; no signature requirement is attached to this approval record.

### 2.2 API conventions (consolidated)

| Area | Candidate convention | Status |
|---|---|---|
| Base path / versioning | `/api/v1`, path versioning; compatibility policy TBD | PROPOSED (`API:64`, `:73`) |
| Format | JSON UTF-8; ISO-8601 timestamps; business timezone Asia/Jakarta | Partly confirmed; conversion technical review (`API:65`) |
| Auth | DR-AUTH-01 server-side session cookie; revocation on logout/deactivation/permission change; CSRF defense required | PROPOSED (`API:66`, `:97`) |
| Authorization | Server-side permission check per endpoint; ownership/scope guard always applies | Mandatory (`API:67`, `:203`, `:324`) |
| Validation | Server-side DTO/schema validation; per-field errors | Mandatory (`API:68`) |
| Money | Integer rupiah, not float/decimal string | Mandatory (`API:69`) |
| Pagination | `{data, meta:{page,pageSize,total}}` for internal lists | PROPOSED (`API:70`) |
| Errors | `{error:{code,message,details,traceId}}`; no stack trace/secret/personal-data leakage | PROPOSED (`API:72`, `:99-101`) |
| Idempotency | `(principal, method + route template, key)`, ≥48h; same key/body → stored response; mismatch → `422`; in-flight → `409` | PROPOSED (`API:71`, `:76-91`) |
| Rate limit | Per-IP; public catalog, availability, login, register, password-forgot, assisted lookup; thresholds OI-37 | PROPOSED (`API:74`) |

Error status map (`API:336-354`, PROPOSED): `VALIDATION_ERROR/INVALID_FIELD`→400; `UNAUTHENTICATED`→401; `PERMISSION_DENIED/BOOKING_CHANNEL_FORGED`→403; `OWNERSHIP_DENIED`→403 (404 only if OI-25 non-disclosure approved); `RESOURCE_NOT_FOUND`→404; `RESOURCE_UNAVAILABLE/OVERLAP_OR_BLOCK`→409; `DUPLICATE_PENDING_ORDER`→409; `STALE_FEE/QUOTE_EXPIRED`→409; `STALE_STATE/CONCURRENCY_CONFLICT`→409; `IDEMPOTENCY_KEY_REUSED`→422; `IN_FLIGHT`→409; `RATE_LIMITED`→429; `INTERNAL_ERROR`→500 with traceId only.

### 2.3 Phase A endpoint inventory (45 active endpoints)

Legend: `Idem` = Idempotency-Key required per `API:80-89`; `n/r` = not required; `n/a` = not applicable. Where the source spec has no field-level schema, the cell says **REVIEW ITEM** rather than inventing fields. Success status is `201/200/204` only where the spec states it; otherwise **REVIEW ITEM**.

| # | Method + path | Purpose / actor | Auth · permission · scope | Request / validation | Response / success | Errors · idempotency · effects · trace |
|---|---|---|---|---|---|---|
| 1 | GET `/public/studios` | Safe studio list / Public | Public; `public:studio:read`; safe fields; rate-limited | Query/filter TBD — REVIEW ITEM | List envelope; status n/r in spec — REVIEW ITEM | Generic errors; FR-PUB-01 (`API:111`, `:207`) |
| 2 | GET `/public/studios/{studioId}` | Studio detail / Public | Public; `public:studio:read`; safe fields | Path id | Detail; status REVIEW ITEM | Generic; FR-PUB-01 (`API:112`, `:207`) |
| 3 | GET `/public/studios/{studioId}/availability` | Safe time windows only / Public limited | `availability:check`; no Customer/booking data; rate-limited | Date/duration TBD — REVIEW ITEM | Time windows only; no private data | Generic/RATE_LIMITED; FR-BKG-02/03/04 (`API:113`, `:208`) |
| 4 | POST `/auth/register` | Customer self-registration / Public | No permission code; rate-limited; enumeration-safe | name, email, password, phone — schema REVIEW ITEM | Generic response; status REVIEW ITEM | 400/429; FR-AUTH-01 (`API:114`, `:209`) |
| 5 | POST `/auth/verify-email` | Consume one-time token | Token one-time; no explicit §4 row | Token — REVIEW ITEM | Verified state; status REVIEW ITEM | 400; FR-AUTH-02 (`API:115`) |
| 6 | POST `/auth/login` | Login / Public | No permission; rate-limited; enumeration-safe | Credentials — REVIEW ITEM | Session/token per DR-AUTH-01; status REVIEW ITEM | 401/429; FR-AUTH-02/03 (`API:116`, `:209`) |
| 7 | POST `/auth/logout` | Revoke current session | Authenticated; own session only | None | Revoked; status REVIEW ITEM | 401; auth lifecycle (`API:117`) |
| 8 | POST `/auth/password/forgot` | Reset proof / Public | No permission; rate-limited; enumeration-safe | Email — REVIEW ITEM | Generic response | 429; FR-AUTH-03 (`API:118`) |
| 9 | POST `/auth/password/reset` | Set new password | One-time proof; no permission | Token + new password — REVIEW ITEM | Password changed | 400; FR-AUTH-03 (`API:119`) |
| 10 | POST `/internal/invitations` | Create internal invitation / permission actor | `account:invite`; role-governance scope | Invitee/role — REVIEW ITEM | Invitation; status REVIEW ITEM | 403; FR-AUTH-04/05 (`API:120`, `:212`) |
| 11 | POST `/internal/invitations/{id}/resend` | Rotate/resend invitation | `account:invite:resend`; old token rotated | Path id | New token | 403; FR-AUTH-06 (`API:121`, `:212`) |
| 12 | POST `/assisted/customers` | Find-or-create Customer / Staff/Manager if granted | `customer:account:create-assisted`; rate-limited; no Staff password creation | `fullName`, `email`, `phone` | `customerId`, `accountStatus:"PENDING_VERIFICATION"`; **201** | 403/400/429; **Idem required**; FR-BKG-01a, 1.254 (`API:122`, `:294`, `:85`) |
| 13 | POST `/accounts/{userId}/deactivation` | Deactivate; preserve history | `user:deactivate` (SRS canonical); last-admin guard | Path id | State change | 403; FR-AUTH-07/08 (`API:123`, `:213`) |
| 14 | POST `/accounts/{userId}/reactivation` | Reactivate; authority by initiator | `user:reactivate` (SRS canonical) | Path id | State change | 403; FR-AUTH-10 (`API:124`, `:213`) |
| 15 | GET `/rbac/roles` | List roles/archive status | `role:read`; no direct grant | None | Role list | 403; FR-RBAC-01 (`API:125`, `:214`) |
| 16 | POST `/rbac/roles` | Create Custom Role | `role:manage` (intentional bundle); restricted delegation | Role definition — REVIEW ITEM | Created role | 403; FR-RBAC-01 (`API:126`, `:215`) |
| 17 | GET `/rbac/permissions` | Permission catalogue | `permission:read`; read-only | None | Catalogue | 403; FR-RBAC-01/03 (`API:127`, `:216`) |
| 18 | PUT `/rbac/roles/{roleId}/permissions` | Replace role permissions | `permission:manage` (SRS canonical); Super Admin direct + audit Fase A-C | Permission set — REVIEW ITEM | Updated role; immediate cache invalidation | 403; audit fail-closed PROPOSED; FR-RBAC-03/05/07 (`API:128`, `:217`, `:330`) |
| 19 | POST `/rbac/users/{userId}/roles` | Assign roles | `user:assign-role` (slug) / canonical `user:assign_role`; delegation ≤ actor authority; additive; last-admin | Role id — REVIEW ITEM | Assignment | 403; FR-RBAC-02/04 (`API:129`, `:218`) |
| 20 | GET `/rbac/users/{userId}/effective-permissions` | Explain effective permissions | `permission:read`; read-only | Path id | Explanation | 403; FR-RBAC-02/05 (`API:130`, `:216`) |
| 21 | POST `/studios` | Create studio | `studio:create`; business scope; no default Staff grant | Studio fields — REVIEW ITEM | Created studio | 403; FR-STU-01 (`API:131`, `:221`) |
| 22 | PATCH `/studios/{studioId}` | Update studio | `studio:update`; business scope | Allowed fields — REVIEW ITEM | Updated | 403; FR-STU-01/02 (`API:132`, `:221`) |
| 23 | PUT `/studios/{studioId}/operating-hours` | Hours/granularity | `studio:hours:manage`; no midnight crossing in v1 | Schedule — REVIEW ITEM | Updated | 403; FR-STU-02; OI-36 (`API:133`) |
| 24 | POST `/studios/{studioId}/blocks` | Studio block | `studio:block:create`/`resolve`; conflict resolution before activation | Block range — REVIEW ITEM | Created block | 409 conflict; FR-STU-03 (`API:134`, `:222`) |
| 25 | PUT `/studios/{studioId}/facilities` | Facilities | `studio:facility:manage` | Facilities — REVIEW ITEM | Updated | 403; FR-STU-04 (`API:135`) |
| 26 | GET `/equipment` | Public-safe subset or internal stock view | `equipment:read-public` / `equipment:read`; no sensitive stock/cost to public | None/filter | Catalog view | 403; FR-EQP-01 (`API:136`, `:223`) |
| 27 | POST `/equipment` | Create equipment | `equipment:manage` | Catalog fields — REVIEW ITEM | Created | 403; FR-EQP-01/03 (`API:137`, `:224`) |
| 28 | PATCH `/equipment/{equipmentId}` | Quantity/pricing method/rates | `equipment:manage` | Fields — REVIEW ITEM | Updated | 403; FR-EQP-01/03 (`API:138`) |
| 29 | POST `/equipment/{equipmentId}/blocks` | Global equipment block | `equipment:block:manage`; resolve conflicts first | Block — REVIEW ITEM | Created | 409; FR-EQP-04 (`API:139`, `:224`) |
| 30 | POST `/availability/check` | Multi-child studio/equipment check | `availability:check`; time-window only; rate-limited | Child Booking requirements — REVIEW ITEM | Safe windows | 429; FR-BKG-04 (`API:140`) |
| 31 | POST `/orders` | Submit Order (see §2.4) | `order:create`; Customer own `customerId` or Staff/Manager assisted; server-derived channel | Allowlist only (see §2.4) | See §2.4; **201** | 400/401/403/409/422; **Idem required**; atomic create; FR-BKG-01/FR-ORD-01/FR-PAY-02 (`API:141`, `:267-290`) |
| 32 | GET `/orders` | List Orders | `order:read-own` / `order:read-business`; owner/business scope; **no side effects** | Filter/pagination — REVIEW ITEM | List envelope | 403; FR-ORD-02 (`API:142`, `:226`) |
| 33 | GET `/orders/{orderId}` | Order + Child Booking detail | `order:read-own`/`read-business` | Path id | Detail — REVIEW ITEM | 403/404; FR-ORD-02 (`API:143`) |
| 34 | GET `/orders/{orderId}/payments` | Payment transactions/tender list | `payment:read-own`/`business`/`refund:read`; no raw gateway payload | Path id | `transactionType`, tender method, gross/fee/net, allocations | 403; FR-PAY-01/02 (`API:144`, `:228`, `:107`) |
| 35 | POST `/integrations/payment-gateway/webhook` | Verify signature, persist, dedupe, reconcile | Provider signed request; no RBAC code | Provider payload — REVIEW ITEM | Ack status REVIEW ITEM | Dedupe by event id + payload hash; **Idem n/a**; FR-PAY-01/03-06 (`API:146`, `:298-310`, `:87`) |
| 36 | POST `/integrations/payment-gateway/reconcile` | Provider inquiry/reconciliation | Service/internal permission — REVIEW ITEM | Order/transaction id — REVIEW ITEM | State result | 403; FR-PAY-04/05/06 (`API:147`, `:304`) |
| 37 | GET `/assisted/customers?email=` | Find existing Customer | `customer:lookup`; assisted only; minimum fields | Normalized email | Minimum fields; no sensitive account state | 403/429; FR-BKG-01a (`API:164`, `:211`) |
| 38 | POST `/orders/{orderId}/payments/quote` | Quote fee | `payment:quote`; owner/permission; stale fee 409 | Method + principal amount; field names REVIEW ITEM | Fee/amount breakdown + expiry/version | 403/409/422; **Idem required**; FR-FEE-01/FR-PAY-02 (`API:165`, `:227`, `:81`) |
| 39 | POST `/orders/{orderId}/payments/initiate` | Initiate payment | `payment:initiate`; provider acceptance authoritative | Method + `acceptedFee` | `checkoutUrl` only here; status `PENDING` + `provider_initiated_at` | 403/409/422; **Idem required**, replay never re-initiates; FR-PAY-03, 1.269 (`API:166`, `:227`, `:82`, `:278`) |
| 40 | GET `/studios/{studioId}/dp-configuration` | Read DP config | `payment:dp-config:read`; manager/system scope | Path id | Config | 403; BR-PAY-02 (`API:170`, `:229`) |
| 41 | PUT `/studios/{studioId}/dp-configuration` | Update DP config | `payment:dp-config:manage` | Config — REVIEW ITEM (OI-01 boundaries) | Updated | 403; FR-PAY-02 (`API:171`, `:229`) |
| 42 | POST `/refunds/{refundId}/manual-resolution` | Record Fase A manual resolution | Authorized manual handling; no explicit §4 row | Case id + resolution — REVIEW ITEM | Recorded | 403; FR-PAY-05/06 (`API:172`, `:310`) |
| 43 | GET `/studios/{studioId}/blocks/conflicts` | Conflicts before block activation | `studio:block:create`/`resolve`; no cross-tenant disclosure | Path id | Conflict list | 403; FR-STU-03 (`API:178`, `:222`) |
| 44 | GET `/internal/accounts` | Internal account list | Permission + data scope; `account:read` in catalogue, no explicit §4 row | Filter — REVIEW ITEM | Filtered list | 403; FR-AUTH-04/07 (`API:179`, `:203`) |
| 45 | GET `/refund-cases?status=MANUAL_ACTION_REQUIRED` | Late-success manual queue | `refund:read`; owner/Finance scope; no auto-confirm/refund in Fase A | Query status | Case list | 403; FR-PAY-05, 1.270 (`API:180`, `:228`) |

Explicitly outside Phase A: superseded `POST /orders/{orderId}/payments` (`API:145`); embedded-Customer submit variant (`API:296`); all Fase B cancellation/reschedule/Store Credit endpoints (`API:148-151`, `:167-169`); all Fase C operations endpoints (`API:152-159`, `:173-185`); Fase D notifications/reports/audit/RBAC-request endpoints (`API:160-163`, `:186-197`). The call queue for late-success (`GET /refund-cases`) is Fase A manual follow-up, not automated refund.

### 2.4 Mandatory contract consistency checks

1. **Order submission.** `POST /orders` accepts only `customerId` and `childBookings[]` with `studioId`, `startAt`, `durationHours`, `equipment[].equipmentId`, `equipment[].quantity` (`API:274`). Channel is server-derived; `CUSTOMER` + `bookingChannel:"ASSISTED"` → 403, not generic 422 (`API:271`, `:287`). Customer must use own `customerId`; another customer's id → 403 with no Order/hold/payment created (`API:288`). No embedded Customer object (`API:274`, `:296`). Fase A response has no `storeCreditApplied` (`API:141`, `:278`). Response example: `orderId`, `status:"PENDING_PAYMENT"`, `submittedAt`, `dpDeadlineAt` (+30 min), `resourceHold:"ACTIVE"`, `dpTotal`, `childBookingDp[]`, `gatewayAmountDue`, `initialPayment{transactionId, transactionType:"GATEWAY", status:"CREATED"}`, `childBookings[]` (`API:278`). **Conflict for review:** inventory `API:141` says the response includes gross-to-net breakdown fields, but the literal example at `API:278` lists only `gatewayAmountDue`; Backend/Frontend must agree on the canonical shape. The Rp50.000 value is a test configuration, not an approved business value (`API:278`).
2. **Assisted Customer flow.** Canonical sequence: `POST /assisted/customers` → `POST /orders` with returned `customerId` (`API:105`, `:122`, `:294`). Find-or-create by normalized email; no duplicate account/email; new account `PENDING_VERIFICATION`; no Staff-created password (`API:294`, `:296`). Embedded-Customer workflow is SUPERSEDED — DO NOT IMPLEMENT (`API:296`).
3. **Two-step payment.** `quote` accepts method + principal and returns fee/amount breakdown + expiry/version (`API:165`, `:107`). `initiate` accepts method + `acceptedFee`; fee mismatch → 409 `STALE_FEE/QUOTE_EXPIRED` and re-quote (`API:166`, `:347`). Only provider acceptance with a provider reference sets `PENDING` and `provider_initiated_at`; `checkoutUrl` is returned only here (`API:107`, `:278`). Browser redirect is not proof (`API:146`, `:306`). Both require Idempotency-Key; replay returns stored result, never a new provider initiation, and time-bound fields must be refreshed or require re-quote (`API:81-82`, `:91`).
4. **Approved payment decisions preserved.** Gross-to-net accounting PAY-01/OI-33 (`API:141`, `:107`); OI-39 interim deterministic DP attribution and no partial Child Booking confirmation (`API:141`, `:372`); Store Credit Fase B only with no Fase A field (`API:141`, `:244-265`, `:373`). `fee_share` is reconciliation-only and must not be deducted twice (`API:144`).
5. **Auth/authz.** DR-AUTH-01 session cookie is PROPOSED, token alternative remains open (`API:66`, `:97`). Authorization is server-side everywhere (`API:67`, `:324`). Public availability returns time windows only, never Customer/booking records (`API:74`, `:95`, `:113`, `:208`); public studios/equipment expose safe fields only (`API:207`, `:223`); assisted lookup returns minimum fields and no sensitive account state (`API:164`, `:211`).
6. **Ownership.** `GET /orders` and detail use owner scope for Customer and business scope for internal actors; role alone never bypasses ownership (`API:142-143`, `:226`). Cross-principal access defaults to `OWNERSHIP_DENIED` 403, 404 only if OI-25 non-disclosure is approved (`API:343`).
7. **Idempotency.** Required matrix per `API:80-89`; webhook uses provider event id + payload hash dedupe, not Idempotency-Key (`API:87`); auth endpoints are rate-limited instead (`API:88`); GETs do not require it (`API:89`).
8. **Field-level schemas are unfinished.** Only `POST /orders`, `POST /assisted/customers`, and part of quote/initiate have literal field examples (`API:274-294`, `:276-278`). All other endpoints have no final request/response schemas; they are marked REVIEW ITEM above and remain part of R-05 (OI-25).

## 3. Frontend integration reference

This is a contract reference, not a UI design.

| Phase A journey step | Endpoint(s) | Request payload | Response fields needed by UI | States to handle |
|---|---|---|---|---|
| Browse studios | `GET /public/studios`, `GET /public/studios/{id}` | None / path id | Safe studio fields, id | loading / list / empty / failure |
| Check availability | `GET /public/studios/{id}/availability`, `POST /availability/check` | Date, duration, child requirements (schema REVIEW ITEM) | Time windows only | loading / available / unavailable / failure |
| Register / login / logout | `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/verify-email` | Credentials / token (schemas REVIEW ITEM) | Generic auth response, session proof | loading / success / `401 UNAUTHENTICATED` / session-expired re-auth |
| Assisted customer (Staff/Manager only) | `POST /assisted/customers`; optionally `GET /assisted/customers?email=` | `fullName`, `email`, `phone` / normalized email | `customerId`, `accountStatus:"PENDING_VERIFICATION"`; lookup returns minimum fields | loading / found-or-created / empty / `403 PERMISSION_DENIED` / `429 RATE_LIMITED` / `422 IDEMPOTENCY_KEY_REUSED` |
| Submit Order | `POST /orders` with `Idempotency-Key` | `customerId`, `childBookings[]` allowlist only | `orderId`, `status`, `submittedAt`, `dpDeadlineAt`, `resourceHold`, `dpTotal`, `childBookingDp[]`, `gatewayAmountDue`, `initialPayment`, `childBookings[]`; canonical gross-to-net field set REVIEW ITEM | loading / `201` / `400 VALIDATION_ERROR` / `403 BOOKING_CHANNEL_FORGED` or `OWNERSHIP_DENIED` / `409 RESOURCE_UNAVAILABLE`/`DUPLICATE_PENDING_ORDER`/`IN_FLIGHT` / `422` / session expired |
| View Order / payments | `GET /orders`, `GET /orders/{id}`, `GET /orders/{id}/payments` | Path id / filters | Statuses, DP deadline, tender type, gross/fee/net, allocations | loading / list / empty / `403 OWNERSHIP_DENIED` / failure |
| Pay — quote | `POST /orders/{id}/payments/quote` + `Idempotency-Key` | Method + principal amount (field names REVIEW ITEM) | Fee breakdown, total due, expiry/version | `200` (status REVIEW ITEM) / `409 STALE_FEE` re-quote / `403` / `422` |
| Pay — initiate | `POST /orders/{id}/payments/initiate` + `Idempotency-Key` | Method + `acceptedFee` | `checkoutUrl` only here, status `PENDING`, `provider_initiated_at` | success / `409 STALE_FEE`/`QUOTE_EXPIRED`/`IN_FLIGHT` / `422` / provider rejection; redirect is not success |
| Manual refund queue (Fase A) | `GET /refund-cases?status=MANUAL_ACTION_REQUIRED`, `POST /refunds/{id}/manual-resolution` | Status filter / resolution payload REVIEW ITEM | Case list and resolution result | empty is valid / authorized-only / no automatic refund |

Frontend rules derived from the contract:

- Never trust or send: `bookingChannel`, embedded `customer` object, price snapshots, status, payment result, `storeCreditApplied`, `checkoutUrl` from any source other than `initiate`, or another Customer's `customerId`.
- Session expiration / permission changes: re-authenticate on `401`; on `403 PERMISSION_DENIED` or `OWNERSHIP_DENIED`, hide no data by route hiding alone — the server is authoritative (`API:67`, `:324`, `:341-343`).
- Conflicts and validation: `409` means refresh state and re-quote/re-check availability, not blind retry; `422` means correct field/key; `429` means back off.
- Error codes the UI must be able to render: `VALIDATION_ERROR/INVALID_FIELD`, `UNAUTHENTICATED`, `PERMISSION_DENIED`, `BOOKING_CHANNEL_FORGED`, `OWNERSHIP_DENIED`, `RESOURCE_NOT_FOUND`, `RESOURCE_UNAVAILABLE`, `DUPLICATE_PENDING_ORDER`, `STALE_FEE`, `QUOTE_EXPIRED`, `STALE_STATE`, `IDEMPOTENCY_KEY_REUSED`, `IN_FLIGHT`, `RATE_LIMITED`, `INTERNAL_ERROR` (`API:338-352`).

## 4. R-06 permission-to-endpoint mapping

The permission catalogue in RBAC Matrix v0.2 §5 (`RBAC:102-170`) contains 63 entries approved 4 December 2026 as OI-12/SEC-05 + OI-13 seed basis. The codes are **not final grants**: grants happen through Roles plus ownership/scope checks (`RBAC:104`, `:221`). API Spec §4 (`API:201-240`) maps endpoints to those codes; this mapping remains technical work for Backend/QA.

Legend: `SRS canonical` is shown only where an implementation slug differs from or matches one of the six FR-RBAC-07 canonical names. `Audit` = minimum Fase A audit event per §6.2. `—` = no specific minimum-set event stated.

| # | Method + route | Actor category | Required permission / public-auth rule | SRS canonical | Role seed-basis applicability | Ownership / data scope | Business-state guard | Audit | Phase |
|---|---|---|---|---|---|---|---|---|---|
| 1 | GET `/public/studios` | Public | `public:studio:read` (approved) | — | Public | Safe fields only, rate-limited | None | — | A |
| 2 | GET `/public/studios/{id}` | Public | `public:studio:read` | — | Public | Safe fields only | None | — | A |
| 3 | GET `/public/studios/{id}/availability` | Public limited | `availability:check` | — | Public | Time windows only; never Customer/booking data | Rate-limited | — | A |
| 4 | POST `/auth/register` | Public | None — public, rate-limited | — | Customer self-service | Enumeration-safe | One-time proof | — | A |
| 5 | POST `/auth/verify-email` | Token one-time | No explicit §4 row — REVIEW ITEM | — | Customer | One-time token | Login blocked until verified for Customer | Account lifecycle (if applicable) | A |
| 6 | POST `/auth/login` | Public | None — public, rate-limited | — | Any account | Enumeration-safe | Reject `PENDING_VERIFICATION` Customer | — | A |
| 7 | POST `/auth/logout` | Authenticated | No explicit §4 row — own session only | — | Any authenticated | Current principal session | Immediate revocation | — | A |
| 8 | POST `/auth/password/forgot` | Public | None — public, rate-limited | — | Any account | Enumeration-safe | One-time proof | — | A |
| 9 | POST `/auth/password/reset` | Token one-time | None — public, rate-limited | — | Any account | One-time proof | New password only | — | A |
| 10 | POST `/internal/invitations` | Internal permission actor | `account:invite` | — | Super Admin creates Manager; Manager creates Staff **if granted** | Role-governance scope | Token rotation/short expiry | Role assignment (related) | A |
| 11 | POST `/internal/invitations/{id}/resend` | Internal permission actor | `account:invite:resend` | — | As above if granted | Role-governance scope | Old token rotated | Role assignment (related) | A |
| 12 | POST `/assisted/customers` | Staff/Manager if granted | `customer:account:create-assisted` | — | Staff/Manager only when granted | Rate-limited; no Staff password creation | Find-or-create by normalized email | — | A |
| 13 | POST `/accounts/{userId}/deactivation` | Permission actor | `user:deactivate` | `user:deactivate` (Critical) | Super Admin direct for critical; other authority per OI-13 seed | Target scope by initiator; last-admin protection | Preserve history; revoke sessions | Yes — account lifecycle + critical | A |
| 14 | POST `/accounts/{userId}/reactivation` | Permission actor / self flow | `user:reactivate` | `user:reactivate` (Critical) | Authority depends on deactivation initiator | Last-admin protection | Preserve history | Yes — account lifecycle + critical | A |
| 15 | GET `/rbac/roles` | Permission actor | `role:read` | — | Business/system scope by grant | No direct grant | Archive status visible | — | A |
| 16 | POST `/rbac/roles` | Permission actor | `role:manage` (intentional bundle) | `role:manage` (Critical) | Super Admin direct for critical change; restricted delegation | Delegation ≤ actor authority | Custom Role only | Yes — critical permission change | A |
| 17 | GET `/rbac/permissions` | Permission actor | `permission:read` | — | Business/system scope by grant | Read-only, not a grant | — | — | A |
| 18 | PUT `/rbac/roles/{roleId}/permissions` | Super Admin direct (Fase A-C) | `permission:manage` | `permission:manage` (Critical) | Super Admin only in Fase A-C; no approval simulation | Restricted delegation; last-admin guard | Immediate cache invalidation; fail-closed audit status CONFLICT — see §8 | Yes — critical permission change | A |
| 19 | POST `/rbac/users/{userId}/roles` | Permission actor | `user:assign-role` | `user:assign_role` (Critical) | Delegation ≤ actor effective authority | Additive roles; last-admin guard | Immediate cache invalidation | Yes — role assignment + critical | A |
| 20 | GET `/rbac/users/{userId}/effective-permissions` | Permission actor | `permission:read` | — | Business/system scope by grant | Read-only explanation | — | — | A |
| 21 | POST `/studios` | Business configuration actor | `studio:create` | — | Manager/System by grant, not automatic | Business scope | — | — | A |
| 22 | PATCH `/studios/{studioId}` | Business configuration actor | `studio:update` | — | Manager/System by grant | Business scope | Allowed fields only | — | A |
| 23 | PUT `/studios/{studioId}/operating-hours` | Business configuration actor | `studio:hours:manage` | — | Manager/System by grant | Business scope | No midnight crossing (1.273) | — | A |
| 24 | POST `/studios/{studioId}/blocks` | Business configuration actor | `studio:block:create` / `studio:block:resolve` | — | Manager/System by grant | Business scope; no cross-tenant disclosure | Resolve confirmed conflicts before activation | — | A |
| 25 | PUT `/studios/{studioId}/facilities` | Business configuration actor | `studio:facility:manage` | — | Manager/System by grant | Business scope | — | — | A |
| 26 | GET `/equipment` | Public or internal actor | `equipment:read-public` (public subset) / `equipment:read` (internal) | — | Public subset or permission-scoped internal view | Public excludes stock/cost | — | — | A |
| 27 | POST `/equipment` | Business configuration actor | `equipment:manage` | — | Manager/System by grant | Business scope | — | — | A |
| 28 | PATCH `/equipment/{equipmentId}` | Business configuration actor | `equipment:manage` | — | Manager/System by grant | Business scope | — | — | A |
| 29 | POST `/equipment/{equipmentId}/blocks` | Business configuration actor | `equipment:block:manage` | — | Manager/System by grant | Business scope | Resolve conflicts before block | — | A |
| 30 | POST `/availability/check` | Public limited / authenticated | `availability:check` | — | Public limited | Time-window only; rate-limited | No private data | — | A |
| 31 | POST `/orders` | Customer own or Staff/Manager assisted | `order:create` | — | Customer self-service; Staff/Manager assisted **if granted** | Customer = own `customerId`; assisted = customer from assisted flow | Server-derived channel; one pending Order; atomic submit; no partial confirmation | Yes — Order status change | A |
| 32 | GET `/orders` | Customer own / internal permission actor | `order:read-own` / `order:read-business` | — | Customer own; Staff/Manager business scope by grant | Owner/business scope; role alone not enough | Read-only; no side effects | — | A |
| 33 | GET `/orders/{orderId}` | Owner / permission actor | `order:read-own` / `order:read-business` | — | As above | Owner/business scope | — | — | A |
| 34 | GET `/orders/{orderId}/payments` | Owner / Finance permission actor | `payment:read-own` / `payment:read-business` / `refund:read` | — | Customer own; Finance/business by grant | No raw gateway payload | `fee_share` reconciliation-only | Yes — payment status viewed (redacted) | A |
| 35 | POST `/integrations/payment-gateway/webhook` | Signed provider request | No RBAC code; provider signature + event-id dedupe | — | Service/provider | Signature verification; payload hash | No browser redirect as proof; late success → refund case | Yes — payment event | A |
| 36 | POST `/integrations/payment-gateway/reconcile` | Service/internal | Service/internal permission — REVIEW ITEM | — | Backend service only | Internal | Provider inquiry authoritative | Yes — payment event | A |
| 37 | GET `/assisted/customers?email=` | Staff/Manager assisted | `customer:lookup` | — | Assisted only if granted | Minimum fields; no sensitive account state | Normalized email | — | A |
| 38 | POST `/orders/{orderId}/payments/quote` | Owner / permission actor | `payment:quote` | — | Customer own; internal actor by grant | Owner/permission | Stale fee → 409 re-quote; idempotency required | Yes — payment event (quote only if agreed) | A |
| 39 | POST `/orders/{orderId}/payments/initiate` | Owner / permission actor | `payment:initiate` | — | Customer own; Staff reception by grant | Owner/permission | Provider acceptance authoritative; stale fee 409; idempotency replay not new initiation | Yes — payment status change | A |
| 40 | GET `/studios/{studioId}/dp-configuration` | Permission actor | `payment:dp-config:read` | — | Manager/System by grant | Business scope | — | — | A |
| 41 | PUT `/studios/{studioId}/dp-configuration` | Permission actor | `payment:dp-config:manage` | — | Manager/System by grant | Business scope | OI-01 validation boundaries open | — | A |
| 42 | POST `/refunds/{refundId}/manual-resolution` | Authorized manual handler | No explicit §4 row — REVIEW ITEM (likely `refund:manage` in catalogue) | — | Finance/Manager by OI-13 seed, exact boundary unresolved | Authorized manual handling only | PaymentTransaction stays `SUCCESS`; no auto-refund in Fase A | Yes — payment/refund event | A |
| 43 | GET `/studios/{studioId}/blocks/conflicts` | Permission actor | `studio:block:create` / `studio:block:resolve` | — | Manager/System by grant | No cross-tenant disclosure | Conflict list before activation | — | A |
| 44 | GET `/internal/accounts` | Internal permission actor | No explicit §4 row; `account:read` exists in catalogue — REVIEW ITEM | — | Business scope by grant | Data-scope filtered | — | — | A |
| 45 | GET `/refund-cases?status=MANUAL_ACTION_REQUIRED` | Owner/Finance permission actor | `refund:read` | — | Customer owner or Finance by grant | Owner/Finance scope | Fase A manual queue; no auto-confirm/refund | Yes — payment/refund event | A |

Mapping coverage: 40 of 45 endpoints have an explicit permission/public rule in API §4. Five need Backend/QA to assign one: `POST /auth/verify-email`, `POST /auth/logout`, `POST /integrations/payment-gateway/reconcile`, `POST /refunds/{refundId}/manual-resolution`, `GET /internal/accounts`. They are recorded as REVIEW ITEM, not silently granted.

## 5. Default role boundary reference

Approved 4 December 2026 as a **seed basis**, not automatic grants (`RBAC:226-235`; OI-13 `CR:34`, `SRS:1160`). Role title is never authorization by itself (`RBAC:99`, `:221`, `:223`).

| Role | Approved seed-basis responsibility | Fase A boundary notes |
|---|---|---|
| `SUPER_ADMIN` | RBAC and system administration; critical changes direct in Fase A-C | Only Super Admin may perform critical permission changes in Fase A-C; Audit Log required; immediate cache invalidation; last-admin protection. Not a default daily operator (`RBAC:233`, `:96`). |
| `MANAGER` | Studio and equipment configuration, resource blocks, DP configuration, assisted booking, operational reports | Permission-based; does not automatically inherit all business rights. Final authority for disputed damage/compensation and under-24h reschedule approval depends on granted permission and OI-13 seed boundary (`RBAC:230`, `:94-97`, `:124`). |
| `STAFF` | Assisted booking and daily operations: check-in, equipment handover/return, inspection, overtime per permission | Operational scope only; no default DP/config authority; may execute Manager-level actions only if granted (`RBAC:231`, `:89-95`). |
| `CUSTOMER` | Own account and data; self-service booking, payment and permitted requests | Ownership scoping mandatory server-side; must use authenticated identity; `PENDING_VERIFICATION` cannot log in although assisted booking may complete (`RBAC:232`, `SRS:261`, `API:294`). |

Ambiguities to resolve without inventing grants: exact authority for `booking:cancel:manage`, `payment:refund:manage`, `store-credit:adjust`, and the `payment:initiate + operations scope` composite used by reception full-balance/compensation endpoints. These are recorded in §8.

## 6. Critical permission and A3a Audit Log contract

### 6.1 Critical permission handling (Fase A-C temporary rule)

Source: `docs/design/VMS_System_Architecture_Document_v0_2.md:245`,
`docs/design/VMS_Business_Process_State_Model_v0_2.md:201`,
`docs/decisions/VMS_Stage2_PostRevision_Technical_Review_v0_2.md:194`.

- The six canonical SRS `FR-RBAC-07` critical permission names are mapped exactly in RBAC §5:
  `role:manage`, `permission:manage`, `user:assign_role`, `user:deactivate`, `user:reactivate`, `role:rollback`.
  They must not be renamed to internal implementation slugs in the shared contract.
- For Fase A-C, critical permission changes are performed **directly by SUPER_ADMIN only**; the Fase D approval workflow is not used.
- Every critical change must be written to the Audit Log.
- Immediate permission cache invalidation is mandatory.
- Last-administrator protection remains mandatory.
- Advanced `FR-RBAC-08..16` workflow replaces this temporary direct-only rule when implemented and accepted in Fase D (`docs/design/VMS_System_Architecture_Document_v0_2.md:245`).

### 6.2 Minimum A3a Audit Log contract

Source: `docs/design/VMS_System_Architecture_Document_v0_2.md:47`, `:226`, `:229`;
`docs/design/VMS_Technical_Implementation_Plan_v0_2.md:91`, `:174`;
`docs/decisions/VMS_Stage2_Clarification_Register_v0_1.md:65`.

| Element | Requirement | Status |
|---|---|---|
| Actor | `actor_type` + `actor_id` (or `system`) | Approved seed basis |
| Action | `action` | Approved seed basis |
| Target | `target_type` + `target_id` | Approved seed basis |
| Timestamp | `occurred_at` | Approved seed basis |
| Correlation | `correlation_id` propagated from request/job | Approved seed basis |
| Before/after | Redacted `before`/`after` summary | Approved seed basis |
| Append-only | Table is append-only; application DB role has no UPDATE/DELETE | Approved seed basis |
| Enforcement mechanism | Reject trigger vs DB grants | PROPOSED — Backend/QA review |
| Chain fields | `chain_prev_hash` / `chain_hash` nullable, reserved for Fase D | Approved scope boundary |
| Minimum events | Critical permission change, role assignment, account deactivate/reactivate, Order status change, important payment events | Approved seed basis |
| Fail-closed | Failed audit write blocks the critical permission change; include failure test | **CONFLICT — see §8**: decision recorded at `docs/decisions/VMS_Stage2_Clarification_Register_v0_1.md:65`, but `docs/design/VMS_API_Specification_v0_2.md:330` still labels it PROPOSED pending Security + PO confirmation |
| Scheduler | Jobs pass the same `correlation_id` to Audit Log and technical log | Approved decision (`docs/design/VMS_System_Architecture_Document_v0_2.md:92`) |
| Redaction rules | Masked-field list, `redactionState`; passwords/tokens/webhook signatures never logged | PROPOSED technical detail — Backend/QA review |

Advanced hash-chain, integrity verification, retention/partitioning, immutable storage and Security Incident handling remain **Fase D** (`docs/design/VMS_Technical_Implementation_Plan_v0_2.md:81`,
`docs/design/VMS_System_Architecture_Document_v0_2.md:128`, `:155`, `:225`). They are not part of this Fase A contract.

## 7. Cross-document consistency findings

| # | Check required by R-05/R-06 | Result | Evidence / note |
|---|---|---|---|
| 1 | Every protected Phase A endpoint has an explicit authorization rule | **PARTIAL** | 40/45 mapped in API §4 (`API:207-240`). Five are REVIEW ITEM: `POST /auth/verify-email`, `POST /auth/logout`, `POST /integrations/payment-gateway/reconcile`, `POST /refunds/{refundId}/manual-resolution`, `GET /internal/accounts`. Auth-lifecycle endpoints are public/authenticated by design; the other three need a Backend/QA permission decision. |
| 2 | Every permission code exists in the approved catalogue or is flagged as missing technical proposal | **PASS with note** | All codes used in §4 exist in RBAC §5 (`RBAC:108-170`), including the eight added codes (`RBAC:172`). `user:assign-role` is an approved implementation slug; canonical SRS name `user:assign_role` is preserved in the `Nama kritis SRS` column (`RBAC:150`, `:174`). No new permission was invented. |
| 3 | Frontend can determine response fields and error codes it must handle | **PARTIAL** | Error codes/status map are explicit (`API:336-354`) and listed in §3. Field-level schemas are absent for most endpoints, success status is not stated for quote/initiate, and the Order response shape conflicts (`API:141` gross-to-net fields vs `API:278` `gatewayAmountDue`). OI-25 remains open. |
| 4 | Ownership checks are explicit and cannot be replaced by role checks | **PASS** | `API:203` and `:226`; Customer owner scope vs internal business scope; role alone never bypasses ownership. Public exceptions never expose Customer/booking data (`API:95`, `:113`, `:208`, `:223`). |
| 5 | Critical permission behavior matches the SRS exactly | **PARTIAL** | Six canonical names preserved (`SRS:359`; `RBAC:104`, `:174`); Fase A-C direct Super Admin + Audit Log + no approval workflow (`SRS:361`; `RBAC:182`). **Conflict:** fail-closed audit append is recorded as a decision at `CR:65` but still PROPOSED at `API:330`. |
| 6 | Fase B/C/D endpoints are not included in Phase A scope | **PASS** | API §4 phase column excludes Store Credit, cancellation/reschedule, day-of operations, notifications, reports, audit-log read and RBAC-request endpoints (`API:148-197`). `GET /refund-cases?status=MANUAL_ACTION_REQUIRED` is the approved Fase A manual queue (`1.270`, `API:180`) and is intentionally included. |
| 7 | Payment and assisted-booking contracts preserve approved business decisions | **PASS with note** | Two-step payment, provider acceptance, assisted Customer sequence, no embedded Customer, no Fase A `storeCreditApplied`, gross-to-net and OI-39 are preserved (`API:107`, `:141`, `:165-166`, `:271`, `:278`, `:294-296`, `:372`). Order response field-set conflict is recorded in §2.4 and §8. |
| 8 | No unresolved technical proposal is silently marked as approved | **PARTIAL** | DR-AUTH-01, pagination envelope, error envelope, idempotency, numeric rate limits, timestamp conversion and fail-closed audit are explicitly marked PROPOSED/REVIEW ITEM. The fail-closed status conflict remains unresolved and must be resolved before implementation of critical permission changes. |

API §4 ↔ RBAC §5 consistency: the endpoint-to-permission mapping is an approved **technical mapping**, not a PO grant; ownership/scope guards remain mandatory (`API:201-205`, `:324`; `RBAC:221`, `:223`). No role title is treated as authority.

## 8. Unresolved decisions and their owners

| ID | Item | Recommended handling for review | Owner | Status |
|---|---|---|---|---|
| OI-25 | Final request/response schemas, field allowlist, pagination, versioning and code→status map | Agree field-level DTOs for all 45 endpoints; keep PROPOSED until signed | Backend + Frontend + QA | OPEN |
| API-RESP-01 | Order response shape: gross-to-net fields (`API:141`) vs `gatewayAmountDue` example (`API:278`) | Choose canonical Fase A field set; preserve gross-to-net accounting | Backend + Frontend | OPEN |
| API-STATUS-01 | Success HTTP status for quote and initiate is not stated | Set explicit status codes in the agreed contract | Backend + Frontend | OPEN |
| API-MAP-01 | Five endpoints have no explicit permission row in API §4 | Assign codes from approved catalogue or mark authenticated-without-RBAC | Backend + QA | OPEN |
| DR-AUTH-01 / OI-38 | Session cookie vs token alternative | Keep both distinguished; decide from CORS/CSRF, revocation and immediate permission changes | Backend + Frontend + Security | PROPOSED |
| OI-37 | Numeric rate-limit thresholds | Agree per-IP thresholds for catalog, availability, login, register, password-forgot and assisted lookup | Security + Backend | OPEN |
| OI-09 | Timestamp storage/serialization and Asia/Jakarta boundary conversion | Agree storage/serialization technical rule; business timezone already approved | Backend | OPEN |
| OI-01 | DP configuration validation boundaries | Resolve fixed/percentage DP validation before DP config endpoints are accepted | Finance/PO + Backend | OPEN |
| OI-03 | Payment provider status mapping, including `EXPIRED` and refund schedules | Map internal status to provider status; `EXPIRED` addition already a technical decision to apply | PO/Finance + Backend | OPEN |
| AUDIT-01 | Fail-closed audit append: `CR:65` decision vs `API:330` PROPOSED label | Align status wording and test requirement; not closed by R-06 team approval | Security + Backend + PO | CONFLICT |
| SCOPE-01 | Exact authority for `booking:cancel:manage`, `payment:refund:manage`, `store-credit:adjust`, and composite `payment:initiate + operations scope` | Record as seed-basis boundary detail; do **not** reopen approved OI-13 | Operations + Backend + QA | Technical detail open |
| R-05 | Written agreement of API provider/consumer contract and error handling | See §9 approval record | Backend + Frontend + QA | PASS / APPROVED — Team Review Complete |
| R-06 | Written agreement of RBAC mapping and critical handling | See §9 approval record | Backend + QA (+ Security review) | PASS / APPROVED — Team Review Complete |
| R-09 | Branch protection / PR review / pipeline process | Separate team process item, not a blocker for this pack content | Group Owner + team | NOT VERIFIED |

Catatan sinkronisasi AUDIT-01 (5 Des 2026): sumber otoritatif tetap keputusan
SEC-07 pada `docs/decisions/VMS_Stage2_Clarification_Register_v0_1.md:65`
(fail-closed, 4 Des 2026). Label PROPOSED lama di
`docs/design/VMS_API_Specification_v0_2.md:330` telah disinkronkan dengan
keputusan tersebut. Baris AUDIT-01 dan §8 di atas sengaja dipertahankan apa
adanya sebagai catatan historis; status R-05/R-06 **PASS / APPROVED — Team
Review Complete** tidak diubah, dan persetujuan tim tidak pernah menutup
AUDIT-01. Implementasi A3a dan buktinya dicatat di register WF-14 serta
`evidence/13-a3a-audit-minimum.log`.

Approved business decisions are not reopened here: 1.261, 1.267–1.274, PAY-01/OI-33, OI-39, OI-40/API-15/PAY-06, OI-12 and OI-13 remain as approved on 4 December 2026 (`SRS:19`, `CR:104-109`, `CR:33-34`).

## 9. Team review / approval record

Approval evidence: team agreement confirmed to the Project Owner on **2026-12-04**. Formal signatures were not required.

| Reviewer / authority | Confirmation recorded | Status |
|---|---|---|
| Backend Reviewer | API provider contract and permission enforcement | AGREED |
| Frontend Reviewer | API consumer contract, request/response compatibility, and error handling | AGREED |
| QA/Test Lead | Contract testability, authorization cases, and critical negative cases | AGREED |
| Project Owner | Team agreement confirmed to the Project Owner on 2026-12-04 | APPROVED |

R-05 and R-06 are **PASS / APPROVED — Team Review Complete**. This record approves the review pack only; it does not resolve the Open Items in §8 (including OI-25, OI-12/OI-13 and AUDIT-01), does not approve PROPOSED technical defaults, and does not open the coding gate. No individual reviewer names were invented and no signed forms were requested.

Catatan sign-off: untuk sisi Backend, sign-off Backend dan QA/Test Lead dilakukan oleh **Owner**. Sign-off Frontend tetap milik **Frontend Developer** dan tidak diisi di dokumen ini serta tidak dianggap sebagai Owner. Tidak ada tabel tanda tangan formal yang diisi; tabel approval di atas tetap apa adanya.

## 10. Concise review checklist

Reviewers can use this checklist without reading the entire Stage 2 package. The unchecked items and the PARTIAL/OPEN findings in §7–§8 are intentionally left unresolved; team approval of this pack does not close them.

- [ ] Every protected Phase A endpoint has an explicit authorization rule.
- [ ] Every permission code used exists in the approved catalogue, or is explicitly marked as a missing technical proposal.
- [ ] Frontend has a clear list of response fields and error codes it must handle.
- [ ] Ownership checks are explicit and are not replaced by role checks.
- [ ] Critical permission behavior matches the SRS exactly (six canonical names only).
- [ ] No Fase B, C or D endpoint has been included in the Phase A implementation scope.
- [ ] Payment and assisted-booking contracts preserve the 4 December 2026 approved business decisions.
- [ ] No unresolved technical proposal is silently marked as approved.
- [ ] `storeCreditApplied` is absent from the Fase A Order response.
- [ ] Client-supplied `bookingChannel` cannot grant authorization.
- [ ] Critical changes are Super Admin direct-only for Fase A-C, audited, cache-invalidated, and protected by last-admin rule.

## 11. Revision history

| Version | Date | Change |
|---|---|---|
| v0.1 | 4 Desember 2026 | Initial review pack compiled from the authoritative Stage 2 documents. |
| v0.1.1 | 4 Desember 2026 | Approval record added (§9); R-05/R-06 set to PASS / APPROVED — Team Review Complete (§1, §8). Endpoint inventory, permission mapping, business rules, defaults and Open Items unchanged. No commit/push or GitHub write was performed for this amendment. |
