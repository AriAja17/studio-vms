> Header: VMS | TECHNICAL IMPLEMENTATION PLAN | CANDIDATE 0.2
> Footer: Dokumen desain kandidat - belum disetujui / belum menjadi baseline | 3 Desember 2026

**STUDIO VENUE<br>MANAGEMENT SYSTEM**

**TECHNICAL IMPLEMENTATION PLAN**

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
| 0.2 Candidate | 3 Desember 2026 | v0.2: Phase A alpha/beta/gamma split, A3a audit, A7a scheduler, readiness statuses/actions and review findings resolution map. | Candidate for Technical Review |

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

# 1. Tujuan dan status

Dokumen ini memecah requirement ke backlog teknis yang bisa diserahkan ke AI Agent untuk implementasi setelah dokumen desain terkait direview. Dokumen tidak berisi kode dan tidak memerintahkan AI Agent mengubah arsitektur di luar keputusan. Prioritas Fase A-D mengikuti 1.261 yang telah Disetujui Project Owner (Ari) 4 Des 2026 dan bukan lagi usulan; tidak bergantung pada konfirmasi tertulis tambahan.

Catatan §1: estimasi usaha belum tersedia saat penyusunan. Kerangka estimasi dengan nilai TBD berada di §4; tidak ada tanggal yang dijanjikan sebelum cut-line minimum Fase A ditetapkan dan estimasi direview (lihat §4.1).

| **PERAN KERJA**<br>Ari bertanggung jawab pada Backend/API. Frontend Developer yang ditetapkan tim bertanggung jawab pada Next.js landing page/dashboard dan integrasi kontrak API. AI Agent melaksanakan coding, build, test dan laporan sesuai scope yang diberikan. Dokumen ini adalah acuan kerja, bukan approval untuk memulai coding sebelum coding gate terpenuhi. |
| --- |

# 2. Prinsip delivery

- Satu monorepo GitHub untuk apps/api, apps/landing-page, apps/dashboard; nama/path final tetap mengikuti repo yang dibuat oleh tim.

- Backend dan frontend menyepakati API contract sebelum mengimplementasikan consumer/provider yang sama.

- Satu issue/feature scope pada satu waktu; perubahan minimal; no redesign/no new dependencies unless explicitly approved.

- Business rules berasal dari SRS. Jangan mengarang policy ketika Open Item belum dijawab.

- Setiap AI Agent melaporkan file changed, design assumptions, test run/results, build status, known gaps, and commit/branch reference.

# 3. Fase dan scope kerja

| **Fase** | **Scope utama** | **Deliverable teknis** | **Gate / catatan** |
| --- | --- | --- | --- |
| A - Core product | Authentication dasar; RBAC dasar FR-RBAC-01..07; Studio; Equipment; Availability; Booking/Order; DP via Payment Gateway sandbox; Landing Page; timely initiation, grace 15 menit dan deteksi late success (FR-PAY-03/04/05) sesuai 1.270 (Disetujui Project Owner (Ari) 4 Des 2026). | Core DB/API; auth; RBAC baseline; studio/equipment CRUD; availability transaction; Order/Child Booking; initial payment flow; timely payment/grace/late-success detection; audit minimum A3a; scheduler A7a; basic customer/public frontend. | Prioritas 1.261 Disetujui Project Owner (Ari) 4 Des 2026. Kritis RBAC mengikuti 1.263. Requires OI-01/02/03 key choices and API/DB review. |
| B - Financial policies | Store Credit; cancellation; reschedule; automated refund/retry; financial reconciliation and extended payment edge cases. Late-success detection sudah Fase A menurut 1.270 (Disetujui Project Owner (Ari) 4 Des 2026); automated refund/retry tetap Fase B. | Ledger/allocations; cancellation/reschedule workflow; refund retry; provider reconciliation; boundary tests. | Depends on Phase A order/payment model and finance rules; OI-11 and OI-03 remain relevant. |
| C - Day-of-use operations | Check-in/session/overtime/equipment handover-return/damage/dispute/compensation/checkout. | Operational requests and state model; QR flow; inspection evidence; strict settlement; staff/manager workflows. | Need OI-10/OI-13 and exact operational scopes. |
| D - Advanced governance and operations | RBAC FR-RBAC-08..24; MFA SUPER_ADMIN/MANAGER dan step-up critical permission (1.271, Disetujui Project Owner (Ari) 4 Des 2026); advanced notifications incl WhatsApp/preferences/scheduled; reports/scheduled reports; Audit hash-chain/security incident; production NFR hardening. | Approval workflow; advanced notification delivery; reports/KPIs; audit integrity/incident; production observability/DR/security hardening. | Depends on provider/legal/security/retention requirements and dedicated PO approvals. |

# 4. Urutan implementation Fase A - candidate backlog

| **ID** | **Work package** | **Scope/output** | **Owner** | **Dependency / note** |
| --- | --- | --- | --- | --- |
| A0 | Repository/toolchain foundation | Monorepo path, workspace/package manager, Node versions, package layout, env strategy, PostgreSQL dev DB, Prisma baseline, GitHub Actions skeleton. | Backend + Frontend | No application feature until local build/test path works. |
| A1 | DB foundation & shared conventions | Prisma schema/migrations for User, Role, Permission, Studio, Equipment, Order, Child Booking, Price Snapshot; naming/date/money conventions. | Backend | Use DDD v0.2; resolve OI-26 technical choices. |
| A2 | Authentication/account | Customer registration, email verification, assisted account creation, password setup, login/logout/recovery, internal invitation lifecycle. | Backend + Frontend | PO rule for PENDING_VERIFICATION assisted booking must be tested. |
| A3 | RBAC basic | Built-in roles, role permission, multiple roles, additive effective permission, role-only assignment, restricted delegation, last-admin protection, immediate cache invalidation, temporary critical change rule. | Backend | Role grants require OI-12/OI-13 decision; critical changes Super Admin direct + Audit Log. |
| A3a | Audit minimum Fase A | Implement append-only audit_log_entries with required fields, restricted DB role and critical event logging. PROPOSED K7. | Backend | SEC-02; FR-RBAC-07; reviewed audit contract |
| A4 | Studio/equipment master data | Studio profile/rates/hours/granularity/facilities/blocks; global equipment catalogue/quantity/pricing/blocks. | Backend + Frontend | Default 15m, options 1/15/30/60; conflict resolution manual. |
| A5 | Availability engine | Studio operating hours, >=2h advance, 2h buffer; global equipment quantity over overlapping intervals; concurrency-safe validation. | Backend | This is a critical business invariant; tests before frontend integration. |
| A6 | Pricing and Price Snapshot | Studio + equipment price lines, per booking/hourly equipment, DP fixed/percentage per Child Booking, snapshot charge items. | Backend | Actual DP value remains OI-01; tax/service calculation OI-05. |
| A7a | Job Scheduler | Implement NestJS runner over scheduled_jobs with row locking, safe multi-instance execution, idempotency, retries and observability. PROPOSED K8. | Backend | ARCH-01; scheduled job table and trigger test reviewed |
| A7 | Order submit and initial DP | Multi-Studio Order, assisted/self-service channel, single pending Order per Customer, atomic holds+30m timer+first transaction. | Backend | Sandbox gateway provider OI-03; API contract accepted. |
| A8 | Payment verification | Payment verification: provider acceptance, provider_initiated_at, webhook/status inquiry, timely initiation, 15m grace and late-success detection. Fase A late success -> REFUND_REQUIRED/manual follow-up; automated refund/retry stays Fase B. | Backend | Avoid implementing B-scope ledger incorrectly; minimal verified payment integration needed. |
| A8a | REFUND_REQUIRED follow-up view (PROPOSED) | Minimal internal view/queue untuk menampilkan pembayaran late-success yang ditandai REFUND_REQUIRED guna tindak lanjut manual di Fase A; bukan automated refund/retry (Fase B). | Backend + Frontend | PROPOSED - menunggu review Backend/QA; business rule 1.270 Disetujui Project Owner (Ari) 4 Des 2026. Definisi kanonik REFUND_REQUIRED (SAD §6.3) wajib sebelum WP dimulai. Jika tidak disetujui, Fase A acceptance secara eksplisit TIDAK mencakup UI surface ini dan PO wajib mengakui pengecualian tersebut. |
| A9 | Frontend core journeys | Public catalog, registration/verification, customer booking form, order summary/payment redirect; internal assisted booking/basic dashboard. | Frontend | Integrate only accepted API contracts. |
| A10 | Fase A regression and acceptance | API/integration/concurrency/auth/RBAC tests; frontend flow tests; AC mapping; staging demo. | Backend + Frontend + QA | All Fase A acceptance criteria pass before Phase B. |

## 4.1 Fase A delivery slices

Disetujui Project Owner (Ari) 4 Des 2026 (1.261): Fase A-alpha = A0, A1, A2, A3, A3a, A4. Fase A-beta = A5, A6, A7a, A7. Fase A-gamma = A8, A9, A10. Pembagian ini adalah prioritas penjadwalan yang disetujui, bukan tanggal dan bukan estimasi usaha; estimasi wajib dibuat dan direview sebelum jadwal dijanjikan (lihat kerangka estimasi di bawah).

RISIKO: Fase A padat untuk tim dua developer karena mencakup auth, RBAC, studio/equipment, availability, pricing, booking, payment dan dua frontend. Estimasi usaha wajib dibuat dan direview sebelum jadwal dijanjikan.

### Kerangka estimasi usaha (TBD)

| **Work package** | **Estimasi usaha** | **Owner** | **Catatan** |
| --- | --- | --- | --- |
| A0 Repository & toolchain | TBD | Backend + Frontend | Belum ada estimasi. |
| A1 DB foundation | TBD | Backend | Belum ada estimasi. |
| A2 Authentication | TBD | Backend + Frontend | Belum ada estimasi. |
| A3 / A3a RBAC + Audit | TBD | Backend | Belum ada estimasi. |
| A4 Studio/Equipment | TBD | Backend + Frontend | Belum ada estimasi. |
| A5 Availability | TBD | Backend | Belum ada estimasi. |
| A6 Pricing | TBD | Backend | Belum ada estimasi. |
| A7a / A7 Scheduler + Order | TBD | Backend | Belum ada estimasi. |
| A8 Payment verification | TBD | Backend | Belum ada estimasi. |
| A8a REFUND_REQUIRED view (PROPOSED) | TBD | Backend + Frontend | Belum ada estimasi; lihat catatan A8a di §4. |
| A9 Frontend core | TBD | Frontend | Belum ada estimasi. |
| A10 Regression/acceptance | TBD | Backend + Frontend + QA | Belum ada estimasi. |

CATATAN ESTIMASI: tidak ada estimasi usaha yang tersedia saat penyusunan; seluruh nilai di atas TBD dan tidak boleh diisi dengan angka rekaan. Sebelum tanggal apa pun dijanjikan, tim wajib menetapkan cut-line minimum Fase A (work package mana yang menjadi batas wajib Fase A) dan menyelesaikan estimasi usaha yang direview. Peringatan kapasitas dua developer di atas tetap berlaku.

# 5. Work package dependency map

A0 Repository & toolchain<br> -> A1 DB foundation (OI-26 locking/transaction spike)<br> -> A2 Authentication ----> A3 RBAC basic<br> -> A3a Audit minimum (G9 audit contract review)<br> -> A4 Studio/Equipment -> A5 Availability<br> -> A6 Pricing / Price Snapshot<br> -> A7a Job Scheduler (grace trigger test; G10 scheduled-job review; scheduler table reviewed)<br> -> A7 Order + hold + DP transaction<br> -> A8 Payment verification<br> -> A9 Frontend journeys integrated against API<br> -> A10 Fase A regression / staging acceptance<br><br>Fase B depends on stable Order/Payment/Snapshot/Allocation foundations.<br>Fase C depends on confirmed booking, balances, session and equipment models.<br>Fase D depends on mature RBAC, event, audit and operational data.

# 6. Backend / Frontend work split

| **Area** | **Backend Developer (Ari)** | **Frontend Developer** | **QA / Test Lead** |
| --- | --- | --- | --- |
| API/data contract | Own NestJS module, Prisma models/migrations, DTO validation, service rules, permissions, transaction boundaries, API docs. | Review request/response, error codes and auth behavior; implement client integration and state display. | Review testability; define acceptance test cases and contract edge cases. |
| Landing page | Public catalog/read-only API and availability-safe responses. | Public studio list/detail, bilingual UI, responsive layout, customer entry points. | Flow, responsive and accessibility test cases. |
| Dashboard | Permission-protected internal endpoints and role-aware data scope. | Manager/Staff views, assisted booking, configuration forms, operations panels when in scope. | Role/permission and assisted-flow test cases. |
| Testing | Unit/integration/database/webhook/idempotency/concurrency tests. | Component/flow tests, API integration tests, responsive/accessibility checks. | Own test plan, synthetic fixtures/seeds, isolated integration DB, concurrency and state/transition test execution; acceptance evidence and sign-off. |
| Coordination | Publish API contract and migrations early; flag breaking changes. | Do not assume payload shape; report missing fields/UX needs before implementing workarounds. | Report coverage gaps; accept or reject test evidence. |

| **QA-owned work package (PROPOSED)** | **Output** | **Owner** |
| --- | --- | --- |
| Q1 - Test plan & fixtures | Fase A test plan, synthetic fixtures/seeds, isolated integration DB, concurrency and state/transition test execution, and acceptance evidence. | QA/Test Lead - owner R-10 |

Owner R-10 ditetapkan: QA/Test Lead. Penetapan owner ini tidak mengubah status R-10 di §9.

# 7. AI Agent work request standard

Setiap issue yang diberikan kepada AI Agent harus memiliki konteks, goal, scope, exact files/modules if known, constraints, steps, acceptance criteria, tests, Git instructions and report format. Prompt should not override source-of-truth documents.

| **Prompt section** | **Minimum content** |
| --- | --- |
| Objective | One clear objective; no scope creep. |
| Source of truth | SRS v1.4 Candidate / later approved baseline, relevant BR/FR/AC, and design document version. |
| Scope | Modules/endpoints/schema/UI exact scope; files to inspect and allowed to touch. |
| Constraints | Preserve chosen stack, monorepo, no redesign, no unnecessary dependency, no new business policy. |
| Implementation steps | Inspect existing code; propose plan if multi-file; implement; update tests/docs only within scope. |
| Acceptance criteria | Map each result to FR/AC and expected behavior, including negative/concurrency cases. |
| Verification | Run lint/typecheck/unit/integration/build as applicable; state unrun commands and reasons. |
| Git/report | Branch/commit/merge process as team config; changed files, tests, build, risks, decision requests. |

# 8. Quality gates / Definition of Done

| **Gate** | **Minimum acceptance** |
| --- | --- |
| G1 - Requirement traceability | Each feature links to relevant BR/FR/NFR/AC and design doc section. No orphan business policy. |
| G2 - Contract consistency | Backend and Frontend agree path, method, schema, status/error, auth and permission before implementation integration. |
| G3 - Data correctness | Migration review, FK/unique/check constraints where appropriate, transaction/concurrency behavior tested, money integer precision verified. |
| G4 - Security | Server-side permission checks; ownership scoping; secrets never committed/logged; sensitive response masking. |
| G5 - Automated tests | Unit and integration tests for happy path and critical negative/edge cases; state and boundary tests mapped to AC. |
| G6 - Build quality | Lint/typecheck/build pass for touched apps; failures explained if environment-dependent. |
| G7 - Review | Cross-review by other developer; no unresolved critical review comment; MR pipeline green. |
| G8 - Acceptance | Staging demo or test evidence for user-visible and business-critical flows; PO acceptance where business decision is involved. |
| G9 - Audit minimum | Critical permission, role assignment, account lifecycle, Order/payment status events written append-only; UPDATE/DELETE blocked; correlation id present. |
| G10 - Scheduled jobs | Deadline, grace expiry, payment reconciliation and email retry safely execute once under multiple instances; duplicate execution idempotent. |

# 9. Coding readiness checklist

Catatan hasil review: readiness statuses mirror the read-only Stage 2 technical review. PROPOSED entries are recommendations only and require confirmation from the relevant team; they are not evidence of completed setup.

| **Fase aktif dan status coding gate: lihat [`docs/core/STATE.md`](../core/STATE.md).**<br>Checklist R-01..R-10 di bawah tetap dipertahankan sebagai bukti pendukung, bukan pembuka gate. Gate dibuka oleh keputusan Owner yang dicatat di `docs/core/STATE.md`. |
| --- |

| **ID** | **Readiness condition** | **Status terkini (R-05/R-06 diamandemen 4 Des 2026)** | Tindakan penutup |
| --- | --- | --- | --- |
| R-01 | Final repo/project path and team access in GitHub confirmed. | NOT VERIFIED | Pastikan repository path dan akses anggota dapat dibuktikan di GitHub; catat project URL/group ownership. |
| R-02 | Package manager, Node/runtime versions, workspace tool and package layout selected. | PROPOSED - menunggu konfirmasi tim | Review rekomendasi Node.js Active LTS, pnpm workspaces, pinned Prisma, dan struktur workspace; catat versi eksak setelah verifikasi setup. |
| R-03 | Local PostgreSQL and Prisma migration workflow reproducible on both developers' machines. | NOT VERIFIED | Dua developer menjalankan PostgreSQL + Prisma migrate dari clean clone dan melampirkan bukti. |
| R-04 | DDD core entities, PK/FK, transaction/locking strategy and timezone storage direction reviewed. | BLOCKED | Selesaikan DB-01..04, OI-26, OI-09, state minimum; lakukan locking/exclusion spike PostgreSQL/Prisma. |
| R-05 | API contracts for Fase A endpoints agreed by Backend and Frontend. | PASS / APPROVED — Team Review Complete (4 Des 2026; sebelumnya BLOCKED) | Selesai: payment two-step, assisted flow, idempotency, auth/session dan endpoints fase A telah direview Backend+Frontend+QA. Bukti: `docs/decisions/VMS_R05_R06_Team_Review_Pack_v0_1.md` §9. OI-25 tetap OPEN. |
| R-06 | RBAC permissions for initial Fase A actions and critical permission handling agreed. | PASS / APPROVED — Team Review Complete (4 Des 2026; sebelumnya BLOCKED) | Selesai: critical list, atomik permissions dan Audit Log minimum A3a telah direview tim. Bukti: `docs/decisions/VMS_R05_R06_Team_Review_Pack_v0_1.md` §9. OI-12/OI-13 dan AUDIT-01 tetap OPEN. |
| R-07 | DP actual amount/rate or a defined safe test configuration approved; Gateway sandbox provider chosen. | BLOCKED | Tetapkan sandbox provider setelah checklist; test config fixed Rp50.000 per Child Booking hanya untuk pengujian dan bukan nilai bisnis. |
| R-08 | Basic email provider/test strategy agreed for verification and assisted booking. | PROPOSED - menunggu konfirmasi tim | Tinjau mail catcher local/CI, SMTP sandbox staging, production provider TBD; putuskan provider dan token expiry sesuai OI-14/OI-35. |
| R-09 | GitHub issue/branch/PR/review/CI process and protected-main setting agreed by group owner/team. | NOT VERIFIED | Group Owner/tim membuktikan issue/branch/MR/protected main/minimal one approval/pipeline working. |
| R-10 | QA test environment and test data strategy agreed. | PROPOSED - menunggu konfirmasi tim | Setujui staging data sintetis, reproducible fixtures/seeds dan isolated integration database; verifikasi environment. |

CATATAN REVISI: status R-01..R-10 di atas bersifat evidence-based dan sengaja TIDAK diubah oleh revisi v0.2 ini. Perubahan status hanya boleh dilakukan setelah bukti aktual diverifikasi oleh tim; usulan teknis dalam dokumen ini bukan bukti. Penetapan owner R-10 di §6 tidak mengubah statusnya.

AMANDEMEN 4 DES 2026: R-05/R-06 dinaikkan menjadi PASS / APPROVED — Team Review Complete berdasarkan bukti persetujuan tim yang dikonfirmasi kepada Project Owner pada 2026-12-04 (`docs/decisions/VMS_R05_R06_Team_Review_Pack_v0_1.md` §9); formal signatures tidak diperlukan. Status R-01/R-02/R-03/R-04/R-07/R-08/R-09/R-10 tidak diubah. Persetujuan review ini tidak menutup Open Item atau technical defaults dan tidak membuka coding gate.

CATATAN PERSETUJUAN BISNIS 4 DES 2026: keputusan bisnis Bagian A (1.261, 1.267-1.274, OI-01/04/05/12/13/32/33/39/40, PAY-01/PAY-06, RT-001/016/018/019) telah Disetujui Project Owner (Ari) 4 Des 2026. Persetujuan bisnis ini TIDAK mengubah status R-01..R-10 di atas, yang tetap evidence-based dan menunggu bukti verifikasi teknis; status gate saat ini: `docs/core/STATE.md`.

CATATAN SIGN-OFF: sign-off Backend dan QA/Test Lead untuk sisi backend dilakukan oleh Owner. Sign-off Frontend tetap menjadi milik Frontend Developer; tidak diisi di dokumen ini dan tidak dianggap sebagai Owner. Tidak ada tabel sign-off yang diisi oleh catatan ini.

# 10. Open Items relevant to early implementation

| **ID** | **Impact** | **Must resolve before** |
| --- | --- | --- |
| OI-01 | Actual DP amount/rate, default/min/max and global vs per-studio scope; DP fixed amount per child confirmed. Test-only: fixed Rp50.000 per Child Booking, not business value. | Before DP acceptance; test-only config can unblock isolated tests. |
| OI-02 | Studio price catalogue and rate schedules. | Pricing acceptance; demo data can be clearly marked test. |
| OI-03 | Payment Gateway provider, webhook/refund API and sandbox. | Real Gateway integration; mock adapter may be used for unit tests only. |
| OI-05 | Tax/service fee categories and legal calculation. | Pre-launch and final pricing invoice; Price Snapshot data fields must retain itemization. |
| OI-09 | Timezone storage/serialization/display. | Before date/time contract and persistent timestamp implementation. |
| OI-12/13 | RBAC permission catalogue and Manager/Staff boundaries. | Before production permissions and operational endpoints. |
| OI-25/26 | API contract, physical data model, transaction boundaries, idempotency. | Before parallel implementation of related modules. |
| OI-24 | Landing page contents/assets/CMS/SEO. | Before public launch; placeholder content only for internal dev. |
| OI-33 | Gateway fee_share per child and net principal pool. | Before cancellation/fee allocation implementation. |
| OI-34 | MFA scope/phase Super Admin/Manager. | Before MFA implementation; Fase D proposal. |
| OI-35 | Verification/password setup token expiry, one-time hash. | Before final email token contract. |
| OI-36 | Operating hours no-midnight-crossing. | Before studio hours constraint/migration. |
| OI-37 | Public endpoint rate limit threshold. | Before public availability endpoint production/staging exposure. |
| OI-38 | Physical name distinction for operational sessions vs authentication sessions (auth_sessions). | Backend review before schema baseline. |
| OI-39 | Partial aggregate DP pool attribution and timeout handling. | Resolve with PO + Finance + Backend before payment allocation implementation. |
| OI-40 | Store Credit application timing: submit-only or also post-submit before Gateway initiate. | Resolve canonical API sequence with PO + Finance + Backend. |

Catatan: OI-33, OI-39, dan OI-40 telah Disetujui Project Owner (Ari) 4 Des 2026 dan dianggap ditutup; OI lain pada tabel ini tetap terbuka.

### Fase A OI triage (PROPOSED - OI-33/39/40 ditutup oleh keputusan 4 Des 2026)

| **OI** | **Blocking / Deferred** | **Owner** | **Target phase** | **Keputusan test-only** |
| --- | --- | --- | --- | --- |
| OI-01 | Deferred untuk nilai bisnis; blocking untuk DP acceptance final. | PO + Finance + Backend | A (config test), nilai sebelum acceptance final | Test-only: fixed Rp50.000 per Child Booking, bukan nilai bisnis. |
| OI-03 | Blocking untuk Gateway nyata; deferred untuk mock adapter. | Backend + Finance + PO | A (mock), provider sebelum integrasi nyata | Mock adapter untuk unit test saja; sandbox provider sebelum integrasi nyata. |
| OI-09 | Deferred. | Backend + PO | A/B (contract) | Test-only: asumsikan Asia/Jakarta; policy final menyusul. |
| OI-12/13 | Blocking untuk permission produksi; deferred untuk Fase A dasar. | PO + Backend + Security | A (dasar), produksi menyusul | Test-only: katalog permission minimal untuk test; bukan matrix final. |
| OI-25/26 | Blocking untuk implementasi paralel A1/A5. | Backend + Frontend + QA | A0/A1 | Spike locking/transaction (OI-26) sebelum A1/A5. |
| OI-33 | **Ditutup — Disetujui Project Owner (Ari) 4 Des 2026** (PAY-01). | PO + Finance + Backend | A/B | Gross-to-net dan fee_share disetujui; tidak lagi blocking. |
| OI-39 | **Ditutup — Disetujui Project Owner (Ari) 4 Des 2026.** | PO + Finance + Backend | A/B | Atribusi interim dan perlakuan deadline disetujui; definisi kanonik REFUND_REQUIRED tetap catatan teknis Backend/QA. |
| OI-40 | **Ditutup — Disetujui Project Owner (Ari) 4 Des 2026** (PAY-06/API-15). | PO + Finance + Backend | B | Store Credit Fase B saja dan urutan submit disetujui; tidak lagi deferred. |

CATATAN TRIASE: tabel ini adalah triase usulan; OI-33, OI-39, dan OI-40 ditutup oleh keputusan Disetujui Project Owner (Ari) 4 Des 2026, sedangkan OI lain tetap terbuka. Setiap work package Fase A (A0..A10, termasuk A3a/A7a/A8a) bergate pada triase ini: WP yang bergantung pada OI berstatus "blocking" tidak boleh dimulai sebelum owner menutup keputusan, dan mode "test-only" wajib disetujui serta dinyatakan dalam acceptance criteria.

# 11. Proposed review sequence

| **Order** | **Artifact / review** | **Required reviewer** | **Exit evidence** |
| --- | --- | --- | --- |
| 1 | Review SAD v0.2 and this document set for architecture consistency. | Backend + Frontend + QA | Comment resolution record. |
| 2 | Approve DDD core tables, constraints and transaction boundaries. | Backend + QA + Finance/PO for financial data | ERD/schema review and open item list. |
| 3 | Agree API contract for Fase A endpoints. | Backend + Frontend + QA | Endpoint contract acceptance. |
| 4 | Review RBAC permission matrix for Fase A. | Product Owner + Backend + Security/Operations | Permission assignments and critical action rule. |
| 5 | Review integration/deployment setup for local/CI/staging. | Backend + Frontend + group owner | Working setup decisions and pipeline scope. |
| 6 | Confirm readiness checklist R-01..R-10. | Project team + mentor/PO as needed | Coding readiness sign-off / agreed issue backlog. |

| **KAPAN MASUK FASE CODING?**<br>Status berubah menjadi "Coding / Implementation" ketika tim sudah mengonfirmasi prasyarat R-01 sampai R-10 yang relevan untuk Fase A, kontrak API dan desain data inti telah direview, serta backlog implementasi pertama sudah memiliki acceptance criteria. OI yang tidak memblokir Fase A boleh tetap terbuka sebagai deferred item dengan owner dan target fase yang jelas. |
| --- |

# 12. Change control

- Any decision changing business rules must be recorded in the Decision Log and reflected in SRS before implementation diverges.

- Technical design changes that do not change business behavior are recorded in the relevant design document with rationale, impact, and review owner.

- If an AI Agent discovers a conflict or missing rule, it must stop that assumption, report the Open Item, and avoid silently inventing behavior.

- After SRS baseline approval, requirement changes follow the SRS change control process.

- Gate setiap work package Fase A pada Fase A OI triage di §10: WP dengan OI "blocking" tidak boleh dimulai sebelum owner menutup keputusan; mode "test-only" wajib disetujui dan tercantum dalam acceptance criteria. OI-33, OI-39, dan OI-40 ditutup oleh keputusan Disetujui Project Owner (Ari) 4 Des 2026; OI lain tetap terbuka.

CATATAN BUKTI PERSETUJUAN PO - Lembar jawaban Stage 1 mengisi kolom "Pilihan jawaban", sementara kolom "Jawaban Product Owner" kosong pada 18 baris. Baris 13/14 menyatakan "Ikut rekomendasi"; nilai 15 menit dan maksimal 1 Order tercatat di SRS sebagai rekomendasi yang diadopsi PO. Baris 18 terpotong. Disarankan konfirmasi tertulis dengan nama dan tanggal; file jawaban asli tidak diubah.

