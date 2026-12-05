# Indeks dokumentasi VMS

Dokumentasi dikelompokkan **per jenis**, bukan ditumpuk di satu folder.
Aturan penempatan ada di [AGENTS.md](AGENTS.md).

## Hierarki sumber aktif

Hierarki aktif berada di [`core/README_VMS_Stage2_v0_2.md`](core/README_VMS_Stage2_v0_2.md)
bersama SRS v1.4. File di [`sources/`](sources/) adalah arsip/read-only dan
**tidak boleh dipakai sebagai hierarki aktif**.

Status paket tetap **Candidate for Technical Review**. Fase aktif dan status coding gate: lihat [`core/STATE.md`](core/STATE.md). R-05/R-06 telah **PASS / APPROVED — Team Review Complete** (4 Des 2026); Open Items teknis tetap terbuka.

## `core/` — dokumen inti / hierarki kanonik

- [Alur kerja agent Backend](core/WORKFLOW.md)
- [State / status kerja terkini](core/STATE.md)
- [Scope MVP satu alur utama](core/SCOPE_MVP.md)
- [README Stage 2 v0.2 (kanonik)](core/README_VMS_Stage2_v0_2.md)
- [SRS Stage 1 Candidate v1.4](core/VMS_SRS_Stage1_Candidate_v1_4.md)
- [Project Overview v1.5](core/VMS_Project_Overview_v1_5.md)
- [Pertanyaan Mentor Stage 2](core/VMS_Pertanyaan_Mentor_Stage2.md)

## `design/` — desain teknis

- [System Architecture v0.2](design/VMS_System_Architecture_Document_v0_2.md)
- [Database Design v0.2](design/VMS_Database_Design_Document_v0_2.md)
- [Business Process State Model v0.2](design/VMS_Business_Process_State_Model_v0_2.md)
- [API Specification v0.2](design/VMS_API_Specification_v0_2.md)
- [RBAC Permission Matrix v0.2](design/VMS_RBAC_Permission_Matrix_v0_2.md)
- [Integration & Deployment Design v0.2](design/VMS_Integration_Deployment_Design_v0_2.md)
- [Technical Implementation Plan v0.2](design/VMS_Technical_Implementation_Plan_v0_2.md)
- [Technical Document Register v0.2](design/VMS_Stage2_Technical_Document_Register_v0_2.md)

## `decisions/` — review, register keputusan dan rekomendasi

- [Post-Revision Technical Review v0.2](decisions/VMS_Stage2_PostRevision_Technical_Review_v0_2.md)
- [Clarification Register v0.1](decisions/VMS_Stage2_Clarification_Register_v0_1.md)
- [Recommendation Register v0.1](decisions/VMS_Stage2_Recommendation_Register_v0_1.md)
- [R-05/R-06 Team Review Pack v0.1 (approved 4 Des 2026)](decisions/VMS_R05_R06_Team_Review_Pack_v0_1.md)

## `sources/` — sumber read-only / arsip

- [README paket dokumentasi (index lama)](sources/README_Documentation_Pack.md)
- [README salinan sumber](sources/README_Source_Content.md)
- [Jawaban Product Owner Stage 1](sources/VMS_Pertanyaan_Mentor_Stage1_jawaban.md)
- [AI Agent Handoff README — HISTORICAL / SUPERSEDED](sources/VMS_Stage2_AI_Agent_Handoff_README.md)
- [conversion_manifest.json](sources/conversion_manifest.json)

## `spike/` — technical spike DB-09 / DB-10

- [Laporan spike 4 Desember 2026](spike/VMS_Stage2_DB09_DB10_Spike_Report_20261204.md)
- [Panduan setup & repro spike](spike/SPIKE_README.md)

## Artefak tecnical spike di repository

- `apps/api/` — scaffold NestJS + Prisma.
- `apps/api/prisma/migrations/20261204000000_db09_db10_spike/migration.sql` — migrasi SQL lama, dipertahankan identik dengan HEAD.
- `apps/api/prisma/migrations/20261205000000_oi26_db09_upgrade/migration.sql` — migrasi lanjutan F1/F4 (urutan drop constraint eksplisit, buffer turunan, resource identity, quantity).
- `apps/api/test/spike.test.mjs` — 13 automated test (DB-09-01..08, DB-MIG-01, DB-10-01..04).
- `evidence/` — log perintah aktual.
