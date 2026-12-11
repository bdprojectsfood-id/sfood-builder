# sfood-builder

Skill tim untuk proyek otomasi internal, dari ide sampai jalan 24 jam. Buka `alur-proyek.html` untuk melihat alurnya.

## Isi

| Tahap | Skill | Kapan dipakai |
|---|---|---|
| 1. Ide | `usecase-brainstorm` | Cari use case, tulis brief, pilih jenis proyek. |
| 2. Akses tool | `tool-access` | Buktikan robot bisa masuk ke tool internal, minta izin tertulis. |
| 3. Rancang | `prd-gas-internal` (web app GAS) atau `bmad-prd` | Tulis PRD. Kalau ada layar: `bmad-ux`. |
| 4. Bangun | `ship-internal`, `smart-autonomous-agent` | Koding, review, review keamanan, deploy, smoke test. |
| 5. Uji dan demo | `test-and-demo` | Tes end to end dengan data dummy, panduan demo. |
| 6. Go-live | `golive-ops` | Cutover, rollback, runbook Ops, monitoring, retro. |
| Perawatan | `skill-maintenance` | Ubah, cek, dan rilis skill di plugin ini. Di luar 6 tahap. |

Aturan yang selalu aktif ada di `team-guardrails/`. Itu bukan skill: tempel isinya ke `CLAUDE.md` atau ke Project instructions di claude.ai. Lihat `team-guardrails/README.md`.

## Plugin lain yang dibutuhkan

Skill ini memanggil skill dari plugin lain. Pasang yang dipakai tim:

- `bmad-method` (brief, PRD, UX, arsitektur, story, build, code review, tes, retro)
- `smart-platform` (semua `smart-agentv2-*`)
- skill `gas-*`, `prd-to-wireframe`, `wireframe-to-uiux`, `web-automation-builder`

- `engineering`, `design`, `product-management`
- opsional: `caveman`, `context-mode`

Kalau satu plugin tidak terpasang, skill mengerjakan langkah itu sendiri atau memberi panduan untuk Anda. Pengecualian: agent SMART butuh akses SMART (skill `smart-platform` atau MCP SMART). Tanpa itu, skill hanya menyiapkan isi dan panduan klik di web SMART. Di claude.ai tanpa folder proyek, setiap hasil diberikan sebagai file untuk Anda simpan dan unggah lagi di tahap berikutnya.

`prd-gas-internal` adalah versi tim dari `prd-for-gas`, khusus app internal kantor. `prd-for-gas` dari plugin lain tetap dipakai untuk app umum di luar kantor. Keduanya boleh terpasang bersamaan karena namanya berbeda.

## Catatan proyek dan file tiap tahap

Semua skill membaca dan menulis satu bagian tetap di `CLAUDE.md` proyek: `## Catatan proyek`. Tahap 1 membuatnya. Kalau proyek mulai dari tahap lain, skill pertama yang jalan yang membuatnya. Setiap tahap hanya mengisi barisnya sendiri. Baris yang tidak berlaku diisi `tidak perlu` dengan alasannya.

| Baris | File | Diisi di tahap |
|---|---|---|
| Jenis proyek, Sistem lama, Brief | `docs/brief.md` | 1 (tahap 2 menambah jenis kalau ada tool baru) |
| Akses tool, Izin | `spikes/00-findings.md`, `spikes/approval-request.md` | 2 |
| Dummy, Aksi terlarang, Penerima alert | (di catatan) | 2, atau 3 kalau tahap 2 dilewati |
| PRD, Desain | `docs/prd.md`, `DESIGN.md`, `EXPERIENCE.md` | 3 |
| Security review, Deploy | (di catatan) | 4 |
| Tes | `tests/smoke/`, `tests/agent-eval/` | 4-5 |
| E2E | `docs/e2e-report.md` | 5 |
| Go-live | `docs/cutover.md`, `docs/runbook-ops.md` | 6 |
| Hal terbuka | (di catatan) | semua |

Setelah go-live: bug dan perubahan kecil kembali ke tahap 4. Fitur baru kembali ke tahap 3. Tool atau aksi robot baru kembali ke tahap 2.

## Panduan langkah manual

Langkah yang harus dikerjakan orang ditulis sebagai panduan di folder `guides/`, dengan layout yang sama: kartu langkah di kiri, panel salin dan "Ada masalah?" di kanan. Panduan pertama: `guides/panduan-pasang-plugin.html`.

## Cara pasang

### Claude Code (disarankan)

Satu perintah memasang semua plugin yang dipakai alur tim: skill tim, 14 plugin pendukung, `bmad-method`, `smart-platform`, `engineering`, `design`, dan `product-management`.

1. Minta akses baca ke repo https://github.com/bdprojectsfood-id/sfood-builder (Private).
2. Clone repo, lalu jalankan dari folder repo:
   ```
   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/install-all.ps1
   ```
   Tambah `-WithOptional` untuk `caveman` dan `context-mode`. Tambah `-SkipSupport` kalau plugin pendukung sudah ada di akun claude.ai Anda, supaya tidak dobel.
3. Buka sesi Claude Code baru.
4. Untuk update: jalankan script yang sama lagi.

`smart-platform` butuh jaringan kantor atau VPN. Plugin pendukung ada di `plugins/`; asal dan batas pemakaiannya ada di `plugins/README.md`.

Hanya skill tim, tanpa script:
```
/plugin marketplace add https://github.com/bdprojectsfood-id/sfood-builder
/plugin install sfood-builder@sfood-builder
```

### claude.ai

1. Buka Settings, lalu Capabilities, lalu Skills.
2. Upload tiap file di `dist/claude-ai/` (satu zip per skill tim). Zip plugin pendukung ada di `dist/claude-ai/pendukung/`; upload hanya yang belum ada di akun Anda.

## Mengubah skill

Pakai skill `skill-maintenance` (di Claude Code, di dalam repo ini). Contoh: "test-and-demo kurang cek data dummy sudah dihapus, tambahin" atau "cek skill tim masih rapi ga". Skill ini mencari bagian yang terdampak, minta persetujuan, mengedit, lalu menjalankan:

- `node scripts/validate.js`: cek struktur semua skill.
- Tes regresi dengan subagent (`skills/skill-maintenance/references/regression.md`).
- `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/build.ps1 -Sync`: buat ulang zip dan perbarui skill yang sudah terpasang di `~/.claude/skills/`.

Commit dan tag hanya setelah Anda setuju. Skill dari plugin lain tidak diubah. Untuk skill di luar plugin ini, pakai `skill-creator`. Instruksi skill ditulis dalam bahasa Inggris; semua yang dibaca orang dalam bahasa Indonesia.

## Struktur standar SKILL.md

Semua skill di plugin ini memakai urutan yang sama. Skill baru juga mengikuti urutan ini.

1. Frontmatter: `name` (sama dengan nama folder) dan `description` (apa yang dikerjakan, tahap berapa, lalu "Use it whenever ..." dengan kata pemicu).
2. Judul: `# <Nama> (stage N: <Tahap>)`. Skill di luar tahap (`skill-maintenance`) memakai `(outside the 6 stages)`.
3. Satu atau dua kalimat tujuan.
4. Baris bahasa yang sama di semua skill: `Language: talk to the user in Bahasa Indonesia, ...`.
5. `## Inputs`: baris Catatan proyek dan file yang dibaca. Skill tahap memuat paragraf **No project folder** yang sama persis.
6. `## Ground rules`: opsional, hanya untuk larangan keras.
7. Langkah bernomor `## 1.` dan seterusnya. Bagian (Part A/B) atau mode boleh, kalau isinya memang begitu.
8. `## Gate and hand off`: syarat lulus, baris Catatan proyek yang diisi, tahap berikutnya.
9. Opsional, selalu sesudah gate: `## After go-live ...` atau `## When things break`.
