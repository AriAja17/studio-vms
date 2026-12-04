# AGENTS.md — aturan folder `docs/`

## Taksonomi (wajib)

| Folder | Isi | Contoh |
|---|---|---|
| `core/` | dokumen inti dan hierarki sumber aktif | README kanonik, SRS, Project Overview, WORKFLOW, STATE |
| `design/` | desain teknis | Architecture, Database, State Model, API, RBAC, Deployment, Implementation Plan |
| `decisions/` | review, register keputusan dan rekomendasi | Clarification Register, Recommendation Register, Technical Review |
| `sources/` | sumber read-only / arsip / historis | AI Agent Handoff (SUPERSEDED), salinan sumber, conversion manifest |
| `spike/` | laporan dan panduan technical spike DB-09/DB-10 | Spike Report 20261204, SPIKE_README |

## Aturan

1. File baru masuk ke subfolder sesuai **jenis** dokumen, bukan ke root `docs/`.
2. [`README.md`](README.md) adalah satu-satunya indeks aktif. Jika menambah
   dokumen, daftarkan di sana.
3. [`core/README_VMS_Stage2_v0_2.md`](core/README_VMS_Stage2_v0_2.md) adalah
   hierarki sumber aktif. File di `sources/` adalah arsip dan tidak boleh
   dijadikan acuan aktif.
4. Tautan antar dokumen memakai path relatif dari folder tempat file berada.
   Setelah memindah file, cek ulang tautan.
5. Konten dokumen yang sudah disetujui tidak diubah saat merapikan struktur.
   Perubahan path dicatat di root `README.md` dan di laporan spike.
6. `SPIKE_README.md` berada di `spike/`, bukan di root repository.
