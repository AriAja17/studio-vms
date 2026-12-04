> Header: VMS | RBAC PERMISSION MATRIX | CANDIDATE 0.2
> Footer: Dokumen desain kandidat - belum disetujui / belum menjadi baseline | 3 Desember 2026

**STUDIO VENUE<br>MANAGEMENT SYSTEM**

**RBAC PERMISSION MATRIX**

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
| 0.2 Candidate | 3 Desember 2026 | v0.2: critical permission mapping canonicalized to SRS, atomic permission slugs, missing permission families/actions, default Fase A role assignment proposals. | Candidate for Technical Review |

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

# 1. Tujuan dan batas

Dokumen ini memetakan sumber kewenangan dan kandidat permission untuk endpoint/action VMS. SRS menetapkan model RBAC permission-based, multiple roles, additive effective permissions, role-only grants, restricted delegation, dan larangan deny override. Daftar permission detail dan boundary Manager/Staff Disetujui Project Owner (Ari) 4 Des 2026 (OI-12/SEC-05, OI-13 sebagai seed basis role default); kode role:read, permission:read, payment:initiate, account:read, dan notification:* adalah kode approved, bukan PROPOSED menunggu PO. Pemetaan endpoint ke permission tetap pekerjaan teknis Backend/QA; bukan grant final.

# 2. Aturan model RBAC yang telah dikonfirmasi

- Built-in roles: SUPER_ADMIN, MANAGER, STAFF, CUSTOMER; role bawaan tidak boleh dihapus, permission dapat dikonfigurasi.

- Satu User dapat memiliki lebih dari satu Role; effective permissions adalah union/additive semua Role yang diberikan; tidak ada deny override.

- Permission hanya diberikan melalui Role; tidak ada direct grant ke User.

- Role delegation dibatasi: pengguna tidak dapat memberi Role dengan effective permissions melebihi kewenangannya sendiri.

- Perubahan Role/Permission berlaku segera; permission cache harus di-invalidate; JWT bukan satu-satunya sumber kebenaran.

- Last administrator protection wajib. Deactivation internal dan Customer ditentukan RBAC permission; Customer self-reactivation atau Manager reactivation mengikuti siapa yang menonaktifkan.

- Fase A-C: perubahan Critical Permission hanya oleh Super Admin secara langsung, wajib Audit Log, tanpa approval. FR-RBAC-08 s.d. 16 menggantikan aturan sementara ketika tersedia.

# 3. Cara membaca permission

| **Atribut** | **Makna** |
| --- | --- |
| Resource | Objek domain yang diakses, misalnya studio, equipment, booking, payment. |
| Action | Aksi terhadap resource, misalnya read, create, update, cancel, approve, export. |
| Scope | Batas data: own, assigned/operational, business-wide, atau system-wide. Exact scope perlu review. |
| Critical flag | Menandai permission yang perubahan efektifnya memerlukan critical control; daftar kritis final OI-12. |
| Role assignment | Permission diberikan ke Role, kemudian Role ditugaskan ke User. |
| Effective access | Gabungan permission dari semua Role yang dimiliki User; ownership/tenant/data-scope checks tetap diperlukan. |

# 4. Matriks tanggung jawab per aktor - baseline bisnis

| **Area / aktivitas** | **Customer** | **Staff** | **Manager** | **Super Admin** |
| --- | --- | --- | --- | --- |
| Public studio catalog | Read public | Read public | Read/manage bila permission | System-level, bila permission |
| Self-service booking | Create own; read own | Assisted create sesuai permission | Assisted create sesuai permission | Tidak otomatis operasional |
| Assisted Customer account | N/A | Create bila permission | Create bila permission | System support bila diperlukan |
| Studio profile/rate/hours/facilities | Read public | Tidak default | Business configuration sesuai permission | Global support sesuai permission |
| Global equipment stock/rates/blocks | Read selectable public view | Operational report/condition; edit hanya bila diberi permission | Manage configuration/blocking sesuai permission | System support sesuai permission |
| Check-in/handover/return/checkout | Submit request / own booking | Operational primary actor sesuai permission | Can execute if permission | Not default daily operator |
| Damage/dispute/compensation | Submit/respond/pay own | Initial evidence/record | Final decision where permission | Not default dispute operator |
| Payment/DP settings | Pay own obligations | No default config | Business config per permission | System configuration per permission |
| Role/permission admin | No default | No default | Only if permission/approval allows | Critical changes direct in Fase A-C; audit required |
| Reports | Own/customer-limited if any | Operational reports by permission | Business reports by permission | System oversight if permission |

| **ROLE TITLE BUKAN OTORISASI**<br>Tabel ini menunjukkan tanggung jawab business-level dan default expectation, bukan grant otomatis. Authorization selalu berasal dari effective permission + data ownership/scope checks. Exact built-in role permission assignments follow the approved default role boundaries (OI-12/OI-13 Disetujui Project Owner (Ari) 4 Des 2026) as seed basis, applied through effective permission + ownership/scope checks; not automatic grants. |
| --- |

# 5. Kandidat permission catalogue

Kode pada tabel ini Disetujui Project Owner (Ari) 4 Des 2026 (OI-12/SEC-05; OI-13 default role boundaries sebagai seed basis) - bukan PROPOSED menunggu PO dan bukan grant final; grant tetap melalui Role + ownership/scope checks. Kolom "Nama kritis SRS" mempertahankan enam nama canonical FR-RBAC-07 apa adanya dan tidak diubah.

| **Permission code kandidat** | **Aksi** | **Scope / rule** | **Criticality** | Nama kritis SRS |
| --- | --- | --- | --- | --- |
| public:studio:read | Read public studio information | Public | Non-critical |   |
| customer:account:create-assisted | Create Customer account as part of assisted booking | Staff/Manager only if granted | Sensitive |   |
| account:read-own | Read own Customer account/profile | Own account | Non-critical |   |
| user:deactivate | Deactivate account | Target scope by authority | Critical | user:deactivate |
| user:reactivate | Reactivate Customer/internal account | Authority depends on deactivation initiator | Critical | user:reactivate |
| studio:read | Read internal studio detail | Operational/business scope | Non-critical |   |
| studio:create | Create studio profile | Business scope | Non-critical |   |
| studio:hours:manage | Manage operating hours/granularity | Business scope | Sensitive |   |
| studio:block:create | Create studio block | Business scope; conflict review | Sensitive |   |
| studio:facility:manage | Manage built-in facilities | Business scope | Sensitive |   |
| equipment:read | Read internal permission-scoped equipment catalog/quantity (resolves GET /equipment for internal actors) | Business scope; internal view only with permission | Non-critical |   |
| equipment:block:manage | Block global equipment after conflict resolution | Business scope | Sensitive |   |
| booking:create:assisted | Create assisted booking | Operational scope/customer link | Sensitive |   |
| booking:read-own | Read own bookings | Customer ownership | Non-critical |   |
| booking:read-operational | Read assigned/operational bookings | Staff operational scope | Non-critical |   |
| booking:cancel:own | Cancel own Child Booking/Order | Customer ownership and policy guards | Non-critical |   |
| booking:cancel:manage | Manage/approve cancellation exceptions | Exact authority OI-13 | Sensitive |   |
| booking:reschedule:own | Reschedule own Child Booking | Customer ownership + cutoff + one-time rule | Non-critical |   |
| booking:reschedule:approve | Approve under-24h reschedule | Manager permission | Sensitive |   |
| payment:read-own | Read own payment data | Customer ownership | Sensitive |   |
| payment:refund:manage | Manage/escalate refund | Exact boundary OI-13 | Sensitive |   |
| payment:dp-config:manage | Manage DP fixed/percentage config | Manager business permission | Sensitive |   |
| store-credit:read-own | Read own Store Credit grants/ledger | Customer ownership | Sensitive |   |
| store-credit:adjust | Correct/reverse Store Credit | Finance/Manager boundary TBD | Sensitive |   |
| operations:checkin:validate | Validate QR/identity/booking/payment | Staff operational | Non-critical |   |
| operations:equipment-handover | Record equipment issue/return | Staff operational | Non-critical |   |
| operations:damage:record | Record damage evidence | Staff operational | Non-critical |   |
| operations:dispute:decide | Finalize dispute/compensation decision | Manager/authorized role | Sensitive |   |
| operations:checkout:complete | Complete checkout after strict settlement | Staff/Manager per OI-13 | Sensitive |   |
| reports:read:operational | Read operational reports | Operational scope | Sensitive |   |
| audit:read | Read Audit Log | Dedicated permission; access itself audited | Sensitive |   |
| role:manage | Create/update/archive/restore Custom Roles | Restricted delegation | Critical | role:manage |
| permission:manage | Change critical permission set | Super Admin direct in Fase A-C; approval workflow after FR-RBAC-08..16 | Critical | permission:manage |
| rbac:request:approve | Approve critical permission request | Eligible approver Role configured; Fase D | Sensitive |   |
| role:rollback | Rollback role version | Only via Role assignment; Critical Permission | Critical | role:rollback |
| system:security-incident:manage | Investigate/restore security incident | Authorized independent separation of duties | Sensitive |   |
| studio:update | Update studio profile, rates and configuration | Business scope | Sensitive |   |
| studio:block:resolve | Resolve conflicts before block activation | Business scope | Sensitive |   |
| equipment:manage | Manage global equipment catalog and quantities | Business scope | Sensitive |   |
| payment:read-business | Read business payment data | Business/Finance scope | Sensitive |   |
| reports:read:financial | Read financial reports | Finance/business scope | Sensitive |   |
| audit:export | Export Audit Log | Dedicated permission; access itself audited | Sensitive |   |
| user:assign-role | Assign/revoke roles for user subject to restricted delegation | Delegation cannot exceed actor effective authority | Critical | user:assign_role |
| customer:lookup | Lookup Customer for assisted booking using normalized email | Assisted booking only; return minimum fields; do not disclose sensitive account state | Sensitive |   |
| account:invite | Create internal invitation | Permission scope per role governance | Sensitive |   |
| account:invite:resend | Resend/rotate internal invitation token | Permission scope per role governance | Sensitive |   |
| store-credit:apply | Apply Store Credit to eligible Order | Owner + FEFO + idempotency | Sensitive |   |
| operations:overtime:decide | Approve/reject overtime request | Operational scope; authorized Staff/Manager by OI-13 | Sensitive |   |
| operations:noshow:mark | Mark Child Booking NO_SHOW | Staff confirmation; reason/history | Sensitive |   |
| payment:dp-config:read | Read DP configuration | Manager/System scope based on permission | Non-critical |   |
| order:create | Create/submit Order | Customer own or assisted actor with permission | Sensitive |   |
| order:read-own | Read own Order | Customer ownership | Non-critical |   |
| order:read-business | Read business Order | Staff/Manager scope | Sensitive |   |
| availability:check | Check availability | Public-safe response; rate limited | Non-critical |   |
| refund:read | Read refund status | Owner/Finance scope | Sensitive |   |
| refund:manage | Manage/manual resolve refund | Finance/Manager authority OI-13 | Sensitive |   |
| role:read | Read role list, archive status and role version history | Business/system scope by granted permission | Non-critical |   |
| permission:read | Read permission catalogue and effective-permission explanation | Business/system scope by granted permission; read-only, not a direct grant | Non-critical |   |
| payment:initiate | Initiate/accept payment including reception full-balance collection (FR-PAY-07) and compensation payment | Owner for own Order; Staff reception scope with permission; provider acceptance authoritative | Sensitive |   |
| payment:quote | Quote gateway fee for selected method and principal amount | Owner/authorized actor; quote expiry and stale-fee 409 guard | Non-critical |   |
| notification:read | Read in-app notification center and mark own notification read/archived | Owner only; no cross-user notification access | Non-critical |   |
| account:read | Read internal account list/profile | Business scope by granted permission; data-scope filtered | Non-critical |   |
| equipment:read-public | Public-safe selectable subset of equipment catalog for GET /equipment | Public subset only; no sensitive stock cost/quantity disclosure; internal view uses equipment:read | Non-critical |   |

Semua delapan baris di atas (role:read, permission:read, payment:initiate, payment:quote, notification:read, account:read, equipment:read-public, dan resolusi equipment:read) Disetujui Project Owner (Ari) 4 Des 2026 (OI-12/SEC-05); bukan PROPOSED menunggu PO dan bukan grant final.

Pemisah kode kandidat dinormalkan menjadi hyphen di seluruh tabel (mis. `user:assign-role`). Kolom "Nama kritis SRS" sengaja tidak dinormalkan: enam nama canonical FR-RBAC-07 tetap `role:manage`, `permission:manage`, `user:assign_role`, `user:deactivate`, `user:reactivate`, `role:rollback` persis seperti sumber normatif. Bundle yang disengaja: `role:manage` mencakup create/update/archive/restore Custom Role dan `permission:manage` mencakup perubahan permission kritis; kode yang lebih halus (mis. role:create, role:archive, role:restore, permission:read terpisah) mungkin diperlukan pada Fase D sebagai pekerjaan teknis Backend/QA; OI-12/OI-13 Disetujui Project Owner (Ari) 4 Des 2026. API Spec v0.2 §4 memetakan endpoint ke kode-kode ini (approved; technical mapping).

# 6. Fase A-C: temporary critical permission handling

RISIKO DITERIMA SEMENTARA - 1.271 Disetujui Project Owner (Ari) 4 Des 2026: MFA untuk akun SUPER_ADMIN/MANAGER serta step-up authentication untuk perubahan permission kritis ditempatkan pada Fase D melalui NFR-SEC-01a. Selama Fase A-C, kontrol akun mengandalkan password policy, brute-force protection, dan Audit Log. Risiko akses akun tanpa MFA harus dicatat dan ditinjau; perubahan permission kritis tetap mengikuti aturan sementara 1.263.

| **Condition** | **Required action** | **Forbidden behavior** |
| --- | --- | --- |
| Advanced approval workflow not yet implemented (FR-RBAC-08..16 unavailable). | Only Super Admin may make critical permission changes directly; record in Audit Log; apply immediate cache invalidation and last-admin protection. | No Staff/Manager direct critical permission change; do not simulate an approval request flow. |
| FR-RBAC-08..16 implemented and accepted. | Advanced approval workflow replaces temporary rule entirely; approver Roles/count, expiry, rejection, revision, cancellation, impact preview and atomic execution follow SRS. | Do not keep the temporary direct-only rule in parallel for the same critical changes. |

# 7. Mapping permission ke API domain

| **API group** | **Permission family kandidat** | **Additional guard** |
| --- | --- | --- |
| Auth/account | account:* | Verification status, account state, owner checks, safe token use. |
| Studio/equipment | studio:*; equipment:* | Manager config scope, block conflicts, global quantity inventory. |
| Availability/booking/order | availability:*; booking:*; order:* | Customer own vs assisted actor; server-side same availability validation. |
| Payment/credit/refund | payment:*; store-credit:*; refund:* | Ownership, idempotency, exact money, verified Gateway status. |
| Operations | operations:* | Assigned booking/venue scope, staff validation, strict settlement. |
| Reports | reports:* | Role-specific scope and PII/financial masking. |
| Audit/security | audit:*; system:security-incident:* | Audit read/export itself audited; separation of duties. |
| RBAC | rbac:* | Restricted delegation, critical permission handling, cache invalidation. |

# 8. Middleware/guard evaluation sequence

1. Authenticate principal and resolve active account/session.

1. Load effective Roles and Permissions from authoritative source/cache; honor immediate invalidation.

1. Check endpoint/action permission on server.

1. Check ownership/data scope (e.g., Customer can access own Order only).

1. Check business state/guards (availability, cancellation cutoff, role delegation, strict settlement).

1. Perform transaction and append required Audit Log/Status History; return only authorized fields.

# 9. Open Items and decisions needed

| **ID** | **Need** | **Owner** |
| --- | --- | --- |
| OI-12 | Disetujui Project Owner (Ari) 4 Des 2026 (SEC-05): complete permission catalogue, critical permission list/extensibility, effective role matrix, approver roles/count approved; endpoint-to-permission mapping is technical work with Backend/QA owners. | Security + Product Owner (approved) |
| OI-13 | Disetujui Project Owner (Ari) 4 Des 2026: Manager/Staff operational boundaries for edit/cancel booking, refunds, override, exceptions approved as default role boundaries/seed basis. | Product Owner + Operations (approved) |
| OI-17 | Audit integrity algorithm/key custody/access and incident process. | Security Architecture |
| OI-21 | Data/log retention and legal hold policy. | Legal + Product Owner |

OI-12 dan OI-13 Disetujui Project Owner (Ari) 4 Des 2026; 1.267-1.274 Disetujui Project Owner (Ari) 4 Des 2026. Cross-reference: API Specification v0.2 §4 memetakan endpoint ke permission code pada matriks §5 (lihat tabel "Endpoint → permission code mapping" di API Spec) sebagai pekerjaan teknis Backend/QA, bukan menunggu persetujuan PO. Kode approved bukan grant final; ownership/scope guard tetap wajib server-side.

| **IMPLEMENTATION GATE**<br>Permission seed data dan route guards menggunakan permission granularity yang Disetujui Project Owner (Ari) 4 Des 2026 (OI-12/SEC-05, OI-13) sebagai seed basis Fase A; aturan critical permission sementara 1.263 tetap berlaku. Endpoint-to-permission mapping tetap pekerjaan teknis Backend/QA, bukan gate persetujuan PO. |
| --- |

# Penugasan default per role untuk Fase A - Disetujui Project Owner (Ari) 4 Des 2026 (OI-12/OI-13) sebagai seed basis

| Role | Default responsibility (approved seed basis) | Guard / catatan |
| --- | --- | --- |
| Manager | Mengelola studio, equipment, resource blocks, DP configuration, assisted booking, dan laporan operasional. | Permission-based; tidak otomatis mewarisi semua hak bisnis. OI-12/OI-13 Disetujui Project Owner (Ari) 4 Des 2026 (seed basis). |
| Staff | Assisted booking dan operasi harian: check-in, equipment handover/return, inspeksi, overtime sesuai permission. | Permission-based dan scope operasional. |
| Customer | Hanya membaca/mengubah data milik sendiri dan melakukan self-service booking/payment/request sesuai SRS. | Owner scoping wajib server-side. |
| Super Admin | Administrasi RBAC dan sistem; perubahan critical permission langsung Fase A-C dan wajib Audit Log sesuai 1.263. | Sementara; FR-RBAC-08..16 menggantikan direct-only rule ketika tersedia. |

Disetujui Project Owner (Ari) 4 Des 2026 (OI-12/SEC-05, OI-13) sebagai seed basis; technical detail tetap review Backend/QA. SRS FR-RBAC-07 canonical critical names: role:manage, permission:manage, user:assign_role, user:deactivate, user:reactivate, role:rollback. Kolom Nama kritis SRS menghubungkan slug implementasi ke nama canonical tanpa mengubah sumber normatif.
