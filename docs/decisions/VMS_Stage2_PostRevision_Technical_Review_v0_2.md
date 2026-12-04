# VMS STAGE 2 — POST-REVISION TECHNICAL REVIEW (v0.2)

**Tanggal:** 3 Desember 2026
**Jenis:** Documentation review and readiness assessment — READ-ONLY
**Status laporan:** Dikirim untuk ditinjau dan disetujui project owner. Tidak ada dokumen, kode, migrasi, dependency, atau environment yang diubah.

**Amandemen 4 Desember 2026 (status R-05/R-06):** persetujuan tim dikonfirmasi kepada Project Owner pada 2026-12-04; R-05 dan R-06 menjadi **PASS / APPROVED — Team Review Complete** (§14). Temuan dan penilaian 3 Desember 2026 di bawah tetap dipertahankan sebagai catatan historis. Formal signatures tidak diperlukan; Open Items dan status R lain tidak diubah. Bukti: `docs/decisions/VMS_R05_R06_Team_Review_Pack_v0_1.md` §9.

**Catatan input:** File `VMS_Stage2_Technical_Documentation_Markdown_v0_2.zip` tidak ditemukan di workspace. Yang tersedia adalah folder hasil ekstraksi `VMS_Stage2_Technical_Documentation_Markdown_v0_2/` (16 file Markdown + `conversion_manifest.json`). Itu yang dipakai sebagai material review utama. Workspace juga **tidak memuat source code, `package.json`, `pnpm-workspace.yaml`, `.github/workflows/spike.yml`, `schema.prisma`, atau file `.sql`** — hanya dokumentasi. Fakta ini dipakai dalam penilaian R-01 s.d. R-10.

---

## 1. Executive Summary

Paket v0.2 adalah revisi substansial dan jujur: seluruh dokumen secara konsisten menyatakan **CANDIDATE / belum disetujui / belum baselined**, tidak memberi izin coding, dan mempertahankan SRS v1.4 sebagai sumber normatif. Sebagian besar temuan sebelumnya kini memiliki desain tertulis.

Namun review ini menemukan:

- **9 dari 32 temuan sebelumnya RESOLVED**, **23 PARTIALLY RESOLVED**, tidak ada yang REGRESSION atau NOT VERIFIABLE.
- **65 temuan baru**: **2 Critical**, **14 High**, **34 Medium**, **15 Low**.
- Dua temuan Critical:
  1. **PAY-01** — rumus Store Credit pembatalan memotong Gateway Fee **dua kali**; kontradiksi terjadi di dalam SRS, di dalam DDD, dan lintas SRS↔DDD↔State Model.
  2. **DB-09** — constraint anti-double-booking hanya dirancang per tabel; overlap antara **resource_holds** dan **child_bookings** yang sudah confirmed tidak terjangkau.
- Status keputusan **1.267–1.274 masih USULAN** dan tidak ada kolom jawaban PO yang terisi di lembar Stage 2. Meski demikian, teks usulan telah "bocor" ke dalam BR/FR/AC normatif dan ke baris berlabel `DIKONFIRMASI PO` (RT-001…RT-007).
- **R-01 s.d. R-10 tidak ada yang PASS**: 4 BLOCKED, 3 NOT VERIFIED, 3 PROPOSED — TEAM CONFIRMATION REQUIRED. Status ini **tidak boleh dinaikkan** hanya karena dokumen berisi usulan.
- **Coding gate tetap tertutup.**

Rekomendasi utama: selesaikan PAY-01 dan DB-09, kunci status 1.267–1.274 melalui PO, jalankan spike konkurensi PostgreSQL/Prisma, dan kunci kontrak API + katalog permission sebelum siapa pun mulai implementasi.

---

## 2. Overall Documentation Quality

**Kekuatan**
- Hierarki sumber dinyatakan eksplisit dan berulang: SRS v1.4 normatif; Overview v1.5 ringkasan; dokumen teknis v0.2 = kandidat yang harus direview (`README_VMS_Stage2_v0_2.md` L24–L26; Register L41; setiap dokumen desain mengulang kalimat yang sama).
- Semua dokumen mencantumkan status `CANDIDATE ... BELUM DISETUJUI / BELUM BASELINED`; hampir semua menyatakan coding belum dimulai (`README_VMS` L6/L79/L89; Register L82/L89; TIP L57/L153; Handoff L24/L48).
- Bukti jawaban PO Stage 1 disimpan read-only dengan hash SHA-256 tercatat (`README_VMS` L81–L83).
- Konversi DOCX→Markdown terdokumentasi di `conversion_manifest.json` dengan statistik paragraf/tabel/karakter per dokumen.
- Cakupan topik luas dan saling merujuk: SRS, Overview, SAD, DDD, State Model, API, RBAC, Integration, Implementation Plan, Register.

**Kelemahan struktural**
- **Status leakage:** teks USULAN 1.267–1.274 ditulis langsung di tabel BR/FR/AC normatif; beberapa FR ditutup dengan `Status: dikonfirmasi Product Owner` (SRS L476–L478), dan baris `DIKONFIRMASI PO` 1.259 merujuk AC-26 yang berlabel USULAN 1.267 (SRS L1269 vs L1133).
- **Versi/usulan basi:** Register §1 masih menyebut "dokumen desain v0.1" (L55); Handoff read-only masih memakai SRS v1.3/Overview v1.4/desain v0.1/Plan v0.1 tanpa label "superseded"; API Spec §9 merujuk RBAC Matrix **v0.1** (L209).
- **Duplikasi authority:** `README_Source_Content.md` dan `README_VMS_Stage2_v0_2.md` byte-identik (SHA-256 `19538A9F…`), hanya satu yang ditautkan dari index.
- `conversion_manifest.json` tidak memiliki entri untuk handoff TXT.
- Tidak ada regenerasi FR/NFR count resmi; klaim "telah terintegrasi dan dipetakan" (SRS L1224) tidak dapat diverifikasi terhadap angka baseline.

**Kesimpulan kualitas:** dokumentasi sangat baik sebagai *candidate review pack*, tetapi **belum layak dijadikan baseline** sampai statususulan dipisah secara struktural dan dua temuan Critical diselesaikan.

---

## 3. Requirements and Traceability Review

### 3.1 Versi & status
| Dokumen | Versi | Status (kutipan) |
|---|---|---|
| SRS | `1.4 Candidate` (L12) | `CANDIDATE FOR REVIEW - BELUM DISETUJUI / BELUM BASELINED` (L14); variasi `CANDIDATE FOR CROSS-TEAM REVIEW` (L22, L1240) |
| Overview | `1.5 • 3 Desember 2026` (L18) | merujuk SRS v1.4 Candidate;自身 `belum disetujui/belum baselined` (L678) |
| Register | `0.2 Candidate` (L12) | `CANDIDATE FOR TECHNICAL REVIEW - BELUM DISETUJUI / BELUM BASELINED` (L14) |
| SAD | `0.2 Candidate` (L14) | `CANDIDATE FOR REVIEW` (L16) — beda terminology |
| DDD/API/SM/RBAC/Integration/TIP | `0.2 Candidate` | `CANDIDATE FOR TECHNICAL REVIEW` |
| Handoff (read-only) | v0.1 | historis, tidak diberi label superseded |

Tidak ada dokumen yang menyatakan SRS atau Stage 1/2 telah disetujui. Tabel approval semua placeholder `[Belum disetujui]` (SRS L1249; Overview L561–L564; SAD L309).

### 3.2 Keputusan 1.254–1.274
- **DIKONFIRMASI PO (10):** 1.254–1.259, 1.263–1.266. Makna masih utuh di SRS §12.4 dan lembar jawaban Stage 1.
- **EDITORIAL/FINAL (2):** 1.260, 1.262 (tanpa baris jawaban PO).
- **USULAN (9):** 1.261, 1.267–1.274. Lembar `VMS_Pertanyaan_Mentor_Stage2.md` memiliki 13 baris dengan kolom **Jawaban Product Owner kosong semua**.

Penyesuaian makna yang Terjadi pada keputusan terkonfirmasi:
- 1.255/1.265 (>=24h = semua pembayaran dikurangi Gateway Fee) didefinisikan ulang oleh usulan 1.268 menjadi `principal teralokasi − fee_share` (SRS L202; Overview L312/L314) → **RT-010/PAY-01**.
- 1.258 (contoh nilai 1/15/30/60) dipersempit oleh 1.274 menjadi himpunan tertutup `{1,15,30,60}`; FR-STU-02 malah berujung `Status: dikonfirmasi Product Owner` → **RT-005**.
- 1.259 (alokasi proporsional) baris konfirmasinya merujuk AC-26 yang berlabel USULAN 1.267 → **RT-003**.
- Aturan "tidak ada konfirmasi parsial" tampil sebagai BR normatif di SRS L185 sekaligus sebagai USULAN 1.267 → **RT-004**; API L124 juga tanpa penanda → **RT-009**.
- OI-32 (pajak & service fee dikecualikan) ditutup berdasarkan baris jawaban PO yang **terpotong** → **RT-006**.
- SAD AD-05 berlabel `PO confirmed` tapi memuat 1.267 → **RT-008**; Overview L523 menyatakan "aturan alokasi payment pool telah dikonfirmasi PO" → **RT-002**.

### 3.3 Open Items
SRS §10 memuat **OI-01 s.d. OI-40** lengkap dengan owner. OI-33–OI-40 masih OPEN dan diulang di §12.4 (L1292–L1299), Register, README, DDD, State Model, API, Integration, dan TIP. Lembar konfirmasi PO Stage 2 hanya memuat **OI-33 s.d. OI-37**; **OI-38, OI-39, OI-40 tidak memiliki baris jawaban PO** padahal OI-39/OI-40 mensyaratkan keputusan PO+Finance+Backend → **RT-011**. SRS §12.4 baris OI-38 menghilangkan owner yang ada di §10 → minor.

### 3.4 FR/NFR counts
Tidak ada dokumen yang menyebut angka jumlah FR/NFR. Hitungan dari SRS:
- **114 FR** (termasuk `FR-BKG-01a`), **32 NFR** (termasuk `NFR-SEC-01a`), **48 BR**, **26 AC**, **40 OI**.
- Tidak ada FR orphan di 10 dokumen teknis.
- Klaim kelengkapan traceability (SRS L1224/L1232) tidak dapat diverifikasi tanpa daftar/register angka → **RT-019**.

### 3.5 Fase A–D
SRS §10 (L1139), Overview §13 (L493–L495), dan TIP §3 (L76–L79) **konsisten** pada inti: A = auth dasar, RBAC 01–07, studio/equipment/availability/booking/order, DP sandbox, landing page, timely initiation + grace + late-success detection (1.270); B = Store Credit, cancellation, reschedule, auto-refund/retry; C = operasional hari-H; D = RBAC 08–24, MFA, notifikasi lanjutan, laporan, hash-chain, hardening. Semua melabel sebagai **USULAN 1.261**, bukan perubahan scope.

Inkonsistensi:
- Overview §7.2 L250–L251 menulis `principal refund diajukan otomatis` / `Refund memakai retry idempotent` tanpa fase, padahal SRS FR-PAY-05 L594 dan Overview §13 sendiri menaruh auto-refund di Fase B → **RT-001**.
- TIP menambah A3a (audit minimum) dan A7a (scheduler) ke Fase A; itu teknis PROPOSED K7/K8, bukan perubahan bisnis.
- Ringkasan SRS §10 menghilangkan frasa "grace 15 menit" yang ada di Overview/TIP; ringkasan Fase D tidak menyebut penetration testing yang ada di SRS NFR-SEC-03.

### 3.6 Hierarki sumber & izin coding
Aturan hierarki dan larangan mengubah business rule dari desain teknis **ditegakkan dengan baik** di level teks. Pelanggarannya bersifat struktural (lihat 3.2). Semua dokumen relevan menyatakan coding belum dimulai; TIP L55/L57 memberi izin AI Agent **hanya setelah review**, bukan approval.

---

## 4. Previous Findings Recheck

Klasifikasi: RESOLVED / PARTIALLY RESOLVED / OPEN / REGRESSION / NOT VERIFIABLE. Karena v0.1 dan teks asli temuan tidak ada di workspace, REGRESSION tidak dapat dibuktikan; klasifikasi didasarkan pada label + bukti v0.2.

| ID | Topik | Klasifikasi | Bukti v0.2 (singkat) |
|---|---|---|---|
| DB-01 | DP vs alokasi proporsional | PARTIALLY RESOLVED | SRS BR-PAY-03 L185: alokasi DP langsung, proporsional hanya ABOVE_DP; DDD L78/L121; masih USULAN 1.267 + OI-39 |
| DB-02 | Atribusi Gateway Fee | PARTIALLY RESOLVED | SRS BR-CAN-02 L202; DDD L65/L121: `fee_share`; OI-33 masih OPEN + konflik PAY-01 |
| DB-03 | Tabel token/session/idempotency/job | **RESOLVED** | DDD L144–L148: `one_time_tokens`, `internal_invitations`, `auth_sessions`, `idempotency_keys`, `scheduled_jobs` |
| DB-04 | Pencegahan double-booking | PARTIALLY RESOLVED | DDD L157/L181: `btree_gist`, `FOR UPDATE SKIP LOCKED`, "Run a concurrency spike"; masih PROPOSED + DB-09 |
| DB-05 | Kardinalitas Price Snapshot | **RESOLVED** | DDD L85: `ChildBooking 1—* PriceSnapshot 1—* PriceSnapshotLine`, `active_price_snapshot_id`; L116 immutable |
| DB-06 | Payment pool & ledger Store Credit | PARTIALLY RESOLVED | DDD L123/L124/L149: ledger sumber kebenaran, FEFO, `payment_pools`; OI-39/OI-40/OI-11 masih OPEN |
| DB-07 | BIGINT & serialisasi JSON | PARTIALLY RESOLVED | DDD L179: BIGINT/Prisma BigInt + batas `9,007,199,254,740,991`; business maximum belum didokumentasikan |
| DB-08 | Jam operasional lintas tengah malam | PARTIALLY RESOLVED | DDD L106: `opens_at < closes_at`; OI-36 masih OPEN |
| API-01 | Kontrak submit Order/payment | PARTIALLY RESOLVED | API L90, L124, L148–L149, L172–L175; legacy `POST /orders/{id}/payments` ditandai `SUPERSEDED` (L128); skema final masih TBD |
| API-02 | Kontrak assisted booking | PARTIALLY RESOLVED | API L88/L181–L183 find-or-create + PENDING_VERIFICATION; dua orkestrasi bertentangan (API-10) |
| API-03 | Endpoint hilang | PARTIALLY RESOLVED | 17 baris inventory ditambah (L147–L163); masih API-09/API-16 |
| API-04 | Label fase endpoint | **RESOLVED** | API L92 header `Fase`; semua baris L94–L163 berisi fase, termasuk `Superseded` dan catatan lintas fase |
| API-05 | Strategi autentikasi | PARTIALLY RESOLVED | API L66/L80: `DR-AUTH-01 PROPOSED`, session cookie + CSRF; alternatif token belum diputus; OI-38 |
| API-06 | Semantik idempotency | PARTIALLY RESOLVED | API L71: scope/retention 48h/3 hasil; tidak ada matriks applicability (API-14) |
| API-07 | Rate limit endpoint publik | PARTIALLY RESOLVED | API L74/L233: per-IP untuk catalog/availability; auth & lookup tidak tercakup (API-11) |
| API-08 | Pagination & error mapping | PARTIALLY RESOLVED | API L70/L78/L82–L84; envelope dan code→status table belum ada (API-17) |
| SM-01 | Definisi "payment initiated" | **RESOLVED** | SRS FR-PAY-03 L582; DDD L119; SM L132; API L90/L149 — identik di seluruh dokumen |
| SM-02 | Edge case pembayaran Fase A | PARTIALLY RESOLVED | SM L132–L136, SM-11/12/13; enum refund & urutan webhook belum final |
| SM-03 | Pemetaan state minimum Fase A | PARTIALLY RESOLVED | SM L111: PENDING_PAYMENT/CONFIRMED/CANCELLED/EXPIRED; SRS OI-08 masih OPEN |
| SM-04 | Perilaku DP parsial | PARTIALLY RESOLVED | SRS L185 + SM L126: tanpa konfirmasi parsial; OI-39 masih OPEN |
| SM-05 | Store Credit tanpa Gateway | **RESOLVED** (dengan catatan fase) | SRS BR-CRED-04 L200/AC-04 L1111; DDD L119; API L150; phase diperdebatkan di PAY-06 |
| SM-06 | Persetujuan reschedule | **RESOLVED** | SM L147 `PENDING_APPROVAL → APPROVED/REJECTED`; API L152; DDD L127 |
| SM-07 | Tes transisi konkurensi | PARTIALLY RESOLVED | SM L196–L213 SM-01..SM-18; guard masih PROPOSED/spike-gated; SM-19/SM-20 |
| SEC-01 | Pemetaan permission kritis | **RESOLVED** | SRS FR-RBAC-07 L356 vs RBAC L109/110/137/138/140/148 — 6 nama identik |
| SEC-02 | Audit minimum Fase A | **RESOLVED** | SAD L47/L222/L284: append-only + kolom minimum + event minimum |
| SEC-03 | Cakupan MFA | **RESOLVED** (level dokumentasi) | SRS NFR-SEC-01 L1010 vs 01a L1011; Fase D, OI-34, risiko diterima |
| SEC-04 | Kelengkapan katalog permission | PARTIALLY RESOLVED | RBAC 56 kode; celah role:read, payment:initiate, notification:* (SEC-05) |
| ARCH-01 | Job Scheduler | PARTIALLY RESOLVED | SAD L88, DDD L148, Integration L107, SM L152, TIP L93; PROPOSED + spike + C-01/C-06/C-07 |
| INT-01 | Evaluasi provider gateway | PARTIALLY RESOLVED | Integration L73: Midtrans/Xendit "kandidat, bukan keputusan vendor"; OI-03/04, R-07 BLOCKED |
| INT-02 | Webhook & dev lokal | PARTIALLY RESOLVED | Integration L71; API L187–L189; detail raw-body/anti-replay/ack belum ada (H-01/H-02/H-03) |
| INT-03 | Strategi email | PARTIALLY RESOLVED | Integration L62/L103: mail catcher + SMTP sandbox; provider produksi TBD, OI-14/15/35 |
| INT-04 | Structured logging | PARTIALLY RESOLVED | Integration L162: level + masking; schema/tool/retention/alert belum ada (H-05) |

**Rekapitulasi:** RESOLVED 9 · PARTIALLY RESOLVED 23 · OPEN 0 · REGRESSION 0 · NOT VERIFIABLE 0.

---

## 5. Database Design Review

DDD v0.2 mencakup seluruh entitas kunci: Price Snapshot history (1:N + active pointer), `payment_allocations` dengan `allocation_stage`, `fee_share`, referensi sumber polimorfik, `one_time_tokens`, `internal_invitations`, `sessions` vs `auth_sessions`, `idempotency_keys`, `scheduled_jobs`, `audit_log_entries`, ledger Store Credit + derived balance, `resource_holds`/`child_bookings` dengan `blocked_start/end`, equipment global quantity, dan partial unique index untuk satu Order `PENDING_PAYMENT` per Customer.

**Feasibility (konseptual, tanpa kode):**
- Native Prisma: enum stage, FK, unique `(child_booking_id, snapshot_no)`, partial unique index, tabel-tabel baru.
- Perlu SQL/migrasi manual + spike: exclusion constraint `btree_gist` (active-status-only tidak bisa memakai `WHERE` biasa), `FOR UPDATE SKIP LOCKED` (Prisma tidak native), CHECK XOR untuk source reference, append-only audit (grant/trigger), FEFO lock, route-template normalization, BigInt↔JSON round-trip.
- Price Snapshot immutability tidak bisa diekspresikan di schema Prisma saja.

**Daftar spike wajib (sebelum migrasi diterima):** studio overlap (termasuk **cross-table**), equipment row-lock order + isolation level, partial unique PENDING_PAYMENT, BigInt↔JSON + batas bisnis, scheduler SKIP LOCKED + lease recovery, audit append-only, Store Credit FEFO double-spend, idempotency key race, CHECK XOR, immutability snapshot, alokasi OI-39 + pembulatan fee_share.

**Temuan utama:** DB-09 (Critical) — constraint per tabel tidak mencegah overlap antara hold dan booking confirmed. DB-10 (polymorphic XOR), DB-11 (`report_definitions / schedules` bukan nama tabel tunggal).

---

## 6. API Contract Review

- Inventory: **70 baris** = 68 endpoint aktif + 1 baris `SUPERSEDED` + 1 baris field note. Distribusi: 45 Fase A, 6 Fase B (+1 field row), 13 Fase C, 4 Fase D. **Setiap baris memiliki label fase** (API-04 RESOLVED).
- Alur pembayaran dua langkah (`submit → quote → initiate`) terdokumentasi; `checkoutUrl` hanya setelah provider accept. Kontrak lama `POST /orders/{id}/payments` ditandai `SUPERSEDED - do not implement`.
- **Pemisahan `CREATED` vs `PENDING` JELAS dan konsisten** di API §1/§4/§5/§7, SRS FR-PAY-03, SAD §6.3, dan State Model §7. `provider_initiated_at` menjadi bukti timely.
- **`bookingChannel` secara normatif dilarang dipercaya dari payload** (API L169: channel diturunkan server-side dari principal), tetapi DTO final belum dikunci dan test negatif belum ada → API-13.
- Celah: tidak ada pemetaan endpoint→permission code (API-12); `payment:initiate`/`role:read` tidak ada di katalog (SEC-05); assisted flow punya dua versi (API-10); Store Credit dua jalur (API-15); rate limit tidak mencakup auth/lookup (API-11); idempotency tanpa applicability matrix (API-14); pagination/error envelope belum final (API-17); endpoint Fase D RBAC dan operational GET/list belum ada (API-09/API-16); referensi RBAC v0.1 basi (SEC-06).

---

## 7. Payment and Financial Review

Sepuluh asertasi yang diminta **terverifikasi di level kebijakan**: DP per Child Booking; alokasi DP langsung ke obligation child; proporsional hanya ABOVE_DP; tanpa konfirmasi parsial; DP hangus = obligation child yang dibatalkan; `fee_share` per child; kalkulasi Store Credit; integer + invariant jumlah per stage; Store Credit ledger-backed; tiga tipe tender (GATEWAY/STORE_CREDIT/CASH_AT_RECEPTION).

**Konflik finansial utama — PAY-01 (Critical):**
- SRS BR-CAN-02 L202: pool = **principal netto Gateway Fee**, Store Credit = `principal teralokasi − fee_share`.
- SRS BR-CAN-03 L203 / FR-CAN-01 L632 / AC-10 L1117: **semua pembayaran dikurangi Gateway Fee** menjadi Store Credit (satu kali potong).
- DDD L65/L121/L122: pool netto, `refunds` = `principal − fee_share`, tapi `cancellation_records` = "all received payments except fee".
- State Model L142: `principal allocated − attributed fee_share`.
Jika `principal_amount` sudah netto, pengurangan `fee_share` memotong fee dua kali; jika gross, pernyataan "total principal allocation = source pool principal" salah. **PO + Finance harus menetapkan satu rumus sebelum kode pembayaran/pembatalan ditulis.**

Open items finansial lain: OI-33 (fee attribution/rounding), OI-39 (partial DP pool), OI-40 (urutan Store Credit), OI-03/04 (provider & legal pass-through fee). `REFUND_REQUIRED` dipakai luas tetapi bukan enum yang didefinisikan SRS (C-02); status `EXPIRED` ada di SRS tapi hilang di DDD/SM (PAY-04); aturan webhook out-of-order tidak terdefinisi (PAY-05); dua jalur pencatatan tender resepsionis (PAY-07).

---

## 8. Business Process and State Model Review

- State minimum Fase A: `PENDING_PAYMENT`, `CONFIRMED`, `CANCELLED`, `EXPIRED` untuk Order dan Child Booking; state operasional Fase C terpisah (SM L111). OI-08 masih OPEN.
- Transisi DP incomplete→fulfilled, deadline, grace 15 menit (hanya untuk `provider_initiated_at < dp_deadline_at` + PENDING/UNKNOWN), late success tanpa auto-confirm/double-book, cancellation, reschedule (approval <24 jam), hold/buffer 2 jam, Store Credit, dan job-trigger **terdokumentasi**.
- SM-09 s.d. SM-18 **lengkap** dengan expected result dan label fase. Kekurangan ada pada mekanisme, bukan skenario: sequence rule webhook tidak ada (PAY-05), race lintas customer untuk studio/equipment tidak diuji (SM-19), race idempotency/refund/manual approval/block activation tidak diuji (SM-20).
- Ambiguitas terminal state `CANCELLED` vs `EXPIRED` untuk timeout dengan grace (C-04); reason `PAYMENT_TIMEOUT` tidak ada di katalog SRS (SM-21); `REFUND_REQUIRED` melanggar aturan sendiri SM §2 (C-02); grace deadline tidak tersimpan (C-01); judul/isi §9 tertukar (DOC-01).

---

## 9. RBAC and Security Review

- **SEC-01 RESOLVED:** enam nama kritis SRS FR-RBAC-07 (`role:manage`, `permission:manage`, `user:assign_role`, `user:deactivate`, `user:reactivate`, `role:rollback`) dipetakan persis di kolom `Nama kritis SRS` RBAC §5.
- Aturan sementara Super Admin Fase A–C + Audit Log + tanpa approval workflow **konsisten** di SRS, RBAC, SAD, API, dan SM; diubah total oleh FR-RBAC-08..16 di Fase D.
- Pemisahan MFA `NFR-SEC-01` (non-MFA, Fase A–C) vs `NFR-SEC-01a` (USULAN 1.271, Fase D) **konsisten**.
- Enforcement server-side dan immediate permission invalidation **konsisten** secara normatif.
- **SEC-02 RESOLVED:** audit minimum Fase A (append-only, correlation_id, event minimum) jelas. Hash-chain Fase D nullable reserved. Namun **SEC-07 (High)**: tidak ada aturan Fase A-C bahwa kegagalan audit write memblokir perubahan permission kritis (block-on-audit-failure baru ada di FR-AUD-07 Fase D).
- **SEC-05 (High):** katalog 56 kode masih punah celah `role:read`/`permission:read`/`payment:initiate`/`notification:*`/`account:read`; `GET /equipment` konflik public vs `equipment:read`; endpoint RBAC read berisiko memakai permission Critical.
- **SEC-08 (Low):** separator slug `_` vs `-` campuran dan `role:manage` menggabungkan create/update/archive/restore.

---

## 10. Scheduler and Integration Review

**Scheduler (C):** katalog job identik di SAD/DDD/Integration/SM/TIP (`dp_deadline_expiry`, `grace_expiry`, `payment_reconciliation`, `email_retry` = Fase A; `refund_retry`, `store_credit_expiry` = Fase B; reminders = B/C; `role_request_expiry` = D). Mekanisme `scheduled_jobs` + row lock/SKIP LOCKED + idempotency konsisten secara desain. Pemisahan CREATED/PENDING, grace, dan manual Fase A vs auto Fase B konsisten. Kekurangan operasional: grace deadline tidak tersimpan (C-01), tidak ada stale-lock recovery/backoff/dead-letter/alert (C-06), tidak ada `correlation_id` di `scheduled_jobs` (C-07), `REFUND_REQUIRED` tidak terdefinisi (C-02), aturan urutan webhook kosong (C-03/PAY-05).

**Integration (H):** **seluruh item PROPOSED/TBD**. Adapter internal dan kandidat Midtrans/Xendit sudah benar (bukan keputusan vendor). Namun raw-body canonicalization, numeric anti-replay window, ack/error contract webhook, tunnel tool/rotasi, CI Green run, clean-clone PostgreSQL/Prisma, staging data, dan logging schema belum ada bukti (H-01…H-05). SHA-256 jawaban PO tercatat tapi tidak dihitung ulang dalam review ini.

---

## 11. Implementation Plan Review

- Pembagian **A-alpha** (A0,A1,A2,A3,A3a,A4) → **A-beta** (A5,A6,A7a,A7) → **A-gamma** (A8,A9,A10) koheren secara logika, tetapi:
  - **I-01:** sitasi `(1.270)` salah — 1.270 soal timing pembayaran; pembagian fase adalah 1.261.
  - **I-02:** A3a dan A7a **tidak ada** di dependency map §5, padahal gate G9/G10 bergantung padanya.
  - **I-03:** tidak ada estimasi usaha; dokumen sendiri mengakui risiko Fase A padat untuk dua developer.
  - **I-04:** QA punya tugas review/A10 tapi tidak punya work package atau environment ownership; R-10 tidak punya owner jelas.
  - **I-05:** **setiap work package Fase A** memiliki dependensi Open Item yang belum selesai; tidak ada tabel triage blocking vs deferred.
  - **I-06:** antrean manual `REFUND_REQUIRED` punya endpoint tetapi tidak ada UI work package di A9.
- Ownership Backend (Ari) vs Frontend di §6 jelas; QA hanya sebagai reviewer/co-owner A10.
- Gate R-01…R-10 didefinisikan dengan benar dan dokumen **melarang** menaikkan status hanya karena usulan (TIP L151/L153; README L73).

---

## 12. New Findings

Format tiap temuan: ID · Severity · Dokumen & bagian · Evidence · Explanation · Consequence · Recommended action · Owner.

### 12.1 Critical

**PAY-01 — Critical**
- **Affected:** SRS §3.4 BR-CAN-02/03 (L202–203), §4.7 FR-CAN-01 (L632), §9 AC-10 (L1117); DDD §1 (L65), §4 `refunds`/`cancellation_records` (L122/L126); State Model §8 (L142); API §10 OI-33 (L229).
- **Evidence:** `principal netto terhadap Gateway Fee` + `Store Credit = principal teralokasi − fee_share` vs `seluruh pembayaran ... dikurangi Gateway Fee, menjadi Store Credit`.
- **Explanation:** `fee_share` adalah atribusi Gateway Fee; pool sudah netto. Mengurangkannya lagi = potongan ganda. Jika gross, pernyataan `total principal allocation per stage = source pool principal` tidak benar. Kontradiksi ada di dalam SRS, di dalam DDD, dan lintas dokumen.
- **Consequence:** Store Credit lebih kecil dari principal netto yang dibayar; rekonsiliasi finansial menyisakan fee yang dipotong dua kali; sengketa/eksposur hukum; response cancellation API tidak dapat diimplementasikan deterministik.
- **Action:** PO+Finance tetapkan satu rumus kanonik (gross → `principal − fee_share`, atau netto → `principal`), tulis di BR-CAN-02, selaraskan DDD/State Model/API, tambah boundary test dengan fee nonzero.
- **Owner:** PO + Finance (keputusan); Backend + QA (eksekusi).

**DB-09 — Critical**
- **Affected:** DDD §4 `child_bookings`/`resource_holds` (L112/L114), §5 (L157), §7 (L181); SRS §4.6 FR-BKG-04 (L552).
- **Evidence:** `blocked_start; blocked_end` ada di dua tabel; `PROPOSED: PostgreSQL exclusion constraint using btree_gist on studio_id + blocked range, active statuses only` — tunggal, tidak menyebut penggabungan.
- **Explanation:** constraint per tabel mencegah hold↔hold dan booking↔booking, tetapi **bukan hold↔booking confirmed**. PostgreSQL exclusion constraint juga tidak mendukung predicate `WHERE` biasa.
- **Consequence:** double-booking masih mungkin di bawah konkurensi, melanggar FR-BKG-04/NFR-DATA-01; SM-13 `Satu transaksi menentukan release` tidak terjamin.
- **Action:** rancang satu tabel reservasi otoritatif (atau constraint gabungan) yang mencakup hold dan booking confirmed + buffer 2 jam; prototipikan workaround active-status; tutup OI-26 hanya setelah spike.
- **Owner:** Backend (desain + spike) + QA.

### 12.2 High

**NEW-C-01 — High** — Grace deadline tidak tersimpan; substate TBD. SM §5 L103 `grace/reconciliation substate TBD`; DDD `orders` hanya `dp_deadline_at`/`settlement_deadline_at`. Dampak: `grace_expiry` tidak deterministik, SM-02/SM-12 tanpa guard, beda perilaku antar instance. Action: tambah `grace_expires_at` atau dokumentasikan derivasi + guard transisi. Owner: Backend + QA (PO untuk aturan 15 mnt).

**NEW-C-02 — High** — `REFUND_REQUIRED` dipakai sebagai status final de facto meski SM §2 L63 melarang status final baru. Action: definisikan sebagai flag/enum kanonik pada Refund/PaymentTransaction dengan actor, side effect, owner, atau tandai TBD + OI. Owner: PO + Finance + Backend + QA.

**NEW-H-01 — High** — Webhook raw-body/signature/anti-replay hanya disebut: Integration L71 `retain raw request body ... enforce anti-replay window`; `payment_events` tidak punya provider timestamp/nonce; signature scheme bergantung OI-03. Action: dokumentasikan buffering/canonicalization, header, toleransi timestamp, replay-key store, size limit. Owner: Backend + Security.

**API-11 — High** — Rate limit hanya untuk catalog/availability (API L74) sementara `POST /auth/login`, `/password/forgot`, `/register`, dan `GET /assisted/customers?email=`公开/rawan. NFR-SEC-01 mensyaratkan brute-force protection. Action: perluas ke semua endpoint publik/auth/lookup + lockout akun; masukkan OI-37. Owner: Security + Backend.

**API-12 — High** — Tidak ada pemetaan endpoint→permission code; kolom `Access` berupa prosa, dan API L209 merujuk RBAC v0.1. Action: tambah kolom `Permission code` + guard ownership dari RBAC §5; tutup OI-12/13. Owner: Security + Backend + QA.

**API-13 — High** — `bookingChannel`/`customerId`: aturan benar (API L169) tetapi DTO final belum dikunci (L167), contoh request L172 tanpa `customerId`, tidak ada reject-field rule/test negatif. Action: kunci DTO allowlist; turunkan channel dari principal; test `CUSTOMER + ASSISTED → 403` dan `CUSTOMER + other customerId → 403`. Owner: Backend + Security + QA.

**SEC-05 — High** — Celah katalog permission: tidak ada `role:read`, `permission:read`, `payment:initiate`, `notification:*`, `account:read`; `GET /equipment` konflik `Public or permission scoped` vs `equipment:read`. Action: tambah kode atomik, selesaikan scope equipment, tutup OI-12/13 sebelum seed data. Owner: Security + PO + Backend.

**SEC-07 — High** — Tidak ada aturan Fase A-C bahwa kegagalan audit write memblokir perubahan permission kritis; FR-AUD-07 (blok) baru Fase D. Action: mutation + audit append dalam satu transaksi durability / fail-closed + retry outbox; validasi role DB tanpa UPDATE/DELETE. Owner: Security + Backend + PO.

**RT-001 — High** — Overview §7.2 L250–L251 menulis refund otomatis/retry sebagai perilaku aktif, bertentangan dengan SRS FR-PAY-05 L594 dan Overview §13 sendiri. Action: beri label `USULAN 1.270 - Fase A deteksi + manual REFUND_REQUIRED; auto refund Fase B`. Owner: PO + Backend + QA.

**RT-002 — High** — Overview L523: `aturan alokasi payment pool telah dikonfirmasi Product Owner` padahal 1.267/1.268 USULAN + OI-33/39 OPEN. Action: pisahkan DP-per-child (terkonfirmasi) dari alokasi (usulan). Owner: PO + Team.

**RT-003 — High** — Baris konfirmasi 1.259 (SRS L1269) merujuk AC-26 yang berlabel USULAN 1.267 (L1133). Action: hapus/beri anotasi AC-26 dari baris konfirmasi. Owner: PO + Team.

**RT-004 — High** — `tidak ada konfirmasi parsial` tampil sebagai BR normatif (SRS L185) sekaligus USULAN 1.267. Action: beri label atau pisahkan teks. Owner: PO + Backend + QA.

**RT-005 — High** — FR-STU-02 memuat 1.273/1.274 tetapi ditutup `Status: dikonfirmasi Product Owner` (L476–L478). Action: status ganda — terkonfirmasi untuk 1.258/OI-27, USULAN untuk 1.273/1.274. Owner: PO + Backend.

**RT-007 — High** — USULAN 1.267–1.274 tertanam di tabel BR/FR/AC normatif; tidak ada kolom Status; beberapa FR berujung "dikonfirmasi". Action: tambah kolom Status atau pindahkan usulan ke lampiran terpisah. Owner: Team + PO.

### 12.3 Medium

**NEW-C-04 — Medium** — Dua status terminal (`CANCELLED` L102/L109 vs `EXPIRED` L104) untuk timeout; tidak jelas apakah grace berlaku bila provider accept tepat waktu tapi pool partial. Action: decision table (timely?, status deadline, DP pool) + owner job. Owner: Backend + QA + PO.

**NEW-C-06 — Medium** — Tidak ada stale-lock recovery (`locked_until`/heartbeat), retry/backoff/max attempts, dead-letter, atau alert scheduler. Action: lease + reclaim + backoff + dead-letter + metrik. Owner: Backend + QA/Infra.

**NEW-H-02 — Medium** — `fast acknowledgement` tanpa HTTP status/body, tanpa perilaku invalid-signature, tanpa kontrak retry provider. Action: 2xx hanya setelah durable persist; 4xx untuk signature invalid; idempotent replay response. Owner: Backend + QA.

**NEW-H-03 — Medium** — Tunnel lokal "controlled" tidak didefinisikan (tool, URL lifecycle, rotasi, allowlist path). Action: tetapkan tool, hanya path webhook, rotasi, larangan DB/admin. Owner: Backend + group owner/Security.

**NEW-H-04 — Medium** — Toolchain/CI (pnpm, Node LTS, Prisma, Docker Compose, GitHub Actions) diulang di 3 dokumen tapi tidak pernah dikonfirmasi; R-02/R-09 tetap open. Action: pin versi, path repo, runner, protected main, satu green pipeline sebagai bukti. Owner: Backend + Frontend + group owner.

**NEW-H-05 — Medium** — Logging: level + masking ada, tetapi tidak ada schema JSON, correlation propagation, tool, retention, alert routing, masking test. Owner: Backend + QA/Infra + Security.

**NEW-I-01 — Medium** — TIP §4.1 `(1.270)` salah untuk pembagian alpha/beta/gamma; yang benar 1.261. Action: ganti sitasi. Owner: document owner + Backend; PO acknowledgement.

**NEW-I-02 — Medium** — A3a/A7a tidak ada di dependency map §5; gate G9/G10 tanpa jalur dependensi. Action: sisipkan A3a setelah A3, A7a sebelum A7. Owner: Backend + QA.

**NEW-I-03 — Medium** — Tidak ada estimasi usaha/capacity validation meski risiko dua developer diakui (TIP L103). Action: estimasi per WP + cut-line minimum Fase A sebelum jadwal dijanjikan. Owner: Backend + Frontend + PO/Mentor.

**NEW-I-04 — Medium** — QA tidak punya work package/env ownership; R-10 tanpa owner. Action: tambah WP QA (test plan, fixture, DB isolasi, concurrency/transition tests). Owner: QA/Test Lead + team.

**NEW-I-05 — Medium** — Semua WP Fase A bergantung OI unresolved; tidak ada triage blocking vs deferred. Action: tabel OI → blocking/deferred → owner → target phase → test-only decision. Owner: PO + Backend + Frontend + QA.

**NEW-I-06 — Medium** — Antrean manual `REFUND_REQUIRED` tidak punya UI di A9. Action: tambah minimal internal follow-up view atau defer eksplisit dengan PO acknowledgement. Owner: Frontend + Backend + PO.

**API-09 — Medium** — Tidak ada endpoint Fase D untuk FR-RBAC-08..24 (role request, approve/reject/revise, archive/restore, version/rollback) meski SM §11 punya 7 state. Owner: Backend + Frontend + PO.

**API-10 — Medium** — Assisted flow: L88 `Use one flow` vs L183 `atau single transactional workflow`. Action: pilih satu, tandai yang lain `SUPERSEDED`. Owner: Backend + Frontend + PO.

**API-14 — Medium** — `Idempotency-Key` hanya di contoh `POST /orders`; tidak ada applicability matrix; stored response bisa mengandung `dpDeadlineAt`/quote expiry basi; 48h tidak selaras siklus 30m+15m. Owner: Backend + QA.

**API-15 — Medium** — Dua jalur Store Credit tetap di inventory (OI-40); contoh response hanya `storeCreditApplied: 0`/`GATEWAY`. Action: keputusan PO/Finance + varian response `STORE_CREDIT` auto-confirm. Owner: PO + Finance + Backend.

**API-16 — Medium** — 13 endpoint Fase C semuanya POST; tidak ada GET untuk pending approval/check-in/overtime/dispute; tidak ada endpoint penerimaan full-balance FR-PAY-07. Owner: Backend + Frontend + Operations.

**API-17 — Low/Medium (dihitung Medium)** — Envelope pagination dan code→status table belum ada; `Filter/pagination TBD`; `format usulan, bukan payload final`. Owner: Backend + Frontend + QA.

**PAY-02 — Medium** — OI-39: tidak ada lifecycle/versioning pool, atribusi interim, atau perlakuan timeout untuk DP parsial; DDD menjanjikan `idempotent per pool transaction/version` tanpa versi terdefinisi. Owner: PO + Finance + Backend. (Menyertakan mantan NEW-C-05.)

**PAY-03 — Medium** — SM §7 merujuk `OI-03/OI-06` untuk enum refund; padahal OI-06 sudah DITUTUP tentang DP per child. Enum refund tidak ada di mana pun. Owner: Backend + PO/Finance.

**PAY-04 — Medium** — SRS §7.3 memuat payment status `EXPIRED`; DDD/SM tidak. Owner: Backend + QA (OI-03).

**PAY-05 — Medium** — SM-10 mensyaratkan "sequence rule" tapi tidak ada ranking state atau aturan inquiry override; DDD `TBD dengan provider`. Owner: Backend + QA (OI-03). (Menyertakan mantan NEW-C-03.)

**PAY-06 — Medium** — Fase Store Credit tidak konsisten: SRS §10 Fase B vs API response `storeCreditApplied` di Fase A vs SM flow tanpa penanda. Owner: PO + Backend/Frontend.

**DB-10 — Medium** — Dua FK nullable + discriminator tanpa CHECK XOR; Prisma tidak bisa enforce. Owner: Backend + QA (OI-26).

**DB-11 — Medium** — Baris `report_definitions / schedules` bukan nama tabel tunggal; kardinalitas Fase D ambigu. Owner: Backend + PO/QA.

**SM-19 — Medium** — Tidak ada tes race double-booking lintas customer (SM-17 hanya untuk customer sama); equipment over-allocation juga tidak. Owner: QA + Backend.

**SM-20 — Medium** — Guard tanpa tes: same-key idempotency concurrent, refund retry vs manual resolution, cancel vs PENDING_APPROVAL, LATE grace expiry, block activation dengan konflik, DP config change saat PENDING_PAYMENT, cancel vs in-flight SUCCESS webhook. Owner: QA + Backend.

**RT-006 — Medium** — OI-32 ditutup dari baris jawaban PO terpotong; pengecualian pajak/service fee tanpa bukti tertulis. Owner: PO.

**RT-008 — Medium** — SAD AD-05 berlabel `PO confirmed` memuat 1.267. Owner: PO + Backend.

**RT-009 — Medium** — API L124 memuat `No partial confirmation` tanpa marker USULAN 1.267/OI-39. Owner: Backend + Frontend + PO.

**RT-010 — Medium** — Rumus terkonfirmasi 1.255/1.265 vs usulan 1.268 coexisting (terkait PAY-01, sudut pandang traceability). Owner: PO + Finance + Backend.

**RT-011 — Medium** — Lembar PO Stage 2 tidak memuat OI-38/39/40; tidak ada tempat jawaban PO untuk item yang mensyaratkan keputusan PO. Owner: PO + Backend + Team.

**RT-012 — Medium** — Handoff read-only masih v1.3/v1.4/v0.1; tanpa label superseded; bisa dipakai sebagai hierarki aktif atau checklist R v0.1. Owner: Team.

**RT-016 — Medium** — Ringkasan SRS §10 menyebut Fase D hanya "target operasional produksi", padahal tabel NFR menunda encryption-at-rest, breach/privacy, legal, backup, monitoring, scalability ke D. Owner: PO + Security + Backend.

**RT-019 — Medium** — Tidak ada angka FR/NFR/BR/AC/OI resmi; klaim traceability tak terverifikasi (aktual: 114/32/48/26/40). Owner: Team + QA.

### 12.4 Low

**NEW-C-07 — Low** — `scheduled_jobs` tidak punya `correlation_id`, padahal audit minimum memakainya; job-triggered change tidak bisa dilacak ke event asal. Owner: Backend.

**PAY-07 — Low** — QRIS/EDC/cash resepsionis tercatat di `compensation_payments`, sementara `payment_transactions` hanya `CASH_AT_RECEPTION`. Owner: Backend + Finance.

**DOC-01 — Low** — SM §9 judul "Store Credit lifecycle" tapi isi paragraf job-scheduler; heading K8 diikuti bullet Store Credit. Owner: Backend + QA.

**SM-21 — Low** — Reason `PAYMENT_TIMEOUT` di SM §5 tidak ada di katalog SRS §7.3 (hanya `UNPAID_AT_CHECK_IN`). Owner: PO + Backend/QA.

**SEC-06 — Low** — API §9 merujuk RBAC Matrix v0.1 (padahal paket v0.2). Owner: Backend + QA. (Menggantikan NEW-I-07.)

**SEC-08 — Low** — Separator slug `_`/`-` campuran; `role:manage` menggabungkan 4 aksi. Owner: Backend + Security.

**RT-013 — Low** — Register §1 masih "dokumen desain v0.1". Owner: Team.

**RT-014 — Low** — README `K10 / 1.273-1.274 / OI-36`; 1.274 seharusnya OI-27 (closed). Owner: Team.

**RT-015 — Low** — SAD memakai `CANDIDATE FOR REVIEW`/`Dokumen desain awal` vs pack `CANDIDATE FOR TECHNICAL REVIEW`. Owner: Team.

**RT-017 — Low** — Overview L275 `FIFO/earliest-expiry` vs SRS `FEFO`. Owner: Backend + Finance.

**RT-018 — Low** — Overview L298 memberi pengecualian durasi reschedule internal yang tidak ada di SRS BR-RSCH-05/FR-RSCH-01. Owner: PO + Backend.

**RT-020 — Low** — BR-RSCH-04 memakai "payment initiation" tanpa rujukan USULAN 1.269 (`provider_initiated_at`). Owner: PO + QA.

**RT-021 — Low** — Handoff TXT tidak punya entri manifest. Owner: Team.

**RT-022 — Low** — Dua README identik byte-for-byte; satu tidak ditautkan. Owner: Team.

---

## 13. Open Decisions and Required Owners

| Open Item / Decision | Owner | Dampak | Status |
|---|---|---|---|
| OI-33 fee_share, net pool, rounding | PO + Finance | PAY-01/DB-02 — blokir cancellation & allocation | OPEN |
| OI-34 MFA scope/phase | PO + Security | NFR-SEC-01a | OPEN (USULAN 1.271) |
| OI-35 expiry token verifikasi/password setup | Security + Backend | auth & assisted flow | OPEN |
| OI-36 jam operasional lintas tengah malam | PO + Manager + Backend | DB-08 | OPEN (1.273) |
| OI-37 rate limit publik | Backend + Security | API-11 | OPEN |
| OI-38 nama auth_sessions vs sessions | Backend | API-05, DB-03 | OPEN |
| OI-39 DP parsial / atribusi interim / timeout | PO + Finance + Backend | PAY-02, SM-04, C-05 | OPEN — **tidak ada baris PO** |
| OI-40 urutan Store Credit | PO + Finance + Backend | API-15, PAY-06 | OPEN — **tidak ada baris PO** |
| 1.267–1.274 | PO | seluruh alokasi/timing/MFA/granularity | USULAN, kolom jawaban kosong |
| OI-12/OI-13 | Security+PO / PO+Operations | SEC-05, R-06, API-12 | OPEN |
| OI-03 provider & webhook | Backend + Finance | H-01/H-02, PAY-03/04/05, R-07 | OPEN |
| OI-26 physical model & concurrency | Backend + QA | DB-09/10, R-04 | OPEN |
| OI-25 API contract final | Backend + Frontend | API-17, R-05 | OPEN |
| OI-08 state machine final | Backend + QA | SM-03 | OPEN |
| OI-01 DP nominal aktual | PO + Finance | Rp50.000 hanya test-only | OPEN |
| OI-04/05 legal pajak/fee pass-through | PO + Legal/Finance | PAY-01, pricing | OPEN |

**Keputusan yang harus diambil project owner sebelum corrective doc work:** PAY-01, OI-39, OI-40, 1.267–1.274, OI-12/13, dan konfirmasi tertulis untuk baris jawaban PO yang terpotong (OI-32).

---

## 14. Coding Readiness Assessment (R-01 s.d. R-10)

Aturan yang dipakai: PASS hanya dengan bukti prasyarat terselesaikan; usulan bukan bukti (TIP L151; README L73). Workspace hanya berisi dokumentasi — tidak ada repo, package manager, CI, atau schema.

| ID | Status tercatat v0.2 | Bukti aktual di dokumen | Penilaian | Alasan |
|---|---|---|---|---|
| **R-01** | `NOT VERIFIED` | SAD L247: `Single GitHub project ... final repository path TBD`; TBD-05 open | **NOT VERIFIED** | Tidak ada URL/group/akses anggota. Tidak FAIL karena ketiadaan di docs bukan bukti repo tidak ada. |
| **R-02** | `PROPOSED - menunggu konfirmasi tim` | Integration L111/115: pnpm/Node LTS/Prisma/Docker Compose; `final confirmation team required`; versi eksak TBD | **PROPOSED - TEAM CONFIRMATION REQUIRED** | Usulan workspace bukan bukti pemakaian. |
| **R-03** | `NOT VERIFIED` | Integration L115; DDD L181: spike sebelum migrasi; closing action: bukti clean clone dua developer — tidak ada | **NOT VERIFIED** | Tidak ada bukti reproduce PostgreSQL+Prisma migrate. |
| **R-04** | `BLOCKED` | DDD L157/L181/L187: exclusion constraint PROPOSED, spike wajib, timezone OI-09, TBD-02 | **BLOCKED** | Spike konkurensi belum dijalankan; OI-26 open. |
| **R-05** | `BLOCKED` (3 Des 2026) | API L78/L90/L217 PROPOSED; SAD L256 kontrak harus disepakati; OI-25 open | **PASS / APPROVED — Team Review Complete** (4 Des 2026) | Persetujuan tim dikonfirmasi kepada PO 2026-12-04; review selesai (`VMS_R05_R06_Team_Review_Pack_v0_1.md` §9). Tidak menutup OI-25 atau technical defaults. |
| **R-06** | `BLOCKED` (3 Des 2026) | DDD L99 OI-12; RBAC Candidate; TIP A3 `Role grants require OI-12/OI-13` | **PASS / APPROVED — Team Review Complete** (4 Des 2026) | Persetujuan tim dikonfirmasi kepada PO 2026-12-04; review selesai (`VMS_R05_R06_Team_Review_Pack_v0_1.md` §9). OI-12/OI-13 dan AUDIT-01 tetap OPEN. |
| **R-07** | `BLOCKED` | OI-01/03/04 open; Rp50.000 `konfigurasi pengujian, bukan nilai bisnis`; sandbox belum dipilih | **BLOCKED** | Test config bukan business approval; provider undecided. |
| **R-08** | `PROPOSED - menunggu konfirmasi tim` | Integration L62/L103 mail catcher/sandbox; OI-14/15/35; R-08 closing action | **PROPOSED - TEAM CONFIRMATION REQUIRED** | Provider/kedaluwarsa tidak diverifikasi. |
| **R-09** | `NOT VERIFIED` | Integration L111/L135–L144: CI policy proposed, runner/cache/TBD, release policy TBD; SAD L251 planned | **NOT VERIFIED** | Tidak ada pipeline config atau green run. |
| **R-10** | `PROPOSED - menunggu konfirmasi tim` | Integration L111/L117 staging synthetic, gate `Deployment and provider sandbox to decide`; R-10 closing action | **PROPOSED - TEAM CONFIRMATION REQUIRED** | Strategy ada, environment belum dibangun/diverifikasi. |

**Rekap penilaian 3 Des 2026:** PASS **0** · FAIL **0** · BLOCKED **4** (R-04–R-07) · NOT VERIFIED **3** (R-01, R-03, R-09) · PROPOSED **3** (R-02, R-08, R-10).

**Rekap per 4 Des 2026 (amandemen R-05/R-06):** PASS **2** (R-05, R-06) · FAIL **0** · BLOCKED **2** (R-04, R-07) · NOT VERIFIED **3** (R-01, R-03, R-09) · PROPOSED **3** (R-02, R-08, R-10). Bukti persetujuan tim hanya untuk R-05/R-06; status lain tidak diubah.

**Yang bisa disiapkan tanpa perubahan business rule:** repository & toolchain decision (setelah tim konfirmasi), skeleton modul NestJS/Next.js, CI lint/typecheck (bukan gate), test harness/unit test murni, dokumentasi kontrak, fixture sintetis, spike teknis PostgreSQL/Prisma (eksplisit bukan implementasi fitur).

**Yang memerlukan Backend review:** seluruh constraint konkurensi DB (DB-09/10), scheduler (C-01/C-06/C-07), webhook (H-01/H-02), idempotency (API-14), payment status enum (PAY-03/04), source-of-truth mapping.

**Yang memerlukan Frontend review:** DTO submit Order & `bookingChannel` (API-13), response shape Store Credit (API-15), pagination/error envelope (API-17), UI antrean REFUND_REQUIRED (I-06), endpoint operational/read (API-16).

**Yang memerlukan QA verification:** SM-19/SM-20, concurrency spike evidence, staging synthetic data, masking test, boundary 24:00:00 vs 23:59:59, allocation sum invariants.

**Yang memerlukan PO confirmation:** 1.267–1.274, OI-33/39/40, OI-01/12/13/32/36, PAY-01 rumus final, phase Store Credit (PAY-06).

**Yang harus memblokir coding:** PAY-01, DB-09, R-04 dan R-07, serta Open Items teknis yang masih OPEN. R-05/R-06 tidak lagi memblokir karena review tim telah disepakati 4 Des 2026; persetujuan tersebut bukan coding sign-off.

---

## 15. Recommended Next Actions

1. **Tunda coding.** Simpan keputusan ini sebagai status resmi; jangan naikkan R apa pun tanpa bukti. Bukti persetujuan tim 4 Des 2026 hanya berlaku untuk R-05/R-06; R lain tetap menunggu bukti masing-masing.
2. **PO + Finance: selesaikan PAY-01** — satu rumus Store Credit, tulis di BR-CAN-02, selaraskan DDD/State Model/API + test fee nonzero.
3. **Backend + QA: spike DB-09/DB-10** — satu reservasi otoritatif untuk hold+booking confirmed, `btree_gist` + active-status workaround, CHECK XOR; dokumentasikan hasil sebelum OI-26 ditutup.
4. **PO: isi kolom jawaban 1.267–1.274 dan OI-38/39/40** di lembar Stage 2; beri label `DIKONFIRMASI` hanya setelah tertulis & bertanggal.
5. **Team: perbaiki status leakage (RT-001…RT-007, RT-009)** — pisahkan teks USULAN dari BR/FR/AC, tambah kolom Status, koreksi sitasi 1.270→1.261,Overview §7.2, dan baris 1.259.
6. **Backend + Frontend + Security: kunci kontrak API** — permission code per endpoint (API-12), DTO `bookingChannel` (API-13), assisted flow (API-10), idempotency matrix (API-14), error/pagination envelope (API-17), rate limit auth (API-11).
7. **Security + Backend: tutup celah RBAC** (SEC-05, SEC-07) sebelum seed role & route guard.
8. **Backend: operasionalkan scheduler & webhook** — grace persistence, lease/stale-lock, retry/backoff, correlation_id, raw-body/anti-replay/ack contract (C-01/C-02/C-06/C-07, H-01/H-02/H-03).
9. **Backend + Frontend + group owner: buktikan toolchain** — pin versi, repo GitHub, satu green pipeline (R-01/02/03/09).
10. **QA: tambah WP & test** — SM-19/SM-20, concurrency, staging fixtures, R-10 owner.
11. **Team: rapikan dokumentasi** — Register v0.1→v0.2, SAD status string, handoff "superseded", API RBAC v0.1→v0.2, README duplikat, manifest handoff, FR/NFR registry.
12. **Setelah semua gate relevan terpenuhi**, minta project owner memberi coding sign-off secara tertulis. Laporan ini menunggu review & persetujuan owner sebelum pekerjaan korektif dimulai.

---

## Final Summary Table

| Kategori | Count |
|---|---:|
| Critical findings | 2 |
| High findings | 14 |
| Medium findings | 34 |
| Low findings | 15 |
| Resolved previous findings | 9 |
| Open previous findings (23 PARTIALLY RESOLVED; 0 OPEN/REGRESSION/NOT VERIFIABLE) | 23 |
| New findings | 65 |
| R-01 to R-10 PASS | 0 |
| R-01 to R-10 BLOCKED | 4 |
| R-01 to R-10 FAIL | 0 |
| R-01 to R-10 NOT VERIFIED | 3 |

*(3 temuan duplikat dari jalur review paralel digabung: NEW-C-03→PAY-05, NEW-C-05→PAY-02, NEW-I-07→SEC-06. Total temuan sebelum konsolidasi: 68.)*

**Akhir laporan. Tidak ada dokumen atau repository yang diubah.**

