> Header: VMS | INTEGRATION AND DEPLOYMENT DESIGN | CANDIDATE 0.2
> Footer: Dokumen desain kandidat - belum disetujui / belum menjadi baseline | 3 Desember 2026

**STUDIO VENUE<br>MANAGEMENT SYSTEM**

**INTEGRATION & DEPLOYMENT DESIGN**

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
| 0.2 Candidate | 3 Desember 2026 | v0.2: Gateway candidate evaluation and adapter, webhook/local tunnel controls, email dev/staging approach, toolchain/CI/QA proposals and scheduler jobs. | Candidate for Technical Review |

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

# 1. Tujuan

Dokumen ini menguraikan boundary integrasi eksternal dan rancangan lingkungan deployment yang dapat dipakai sebagai dasar setup. Vendor, topology, CI runners, secrets provider, storage, backup provider dan monitoring tool belum dipilih; semua opsi teknis di dokumen ini berstatus usulan/TBD.

# 2. Integration map

| **External service** | **VMS use case** | **Minimum capability / validation** | **Status** |
| --- | --- | --- | --- |
| Payment Gateway | DP, additional payment, full balance, gateway fee, refund, payment inquiry/reconciliation, webhook. | Create transaction; status lookup; signed webhook; refund API; idempotency or safe dedupe alternative; methods/fee/SLA/settlement review. | Vendor/provider TBD - OI-03/OI-04 |
| Email service | Email verification, password setup for assisted Customer, password reset/OTP, internal invitation, booking/payment notifications. | Secure one-time links; template localization; expiry and resend throttle; delivery/bounce/retry visibility. | Mail catcher lokal untuk development/CI; SMTP sandbox untuk staging; provider produksi tetap TBD (OI-14/OI-15). |
| WhatsApp | Advanced notification channel for events. | Template approval, opt-in/legal basis, delivery status, fallback, cost. | Phase D; provider TBD - OI-15 |
| QR / Camera / Scanner | Customer check-in request; Staff scans/validates. | Token uniqueness, expiry, anti-replay, validation via backend, audit. | Format/device flow TBD - technical design |
| Object/file storage | Damage photos, inspection/checklists, exported report artifacts. | Private access, signed/short-lived access, encryption, size/type limits, retention/legal hold. | Storage provider/policy TBD |
| Monitoring/log platform | Technical logs, metrics, alerts, security incidents. | Structured log ingestion, severity alerts, masking, access control and availability monitoring. | Tool TBD - NFR-LOG-01/OI-17/OI-20 |
| Backup/DR | Production backup, recovery and restore drill. | Encrypted backup, retention, restore evidence, target RPO <=1h/RTO <=4h for production. PKL validates staging/restore drill. | Provider/frequency TBD - OI-18 |

# 3. Payment Gateway adapter

Webhook handling (PROPOSED - menunggu review Backend/Finance; keputusan bisnis terkait telah Disetujui Project Owner (Ari) 4 Des 2026): buffer raw request body utuh dan gunakan canonicalization sesuai skema provider untuk verifikasi signature; terapkan prinsip "verify before parse" - signature diverifikasi pada raw body sebelum JSON diparse atau diproses lebih lanjut. Terapkan body size limit numerik (nilai TBD, wajib direview) sebelum verifikasi. Enforce anti-replay dengan jendela numerik eksplisit (mis. N menit; nilai TBD) dan simpan provider timestamp + nonce/event id yang sudah diterima secara persisten untuk deduplication; tolak replay di luar jendela atau event id duplikat. Simpan event terverifikasi secara durable sebelum acknowledgement; handler state asynchron bersifat idempoten. Local development dengan sandbox webhook memerlukan public tunnel URL yang terkontrol; jangan pernah mengekspos database atau endpoint admin lokal melalui tunnel.

- HTTP acknowledgement contract (PROPOSED): kembalikan 2xx HANYA setelah event tersimpan durable (bukan setelah handler state selesai). Kembalikan 4xx eksplisit (mis. 400/401) pada signature invalid, body melebihi limit, atau replay di luar jendela/event id duplikat. Untuk event id yang sudah diterima/diproses, kembalikan respons idempoten yang sama (2xx, tanpa efek samping) agar provider tidak menganggap pengiriman gagal. Provider diharapkan retry pada 5xx/timeout dengan backoff, bukan pada 2xx. Status code final mengikuti kontrak provider setelah review.

- Local tunnel untuk webhook sandbox (PROPOSED): gunakan tool tunnel yang disetujui tim (mis. Cloudflare Tunnel / ngrok - pilihan final TBD melalui approval Backend + group owner) dan daftarkan URL-nya pada provider sandbox. Allowlist HANYA path webhook yang diperlukan; blokir semua path lain. Rotasi dan expiry URL wajib (URL tidak permanen; dicatat saat dibuat dan dicabut) dan tunnel dimatikan setelah sesi development. Dilarang mengekspos endpoint database, Admin, atau port internal apa pun melalui tunnel.

PROPOSED - menunggu review Backend/Finance/PO: evaluasi Midtrans dan Xendit sebagai kandidat, bukan keputusan vendor. Gunakan interface adapter internal agar domain payment tidak bergantung pada SDK/provider DTO. Selection checklist: sandbox, signed webhook, status inquiry, refund API, idempotency/safe dedupe, metode pembayaran, fee calculation, SLA, settlement timing, dan limits.

- Business modules must call an internal payment abstraction; they must not depend directly on vendor SDK types throughout the codebase.

- Persist an internal PaymentTransaction before/with gateway initiation according to the agreed atomic workflow; capture provider reference and idempotency correlation.

- Webhook endpoint verifies signature and event authenticity before processing; raw secrets/signatures must not be logged.

- Webhook and status inquiry feed a single idempotent payment-state handler. Provider callbacks may be duplicated, delayed or reordered.

- A browser redirect only returns the user to the frontend. It never directly changes Payment to SUCCESS or Order to CONFIRMED.

- Refund requests use idempotency; temporary failures retry; permanent rejection/retry exhausted escalates to authorized manual handling.

- Gateway Fee is calculated on amount actually processed by Gateway; Store Credit amount excluded. Fee is not returned and not Store Credit. Legal/provider validation for pass-through remains open.

# 4. Email and notification integration

- Assisted booking can finish while Customer account is PENDING_VERIFICATION; email carries verification and password setup link. Customer login remains blocked until verification.

- Internal invitation token is one-time and 5-minute validity according to SRS; resend invalidates previous token. Delivery and resend throttling need OI-14 review.

- Booking notification is sent to supplied Customer email even when account has not yet been verified.

- Email/WhatsApp event catalogue, priority, channel preference, retry/fallback, and schedule frequencies are in OI-15; WhatsApp is advanced Fase D scope per proposed priority.

- Do not include full secrets, reset token in logs, excessive PII, payment data or internal Audit Log evidence in message payloads.

## 4.1 Email development and delivery strategy

PROPOSED - mail catcher lokal untuk development dan CI; SMTP sandbox untuk staging; production provider remains TBD. Verification/password setup link expiry proposed 24h one-time/hash under OI-35; internal invitations retain their separate 5-minute rule from SRS.

## 4.2 Job Scheduler integration

PROPOSED: scheduler runner berjalan dalam NestJS API dengan tabel scheduled_jobs dan row locking agar aman di multi-instance. Tahap awal tidak menambah Redis/queue; queue merupakan alternatif Fase D. Jobs Fase A: dp_deadline_expiry, grace_expiry, payment_reconciliation, email_retry. Fase B: refund_retry, store_credit_expiry. Fase B/C: reminders H-24/H-2. Fase D: role_request_expiry.

# 5. Environment design - candidate

TOOLCHAIN/QA BASELINE - PROPOSED menunggu konfirmasi tim: Node.js Active LTS saat setup dengan versi eksak dipin dan dicatat; pnpm workspaces; Prisma version pinned; Docker Compose untuk PostgreSQL lokal; GitHub Actions lint/typecheck/test/build; protected main, PR required dan minimal satu approval. Staging memakai data sintetis, factory/seed reproducible, dan DB test terisolasi. Tidak ada vendor/toolchain yang dianggap final hanya dari rekomendasi ini.

PROPOSED - persyaratan pinning dan gate bukti (menunggu konfirmasi tim): runtime (Node.js) eksak, package manager, dan versi Prisma WAJIB dipin serta dicatat sebelum setup dianggap selesai. Gate bukti CI mensyaratkan pipeline hijau, protected main, dan Merge Request dengan minimal satu approval - ini adalah syarat yang harus dibuktikan, BUKAN kondisi yang dinyatakan sudah berlaku; status aktualnya masih NOT VERIFIED / menunggu konfirmasi (R-02/R-09).

| **Environment** | **Purpose** | **Data/secrets rule** | **Gate** |
| --- | --- | --- | --- |
| Local development | Individual developer/agent builds and tests API, landing page, dashboard. | Use local/dummy data; .env files ignored by Git; commit .env.example without secrets. | PROPOSED: Node.js active LTS (versi eksak dicatat saat setup), pnpm workspaces, Prisma version pinned, Docker Compose PostgreSQL; final confirmation team required. |
| CI test environment | Automated lint, typecheck, unit/integration tests and build. | Ephemeral DB/container or isolated test schema; no production secrets. | PROPOSED GitHub Actions: lint, typecheck, tests, build; runner/cache/service config menunggu team/group owner confirmation. |
| Staging | Integrated QA, Product Owner acceptance, provider sandbox, restore drill. | Synthetic test data; reproducible factories/seeds; isolated integration DB; provider sandbox; masked logs; staging domain. | QA/Test Lead sebagai owner wajib ditetapkan; deployment dan provider sandbox masih keputusan tim (TBD). |
| Production | Real customer/booking/payment data and published service. | Separate secrets, restricted access, backups, audit, monitoring; production targets apply. | Production launch only after operational/legal/security gates. |

PROPOSED - kepemilikan staging (menunggu konfirmasi tim): QA/Test Lead wajib ditunjuk sebagai owner environment QA/staging. Owner bertanggung jawab atas test plan, synthetic seeds/fixtures yang reproducible, isolated integration database, dan keputusan provider sandbox. Tanpa owner yang ditetapkan, staging tidak dianggap siap untuk acceptance (lihat R-10).

# 6. Deployment topology - not selected

| **NO VENDOR/TOPOLOGY ASSUMPTION**<br>SRS dan SAD belum menetapkan cloud, VPS, hosting platform, container orchestration, CDN, reverse proxy, number of instances, network segmentation, managed database or object storage provider. Pilihan berikut hanya perlu dievaluasi; jangan membuat deployment production assumption berdasarkan dokumen ini. |
| --- |

- Candidate application runtime: NestJS API and Next.js applications, monorepo. Whether landing page and dashboard are separate deployable Next.js apps is already the intended logical split; deployment placement is TBD.

- Candidate database: PostgreSQL managed or self-hosted; Prisma connection pooling and migration execution strategy require technical test.

- Candidate packaging: Docker Compose for local development may be useful but is not a confirmed requirement. Do not add infrastructure complexity without team approval.

- Production architecture must protect database, object storage, secrets, and administrative routes; network layout and ingress policy are TBD.

# 7. CI/CD and repository controls

| **Pipeline step** | **Required validation** | **Status** |
| --- | --- | --- |
| Install | Use lockfile and pinned runtime/package manager after selection; reproducible dependency install. | Tool versions TBD |
| Static quality | Lint, typecheck, formatting check if adopted. | CI policy proposed |
| Unit tests | Business rules/services; pure functions; state transition tests. | Required for quality; suite details TBD |
| Integration tests | PostgreSQL/Prisma transaction and API integration tests. | Required before merge of DB/API features |
| Build | API, landing page and dashboard build. | Required before merge |
| Security checks | Dependency scanning/secrets scan; security checks per NFR release policy. | Tool and threshold TBD |
| Deploy staging | Manual/controlled staging deploy after merge. | Trigger/runner TBD |
| Production release | Approval, backup/release validation, smoke test, rollback plan. | Release policy TBD; pre-launch gate |
| Pin versions | Runtime (Node.js) exact version, package manager, and Prisma versions pinned and recorded in lockfile/docs before setup is accepted. | Tool versions TBD - required |

CATATAN GATE BUKTI: baris-baris di atas adalah target yang diusulkan, bukan bukti bahwa pipeline berjalan. Sebelum gate dianggap terpenuhi, tim wajib melampirkan bukti pipeline hijau, protected main aktif, dan Merge Request dengan minimal satu approval (lihat R-09). Runtime, package manager, dan versi Prisma yang dipin dicatat di §5.

# 8. Secret and data handling

- Never commit .env with actual keys, passwords, webhook secrets, DB connection strings or signing material.

- Use least-privilege service credentials per environment and rotate/revoke when exposed.

- Mask sensitive values in application logs, CI output, error responses and support exports.

- Production and staging credentials must be separated. Sandbox Gateway credentials cannot be reused in production.

- Use separate database instances/schemas or isolated DBs for local, CI, staging and production; exact strategy TBD.

# 9. Observability, backup and recovery

| **Area** | **Target/requirement from SRS** | **Implementation detail to decide** |
| --- | --- | --- |
| Technical logs | Structured centralized logs; severity DEBUG/INFO/WARNING/ERROR/CRITICAL; sensitive data masking and access control. Skema minimum mengikuti SAD §8: timestamp, level, correlationId, actor, action, target, redactionState. | Wajib ada test propagasi correlationId (request -> job -> audit -> log) dan test masking data sensitif; tool, retention dan alert routing - OI-21/OI-20. |
| Production uptime | 99.5%, with planned maintenance announced/excluded. | Measurement window, probes, SLO calculation - OI-20. |
| Recovery | Production RPO <=1 hour; RTO <=4 hours. | Backup schedule, PITR, off-site, retention, encryption and restore evidence - OI-18. |
| Staging validation | PKL validates targets in staging and with restore drill. | Test data size, restore drill scenario and sign-off evidence. |
| Security incident | Audit integrity failure creates incident; preserve evidence and suspend dependent critical operation until investigation/re-verification/approval. | Runbook, alert owner and independent approval - OI-17. |

# 10. Open Items

| **ID** | **Detail** | **Owner** |
| --- | --- | --- |
| OI-03/04 | Payment Gateway provider, fee pass-through legal/provider validation, methods, SLA. | Backend + Finance + PO/Legal |
| OI-14/15 | Email/WhatsApp providers, link limits, event catalogue, templates, retries. | Security + Backend + Frontend + PO |
| OI-17/18/20/21 | Audit integrity, backup/DR, monitoring/uptime, retention/legal hold. | Security + Infra + Operations + Legal |
| OI-22 | Indonesian legal compliance mapping and breach notification deadlines. | Legal |
| OI-24 | Landing page assets/CMS/SEO/public inquiry. | Product + Frontend |
| OI-09 | Timezone storage and serialization policy. | Backend + PO |
| OI-25/26 | API standards, transactions, locking, idempotency. | Backend + Frontend + QA |
| OI-33 | Gateway Fee attribution per Child Booking / fee_share and principal net pool. **Ditutup — Disetujui Project Owner (Ari) 4 Des 2026** (PAY-01; gross-to-net approved). | PO + Finance |
| OI-34 | MFA scope for SUPER_ADMIN/MANAGER and critical permission step-up. | PO + Security |
| OI-35 | Verification/password setup token expiry; proposed 24h one-time hash. | Security + Backend |
| OI-36 | Operating hours no-cross-midnight proposal. | PO + Manager + Backend |
| OI-37 | Public endpoint rate limit numeric thresholds. | Backend + Security |
| OI-38 | Physical table naming for operational sessions vs authentication sessions; DDD proposes auth_sessions. | Backend |
| OI-39 | Partial DP pool treatment before aggregate DP is fulfilled. **Ditutup — Disetujui Project Owner (Ari) 4 Des 2026.** | PO + Finance + Backend |
| OI-40 | Store Credit application timing relative to Gateway quote/initiation. **Ditutup — Disetujui Project Owner (Ari) 4 Des 2026** (PAY-06/API-15; Store Credit Fase B saja). | PO + Finance + Backend |

Catatan: OI-33, OI-39, dan OI-40 (termasuk PAY-01/PAY-06) telah Disetujui Project Owner (Ari) 4 Des 2026 dan dianggap ditutup. Provider selection OI-03/OI-04, email provider OI-14/OI-15, serta konfirmasi CI/toolchain dan numerik threshold tetap menjadi technical gate yang menunggu review tim. Persetujuan bisnis tidak mengubah status R-01..R-10 yang bersifat evidence-based.

| **DEPLOYMENT GATE**<br>Coding Fase A dapat berjalan dengan local development dan automated test environment setelah toolchain, repository path, database setup, secrets sample, migration strategy, and sandbox integration constraints are agreed. Production deployment is not part of the initial coding gate. |
| --- |

