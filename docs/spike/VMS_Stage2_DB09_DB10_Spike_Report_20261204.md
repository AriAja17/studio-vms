# VMS Stage 2 — DB-09 and DB-10 Technical Spike Report

**Tanggal:** 4 Desember 2026
**Jenis:** Technical spike — evidence gathering only
**Status akhir:** TIDAK DAPAT DIJALANKAN (prasyarat environment/repository tidak tersedia)
**Coding gate:** TETAP TERTUTUP. R-03/R-04/R-09 tidak dinyatakan PASS.

> Catatan pembaruan 4 Desember 2026: seluruh referensi repository/CI pada
> laporan ini telah diselaraskan ke GitHub mengikuti arahan Project Owner setelah
> remote dipindah dari GitLab. Fakta inspecti awal (belum ada repository,
> scaffold, atau remote) tetap merupakan kondisi saat laporan ini dibuat.

---

## 1. Repository and environment inspection

### Repository
| Item | Hasil |
|---|---|
| Path proyek | `C:\Users\Ari\Documents\Personal Folder\Project Ari\Protoype\Website\studio-vms` |
| `git status --short --branch` | `fatal: not a git repository (or any of the parent directories): .git` |
| `git rev-parse --show-toplevel` | `fatal: not a git repository` |
| `git remote -v` | `fatal: not a git repository` |
| `.git` di root | `False` |
| Branch `spike/db09-db10-integrity` | **Tidak dibuat** (tidak ada repository; instruksi branch hanya berlaku jika Git terinisialisasi) |
| Commit hash | Tidak ada |
| GitHub remote | Tidak ada |
| Scaffold proyek | Tidak ada — tidak ada `package.json`, lockfile, `schema.prisma`, `.github/workflows/spike.yml`, `docker-compose.yml`, atau file `.ts/.js/.sql` di root maupun subfolder |
| Isi root | 20 file Markdown/JSON, semuanya dokumentasi (0 subfolder) |

### Toolchain
| Tool | Versi / hasil |
|---|---|
| Node.js | `v26.5.0` |
| npm | `12.0.1` |
| pnpm | Tidak terpasang (`CommandNotFoundException`) |
| psql / PostgreSQL client | Tidak terpasang (`CommandNotFoundException`) |
| Docker | Tidak terpasang (`CommandNotFoundException`) |
| Prisma | Hanya dapat dijalankan melalui `npx` yang mengunduh `prisma@8.0.0-rc.39` (tidak terpin, bukan versi proyek). Tidak ada Prisma lokal di proyek. |
| PostgreSQL server localhost:5432 | `TcpTestSucceeded = False` — tidak ada server yang dapat dijangkau |
| Git | `C:\Program Files\Git\cmd\git.exe` (terpasang, tetapi proyek bukan repo) |

Catatan: `npx prisma --version` otomatis mengunduh Prisma RC karena tidak ada dependency lokal. Ini adalah artefak pemeriksaan versi, **bukan instalasi dependency proyek yang disetujui**, dan tidak dipakai untuk spike.

### Dokumen yang ditemukan dan dibaca
- `VMS_Database_Design_Document_v0_2.md` — §4 `payment_allocations`, §5 constraints, §7 catatan spike, §9 OI-26
- `VMS_System_Architecture_Document_v0_2.md` — Job Scheduler / arsitektur data
- `VMS_Business_Process_State_Model_v0_2.md` — state/transisi dan SM-19/SM-20
- `VMS_SRS_Stage1_Candidate_v1_4.md` — OI-26, FR-BKG-04, NFR-DATA-01
- `VMS_Technical_Implementation_Plan_v0_2.md` — R-03/R-04/R-09 dan work package A1/A5/A7a
- `VMS_Stage2_Clarification_Register_v0_1.md` — keputusan teknis DB-09/DB-10
- `VMS_Stage2_Recommendation_Register_v0_1.md` — kriteria penerimaan DB-09/DB-10

---

## 2. Exact DB-09 and DB-10 design tested

**Tidak ada desain yang benar-benar dijalankan** karena tidak ada database/scaffold. Berikut spesifikasi persis dari dokumen yang akan diuji (tidak diubah):

### DB-09 — Resource reservation
- Satu **authoritative reservation source** untuk temporary hold dan confirmed occupancy (kandidat: `resource_reservations`), bukan constraint terpisah di `resource_holds` dan `child_bookings`.
- Studio: exclusion constraint PostgreSQL pada `(studio_id, blocked_range)` memakai `btree_gist`, interval `[blocked_start, blocked_end)`, dengan **`blocked_end` termasuk buffer 2 jam**.
- Status aktif saja: perlu workaround berupa expression/active-range karena exclusion constraint tidak mendukung predicate `WHERE` biasa.
- Equipment: global quantity pool; lock baris equipment **berurutan menurut `equipment_id`**, lalu hitung ulang kuantitas overlap dalam **satu transaksi DB**; uji konkurensi agar tidak oversell.
- Wajib uji race lintas-tabel (hold vs confirmed booking) **dan lintas-customer**, bukan hanya single-table.
- OI-26 hanya boleh ditutup setelah bukti spike; status saat ini tetap **PROPOSED / Open**.

### DB-10 — Payment allocation source XOR
Kolom aktual dari DDD §4 `payment_allocations`:
`id; pool_id; allocation_stage (DP/ABOVE_DP/INTERIM); child_booking_id; source_type (GATEWAY_TRANSACTION/STORE_CREDIT_APPLICATION); gateway_transaction_id; store_credit_application_id; principal_amount; fee_share; allocated_at`

Aturan yang harus diuji:
- `GATEWAY_TRANSACTION` ⇒ `gateway_transaction_id NOT NULL` dan `store_credit_application_id NULL`.
- `STORE_CREDIT_APPLICATION` ⇒ sebaliknya.
- Enforcement di database via **SQL CHECK**, bukan hanya Prisma/application validation.
- Test: sumber valid diterima; tanpa sumber ditolak; dua sumber sekaligus ditolak; skenario alokasi valid yang sudah ada tetap didukung.

---

## 3. Files created or changed

**Tidak ada.** Tidak ada kode, schema Prisma, migrasi SQL, test file, branch, commit, atau konfigurasi yang dibuat atau diubah. Semua dokumen proyek tetap utuh.

---

## 4. Migration details

**Tidak ada migrasi dibuat atau diterapkan.** Tidak ada database, client PostgreSQL, Docker, atau Prisma terpasang pin. `db push` tidak dipakai (dan tidak akan dipakai sebagai pengganti migrasi).

---

## 5. Test cases and actual results

| ID | Test case | Status | Alasan |
|---|---|---|---|
| DB-09-01 | Overlap studio ditolak oleh exclusion constraint + buffer 2 jam | **BLOCKED** | Tidak ada PostgreSQL/server/client |
| DB-09-02 | Hold vs confirmed booking lintas tabel tidak bisa menang dua-duanya | **BLOCKED** | Tidak ada DB; desain satu tabel reservasi belum diimplementasi |
| DB-09-03 | Dua customer konkuren untuk studio overlap → tepat satu sukses | **BLOCKED** | Tidak ada DB |
| DB-09-04 | Equipment concurrent reserve tidak oversell | **BLOCKED** | Tidak ada DB |
| DB-10-01 | Sumber Gateway saja diterima | **BLOCKED** | Tidak ada DB/migrasi |
| DB-10-02 | Tanpa sumber ditolak CHECK | **BLOCKED** | Tidak ada DB/migrasi |
| DB-10-03 | Dua sumber sekaligus ditolak CHECK | **BLOCKED** | Tidak ada DB/migrasi |
| DB-10-04 | Skenario alokasi valid tetap didukung | **BLOCKED** | Tidak ada DB/migrasi |

Tidak ada test yang dijalankan; tidak ada PASS dan tidak ada FAIL.

---

## 6. Concurrency test evidence

**Tidak ada.** Tidak ada transaksi yang dijalankan, tidak ada lock yang diuji, tidak ada hasil race condition yang direkam.

---

## 7. Prisma and CI command outputs

命令 yang dijalankan (hanya inspeksi):
```
node --version        -> v26.5.0
npm --version         -> 12.0.1
pnpm --version        -> CommandNotFoundException
psql --version        -> CommandNotFoundException
docker --version      -> CommandNotFoundException
npx prisma --version  -> 8.0.0-rc.39 (auto-download, tidak terpin)
Test-NetConnection 127.0.0.1:5432 -> False
```

Tidak ada `prisma validate`, `prisma generate`, `prisma migrate`, atau CI command yang dijalankan karena tidak ada schema, proyek, atau pipeline.

---

## 8. Clean-clone evidence

**Tidak dilakukan.** Tidak ada GitHub remote, tidak ada repository, tidak ada branch, tidak ada commit, tidak ada lockfile. Sesuai instruksi, tidak ada klaim clean-clone.

---

## 9. Commit hash and branch name

**Tidak ada.** Branch `spike/db09-db10-integrity` tidak dibuat karena repository belum terinisialisasi.

---

## 10. Remaining risks and blockers

| Blocker | Dampak | Owner |
|---|---|---|
| Tidak ada Git repository / GitHub remote | Tidak bisa branch, commit, push, clean clone, atau CI | Team + group owner |
| Tidak ada project scaffold / lockfile / Prisma schema | Tidak bisa validate/generate/migrate/test | Backend + Frontend |
| pnpm tidak terpasang dan versi toolchain belum dipin | R-02 tetap PROPOSED | Team |
| PostgreSQL client/server tidak tersedia; port 5432 tertutup | Semua test DB dan migrasi BLOCKED | Backend + Infra |
| Docker tidak terpasang | Tidak bisa disposable DB via Docker Compose | Backend + Infra |
| Prisma hanya tersedia sebagai RC via npx | Versi tidak stabil/tidak sesuai keputusan tim | Team |
| OI-26 tetap Open; desain reservasi satu tabel baru PROPOSED | Tidak boleh ditutup sebelum spike evidence | Backend + QA |

### Smallest prerequisite setup yang disarankan (belum dilakukan)
1. Inisialisasi repository GitHub + clone lokal; buat branch `spike/db09-db10-integrity`.
2. Scaffold minimal NestJS + Prisma dengan versi Node LTS, pnpm, dan Prisma yang **dipin**, disertai lockfile.
3. Siapkan PostgreSQL lokal disposable (Docker Compose atau install) dengan kredensial development saja; `.env` tidak memakai data produksi.
4. Tulis schema spike untuk `resource_reservations` (exclusion constraint `btree_gist`, buffer 2 jam) dan `payment_allocations` (CHECK XOR), lalu buat migrasi SQL reviewable.
5. Jalankan test konkurensi lintas-tabel/lintas-customer dan equipment oversell; catat output.
6. Tambah CI lint/typecheck/test/migrate; push branch; clean clone dari remote; install dari lockfile; ulangi validate/generate/migrate/test.

---

## Readiness assessment (evidence-based)

| Item | Status | Justifikasi |
|---|---|---|
| DB-09 feasibility | **BLOCKED** | Tidak ada DB untuk menguji exclusion constraint / lock / race |
| DB-10 feasibility | **BLOCKED** | Tidak ada DB/migrasi untuk menguji CHECK XOR |
| R-03 (local PostgreSQL + Prisma reproducible) | **BLOCKED** | Tidak ada clean-clone/migration evidence; server/client absen |
| R-04 (data model + concurrency spike) | **BLOCKED** | Spike tidak dijalankan; OI-26 tetap Open |
| R-09 (GitHub Actions evidence) | **BLOCKED** | Tidak ada repository/remote/pipeline |

**Tidak ada item yang PASS, FAIL, atau NOT VERIFIED dari eksekusi spike — semua BLOCKED karena prasyarat tidak tersedia. Coding gate tetap tertutup. Persetujuan bisnis 4 Des 2026 tidak berubah oleh laporan ini.**

---

**Akhir laporan. Tidak ada dokumen proyek, kode, atau environment yang diubah.**

