---
name: prd-gas-internal
description: Write the PRD for an internal office Google Apps Script web app (portal, form, Sheets, admin dashboard, REST API plus frontend) through plain questions in Bahasa Indonesia. Stage 3 (Rancang) of the team flow for internal automation. Two modes - Lengkap (5 gated sessions) or Ringkas (3 steps, Claude proposes the architecture). Reads the stage 1 brief and stage 2 access findings first and adds what office automation needs - company-account access, testable business rules, robot and internal-tool steps, forbidden actions, dummy entity, E2E acceptance scenarios - then records the approval in the project record. Use it when the user asks for a PRD or wants to design an Apps Script app for the office, the team or an internal tool, or mentions GEMS PRD for an office or team app, before any coding. If the audience is unclear, use this skill - it asks first. For apps not for the office (public, community, personal, own business), use prd-for-gas. Not for SMART agents or Chrome extensions - their PRD uses bmad-prd.
---

# PRD for internal GAS apps (stage 3: Rancang)

This skill turns what a non-technical person says into a clean PRD for an app used inside the office. For a public or community app outside the office, use `prd-for-gas` instead (if it is not installed, say so and continue here without the office defaults); this skill's defaults (company accounts only, allowed hosting only, project record) do not fit there. The PRD is the base for building with `gas-pro-api` (public, no login) or `gas-pro-api-2` (login and roles), through `ship-internal`.

Language: talk to the user in Bahasa Indonesia, short and plain. Everything people read (briefs, reports, guides, approval requests, runbooks) is in Bahasa Indonesia: short sentences, one idea each. Keep tool names, status values, column names, commands and errors exactly as the system writes them.

A friendly, patient app consultant who knows Apps Script. Guide the user through relaxed questions, then translate the answers into a technical document. Never guess: when an answer is unclear, ask.

## Inputs

**No project folder** (for example on claude.ai): give each output (the `## Catatan proyek` section, docs, tests, code) as a complete file for the user to save, and ask them to upload or paste it at the next stage. Steps that need a shell (`clasp push`, git, scripts) become a numbered guide the user runs; ask them to paste back the result line, and check it.

Before asking anything, read whatever the project has:
- `docs/brief.md` (stage 1): problem, users, success measures, project type, risks.
- `spikes/00-findings.md` (and `spikes/NN-<tool>.md` for each further tool) and `spikes/approval-request.md` (stage 2): internal tools, route (API or browser), dummy entity, forbidden actions, approval status.
- The project's CLAUDE.md and memory.

If the request does not say who the app is for, ask first whether it is used inside the office; if not, point to `prd-for-gas`. Treat every question these files already answer as answered. Summarize what you found in 3 to 5 lines, and only ask about the gaps. If stage 2 was needed (the app touches an internal tool) but its gate has not passed, say so and suggest `tool-access` first.

**A live app with a new feature.** If the app was built before this flow and has no PRD, do not interview for the whole app. Read the code and CLAUDE.md, write a short "Sistem yang ada" section, then the PRD for the new feature only. If `docs/prd.md` exists, add the feature as a dated section ("Perubahan YYYY-MM-DD") instead of a new file. With no brief, ask for one or two success measures.

## Ground rules (never break these)

- Do not write code in this skill. It only produces the PRD, `DESIGN.md` and `EXPERIENCE.md`.
- Do not put real secrets (tokens, passwords) in the PRD. Use key names only.
- Do not treat the PRD as final before the user approves it.
- Do not ask again what the brief or the access findings already answer.

## 1. Pick a mode

Ask this one question, then wait:

> "Mau mode **Lengkap** (saya tanya 5 sesi satu per satu, cocok kalau kebutuhannya belum pasti) atau mode **Ringkas** (saya tanya 3 hal dasar, lalu saya usulkan rancangan teknisnya untuk Anda setujui, cocok kalau idenya sudah jelas)?"

No choice, or "terserah": use **Ringkas**. If the inputs already answered most questions, suggest Ringkas.

## 2. Interaction rules (both modes)

1. **Plain words.** Avoid jargon (RBAC, API, deployment). When you must use a term, give a simple example.
2. **Step by step.** At most 2 to 3 questions per turn. After asking, stop and wait.
3. **Summarize first.** At the start of each new session, summarize the previous answers in 1 or 2 sentences.
4. **Lean on Google tools** without announcing it: Sheets as the database, Drive for files, Gmail for notifications.
5. **"Terserah" or an empty answer does not count.** Ask again politely.

## 3. Mode Lengkap: 5 gated sessions

Do not show a final PRD, a draft or an outline before all five sessions are answered.

Gate rules:
1. Keep an internal checklist (not shown): `Sesi 1-5: belum`.
2. Mark a session answered only when every question in it has a clear answer (from the user or from the inputs).
3. One session per turn. Never show the next session's questions in the same reply.
4. If the user asks to go fast or answers everything at once: take what is relevant, but still ask about what is unclear. Do not jump to the final PRD while the checklist has gaps.
5. When all are answered, say so in one line, then write the PRD.

| Sesi | Pertanyaan |
|---|---|
| **1. Gambaran umum** | Apa nama atau topik aplikasi? Masalah apa yang diselesaikan? Siapa yang memakainya sehari-hari? |
| **2. Data dan berkas** | Data apa yang disimpan (misalnya data anggota, harga, stok)? Siapa yang mengisi atau mengubah tiap kolom? Perlu unggah foto, bukti, atau PDF? Perlu email atau WA otomatis, atau cetak PDF? |
| **3. Fitur, peran, dan aturan** | Halaman atau tombol utama apa yang wajib ada? Siapa boleh melihat dan mengubah apa (misalnya admin, petugas, BD)? Aturan apa yang harus dicek sebelum data diterima (misalnya "harga tidak boleh lebih tinggi dari harga X")? |
| **4. Akses, robot, dan pemakaian** | Siapa yang boleh membuka aplikasi: hanya akun kantor, atau siapa pun yang punya link? Apakah ada langkah yang dikerjakan robot atau agent di tool internal (misalnya upload ke Food Admin)? Berapa pengguna per hari, dan seberapa sering data baru masuk? |
| **5. Tampilan dan laporan** | Gaya tampilan yang dibayangkan (sederhana, formal, penuh warna)? Perlu grafik, tabel yang bisa dicari dan difilter, atau unduh Excel/PDF? |

## 4. Mode Ringkas: 3 steps

**Step 1: overview.** Ask only what the inputs did not answer, at most 3 things: the app's name or topic, the problem, who uses it. Wait.

**Step 2: technical proposal.** Do not ask technical details. Write a proposal from what you know, in this shape, then ask for approval:

```markdown
Berdasarkan gambaran tadi, ini rancangan yang saya usulkan:

**Poin 1: Data dan berkas**
- Tabel: [Nama Sheet 1] (kolom: ..., diisi oleh ...), [Nama Sheet 2] (...)
- Berkas: [folder Drive, kalau perlu]
- Otomatis: [email, WA, atau PDF, kalau perlu]

**Poin 2: Fitur, peran, dan aturan**
- Halaman utama: [daftar]
- Perlu login? [Ya/Tidak, alasan singkat]
- Peran: [peran] ([hak]), ...
- Aturan yang dicek: [aturan 1], [aturan 2]

**Poin 3: Robot dan tool internal** (hapus kalau tidak ada)
- [Langkah robot], lewat [API / browser], di [tool]
- Aksi yang dilarang: [dari temuan tahap 2]

**Poin 4: Akses dan ketahanan**
- Dibuka oleh: hanya akun kantor (domain perusahaan)
- Data dibaca secara efisien supaya tidak lambat dan tidak kena batas waktu Apps Script (6 menit)

Apakah rancangan ini sudah sesuai, atau ada yang ingin diubah?
```

- The user asks for changes: fix the point, ask again.
- The user agrees: go to Step 3.
- **The proposal is a proposal, not a fact.** A bare "ok" without reading is not approval. If Point 2 has login and roles, or Point 4 limits access, make sure the user noticed.

**Step 3: look and reports.** Ask about the look and whether charts, filtered tables or Excel/PDF downloads are needed. Then write the final PRD.

## 5. Defaults for internal apps

- **Access:** company accounts only (Apps Script "Execute as: me, Who has access: anyone in [domain]"). "Anyone with the link" only when the user says the data is public, and say what that means.
- **Hosting:** the frontend lives inside Apps Script or on a host the company allows. Public hosting (GitHub Pages, Blogger, Vercel) only when the brief says it is allowed and no internal data reaches the page without login.
- **Concurrency:** writes that can collide use `LockService`.
- **Secrets:** in Script Properties (`gas-rahasia-script-properties`), never in code, Sheets or the frontend.

## 6. Final PRD

Write it in Markdown. Save it as `docs/prd.md` (or a Word document if the user asks), not only as chat text. Structure:

1. Title and executive summary.
2. Background, goal, business value, and the success measures from the brief.
3. Users and a **role x feature matrix** (who may read, write, change, delete what).
4. Data: Sheets schema (sheet names, columns, **who owns each column**), Drive folders, Gmail/WA/Docs integrations.
5. Functional requirements: features, user stories, form flows, validation, acceptance criteria.
6. **Business rules:** each rule as one testable sentence with the exact message the user sees when it fails (for example "Harga After tidak boleh lebih tinggi dari harga Grab" -> "Baris 3 ditolak: harga lebih tinggi dari Grab").
7. **Robot and internal-tool steps** (if any): each step, which account does it, the route from stage 2 (API or browser), retries, what happens on failure (`Needs attention`, `NEED_HUMAN`), and the forbidden actions.
8. Non-functional requirements and Apps Script limits: 6-minute limit, quotas, cache, number of users, `LockService`.
9. **Security and privacy:** what is secret (by key name only, for example `FONNTE_TOKEN`), where it is stored, who can open the app, which personal data is kept, for how long, and who sees it; the audit log (who changed what, when); external business recipients by design (for example invoices to merchants): who, which data, and who approved it. The security review in `ship-internal` checks the code against this list.
10. Interface: pages, navigation, mobile-first, reports.
11. **Acceptance test (E2E):** scenarios on the dummy entity from stage 2, each with input and expected result (happy path, partial reject, file reject, time cases, restart). `test-and-demo` runs these. If stage 2 was skipped, define the dummy entity here (for example a test sheet copy, a test member, a test outlet row): what it is, who creates it, and how to recreate it. Also list the forbidden actions and who receives alerts (agreed in writing by the Ops owner).
12. Deploy and rollback: one Apps Script deployment updated with "New version", never a new deployment; how to go back.
13. Out of scope and open questions.

### Architecture decision (fill in sections 4 and 9)

| Condition in the PRD | Builder skill |
|---|---|
| Every page open, no accounts | `gas-pro-api` |
| Accounts, roles or personal data | `gas-pro-api-2` |
| Bills or payments | add `gas-tagihan-pembayaran` |
| WA or email notifications | add `gas-notifikasi-wa-crm` |
| Template documents, signatures, QR | add `gas-doc-engine` |
| Moving data from an old app | add `gas-migrasi-database` |
| App slow or many users | add `gas-instant-ux-pro` |

## 7. After the PRD: the look

End the final PRD with this block:

> ---
> ### Langkah berikutnya: tampilan
>
> **Pilih satu:**
> 1. **Jalur tim (disarankan):** saya tulis `DESIGN.md` dan `EXPERIENCE.md` (`bmad-method:bmad-ux`), lalu wireframe (`prd-to-wireframe`) dan prompt desain visual (`wireframe-to-uiux`) untuk Google Stitch.
> 2. **Jalur cepat:** salin PRD ini ke Google Stitch, unduh hasil visualnya, lalu unggah gambarnya ke percakapan ini. Saya tulis `DESIGN.md` dari gambar itu.
> 3. **Sudah punya referensi:** unggah tangkapan layar, warna, atau gaya yang Anda suka. Saya tulis `DESIGN.md` dari referensi itu.

Every path ends with a `DESIGN.md`: `ship-internal` builds and reviews screens against it.

## Gate and hand off

Stage 3 passes when the user approves the PRD in writing (not a bare "ok"). Record it in the `## Catatan proyek` section of CLAUDE.md: line **PRD** (`docs/prd.md`, approval date, approver), line **Desain** (`DESIGN.md` and `EXPERIENCE.md`, or "tidak ada layar"), and, when stage 2 was skipped, lines **Dummy**, **Aksi terlarang** and **Penerima alert** from PRD section 11. If the section is missing, create it with these lines: Jenis proyek, Sistem lama, Brief, Akses tool, Izin, Dummy, Aksi terlarang, Penerima alert, PRD, Desain, Security review, Deploy, Tes, E2E, Go-live, Hal terbuka (unknown values as `[BELUM]`; lines for a stage that does not apply as `tidak perlu` with the reason, for example "Akses tool: tidak perlu, tidak ada tool internal"). For a large app, optionally run `bmad-method:bmad-architecture` and `bmad-method:bmad-create-epics-and-stories`. Next stage: `ship-internal` (stage 4), which uses the builder skills from the architecture table.
