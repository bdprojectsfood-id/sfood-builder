# sfood-automation

Skill tim untuk proyek otomasi internal, dari ide sampai jalan 24 jam. Buka `alur-proyek.html` untuk melihat alurnya.

## Isi

| Tahap | Skill | Kapan dipakai |
|---|---|---|
| 1. Ide | `usecase-brainstorm` | Cari use case, tulis brief, pilih jenis proyek. |
| 2. Akses tool | `tool-access` | Buktikan robot bisa masuk ke tool internal, minta izin tertulis. |
| 3. Rancang | `prd-for-gas` (web app GAS) atau `bmad-prd` | Tulis PRD. Kalau ada layar: `bmad-ux`. |
| 4. Bangun | `ship-internal`, `smart-autonomous-agent` | Koding, review, review keamanan, deploy, smoke test. |
| 5. Uji dan demo | `test-and-demo` | Tes end to end dengan data dummy, panduan demo. |
| 6. Go-live | `golive-ops` | Cutover, rollback, runbook Ops, monitoring, retro. |

Aturan yang selalu aktif ada di `team-guardrails/`. Itu bukan skill: tempel isinya ke `CLAUDE.md` atau ke Project instructions di claude.ai. Lihat `team-guardrails/README.md`.

## Plugin lain yang dibutuhkan

Skill ini memanggil skill dari plugin lain. Pasang yang dipakai tim:

- `bmad-method` (brief, PRD, UX, arsitektur, story, build, code review, tes, retro)
- `smart-platform` (semua `smart-agentv2-*`)
- skill `gas-*`, `prd-to-wireframe`, `wireframe-to-uiux`, `web-automation-builder`

`prd-for-gas` sudah ikut di plugin ini. Kalau Anda sudah punya `prd-for-gas` dari tempat lain, cukup pakai salah satu, supaya tidak ada dua skill yang sama.

## Panduan langkah manual

Langkah yang harus dikerjakan orang ditulis sebagai panduan di folder `guides/`, dengan layout yang sama: kartu langkah di kiri, panel salin dan "Ada masalah?" di kanan. Panduan pertama: `guides/panduan-pasang-plugin.html`.
- `engineering`, `design`, `product-management`
- opsional: `caveman`, `context-mode`

Kalau satu plugin tidak terpasang, skill tetap jalan dan mengerjakan langkah itu sendiri.

## Cara pasang

### Claude Code (disarankan)

1. Simpan repo ini di Git server tim.
2. Di Claude Code, jalankan:
   ```
   /plugin marketplace add <URL repo ini>
   /plugin install sfood-automation@sfood-automation
   ```
3. Untuk update: `/plugin marketplace update sfood-automation`.

### claude.ai

1. Buka Settings, lalu Capabilities, lalu Skills.
2. Upload tiap file di `dist/claude-ai/` (satu zip per skill).

## Mengubah skill

Ubah `skills/<nama>/SKILL.md`, naikkan `version` di `.claude-plugin/plugin.json`, buat ulang zip, lalu commit. Instruksi skill ditulis dalam bahasa Inggris; semua yang dibaca orang dalam bahasa Indonesia.
