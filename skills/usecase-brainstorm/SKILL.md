---
name: usecase-brainstorm
description: Brainstorm automation or app use cases that fit the access and capabilities the user ALREADY has (connectors, MCP servers, internal tools, robot accounts, SMART agents, Apps Script, Sheets), rank them, and turn the chosen one into a one-page brief in Bahasa Indonesia, then hand off to tool-access or the PRD skill. Stage 1 (Ide) of the team flow. Use this whenever the user asks "what can we build", "use case apa yang bisa", "ide otomasi", "brainstorm otomasi", wants to know what is possible with their current tools, or starts a new office or internal automation idea, even if they don't say "brainstorm". Not for consumer, startup or product-feature ideas.
---

# Use-case brainstorm (stage 1: Ide)

The goal is ideas the user can really ship next week with what they have today, not a wish list. Most failed projects die on access (no account, no API, no approval), so check access before you get excited about value.

Language: talk to the user in Bahasa Indonesia, short and plain. Everything people read (briefs, reports, guides, approval requests, runbooks) is in Bahasa Indonesia: short sentences, one idea each. Keep tool names, status values, column names, commands and errors exactly as the system writes them.

## Inputs

**No project folder** (for example on claude.ai): give each output (the `## Catatan proyek` section, docs, tests, code) as a complete file for the user to save, and ask them to upload or paste it at the next stage. Steps that need a shell (`clasp push`, git, scripts) become a numbered guide the user runs; ask them to paste back the result line, and check it.

This is the first stage; nothing earlier is required. Read what exists: the project's CLAUDE.md (and its `## Catatan proyek` section, if the project already has one), memory, and the connectors and tools this session can see (step 1 lists them).

## 1. Take stock of capabilities first

Before asking the user anything, look at what this session can see, then list it in one short table:

- Connectors and MCP servers in this session (Drive, Sheets, Docs, SMART, Slack, browser tools, etc.). Note which need authorization.
- The project's CLAUDE.md and memory: existing systems, robot accounts, agents, sheets, deployed apps.
- Internal tools the user has mentioned (for example Food Admin, MIS, FOMS) and HOW each is reached today: API, browser session, robot account, or only manually.
- Hard limits already known: workspace sharing policy, no public hosting, MFA, approval needed.

Mark each capability as one of: **siap** (works today), **perlu izin** (needs approval or authorization), **belum ada** (not available). This table is the base for everything else; ideas built on "belum ada" items go to a separate list.

## 2. Interview briefly

Ask at most 4 questions, in one go, only about things you could not find:
- Which team and which pain: what manual work takes the most hours or causes the most errors?
- Who uses the result (BD, Ops, Lead, merchant) and who must approve it?
- What is the volume and the deadline?
- Any no-go areas (data that must not leave a system, actions a robot must never do)?

## 3. Generate and rank use cases

Produce 5 to 10 use cases. For each, give:
- Nama singkat and one sentence of what it does.
- Masalah yang diselesaikan, with a rough number if known (jam/minggu, error rate).
- Akses yang dipakai, pointing at rows of the capability table.
- Skor: Dampak (1-5), Kemudahan (1-5), Risiko (rendah/sedang/tinggi). Explain risk in a few words: wrong price uploaded, data leak, login blocked.

Sort by Dampak x Kemudahan, risk as tie-breaker. Put ideas that need "belum ada" access in a short "Nanti, kalau akses ada" list with what access would unlock them.

Recommend one to start with and say why in two or three sentences. Prefer a small first slice that proves the hardest unknown (usually login/access to the internal tool) end to end.

## 4. Shape the chosen idea into a brief

When the user picks one, turn it into a short brief, not a PRD. If `product-management:brainstorm` is available, use it to stress-test the idea first (who really feels the pain, what would make it fail). If `bmad-method:bmad-product-brief` is available, use it to write the brief; otherwise write one page with:

1. Ringkasan: problem, user, outcome, in 3 to 5 lines.
2. Pengguna dan peran: who uses it, who approves it.
3. Akses yang dibutuhkan: each internal tool, how it is reached today, and its status (siap / perlu izin / belum ada).
4. Ukuran sukses: one or two numbers (jam/minggu saved, error rate).
5. Jenis proyek: pick one, it decides which skills run in stages 3 and 4.
   - **web-app-gas**: Apps Script web app (portal, form, sheet).
   - **chrome-extension**: browser extension that clicks or fills in a web tool.
   - **smart-agent-tool**: SMART agent that logs in to an internal web tool and runs unattended.
   - **smart-agent-chat**: SMART agent that answers, reads a knowledge base or builds reports, with no login to a tool.
   - **pipeline-python**: scheduled script or pipeline.
   - A project can combine types (for example web-app-gas plus smart-agent-tool); list all.
6. Sistem lama: what runs today (script, sheet, manual steps), who owns it, or "tidak ada".
7. Risiko terbesar and Pertanyaan terbuka.

Keep facts the user gave exactly; where two facts conflict, say so in one line instead of picking one.

Do not write the PRD here. The PRD belongs to stage 3 (`prd-gas-internal`, or `bmad-method:bmad-prd` for non-Apps-Script projects), after access is proven.

## 5. Deliver the brief and start the project record

Publish the brainstorm and the brief as a page or doc the user can share (an artifact if the session can publish one), and always save the brief as `docs/brief.md` in the project folder (create the folder if needed); later stages read it there.

### Start the project record

Every later stage reads and writes one section in the project's CLAUDE.md, so it never has to guess where an earlier stage put its output. Add this section (create CLAUDE.md if there is none), fill the stage 1 lines, and leave the rest as `[BELUM]`:

```markdown
## Catatan proyek
- **Jenis proyek:** web-app-gas | chrome-extension | smart-agent-tool | smart-agent-chat | pipeline-python (tahap 1; tahap 2 menambah jenis kalau ada tool baru)
- **Sistem lama:** yang digantikan (script, proses manual) dan pemiliknya, atau "tidak ada" (tahap 1)
- **Brief:** docs/brief.md (tahap 1)
- **Akses tool:** tool, rute (API/browser), akun robot, tempat sesi; spikes/00-findings.md, spikes/NN-<tool>.md (tahap 2)
- **Izin:** tanggal, siapa yang setuju; spikes/approval-request.md (tahap 2)
- **Dummy:** entitas uji dan cara membuatnya ulang (tahap 2; tahap 3 kalau tahap 2 dilewati)
- **Aksi terlarang:** daftar (tahap 2; tahap 3 kalau tahap 2 dilewati)
- **Penerima alert:** daftar (tahap 2; pemilik Ops setuju tertulis kalau tahap 2 dilewati)
- **PRD:** docs/prd.md, disetujui tanggal, oleh siapa (tahap 3)
- **Desain:** DESIGN.md, EXPERIENCE.md, atau "tidak ada layar" (tahap 3)
- **Security review:** tanggal, versi, temuan, status (tahap 4)
- **Deploy:** versi terakhir, tanggal, hasil smoke test (tahap 4)
- **Tes:** tests/smoke/, tests/agent-eval/ (tahap 4-5)
- **E2E:** docs/e2e-report.md, tanggal, hasil (tahap 5)
- **Go-live:** tanggal, versi, status sistem lama, docs/cutover.md, docs/runbook-ops.md, pemilik Ops (tahap 6)
- **Hal terbuka:** daftar (semua tahap)
```

A stage that does not apply writes `tidak perlu` with the reason (for example "Akses tool: tidak perlu, tidak ada tool internal"), never leaves it blank.

## Gate and hand off

Stage 1 passes when the user has picked one idea, `docs/brief.md` holds the brief with a project type, and the `## Catatan proyek` section exists with the stage 1 lines filled. Then name the next step:
- If the brief needs any internal tool marked "perlu izin" or not yet proven (types chrome-extension and smart-agent-tool always do), the next step is `tool-access` (stage 2). Types without an internal tool (smart-agent-chat, pipeline-python on own data) skip stage 2; write `tidak perlu` with the reason on lines **Akses tool** and **Izin**.
- Stage 3: `prd-gas-internal` for web-app-gas; `bmad-method:bmad-prd` for every other type. Any project with screens (web-app-gas, an extension popup, a page people use) also gets `bmad-method:bmad-ux`, which writes `DESIGN.md` and `EXPERIENCE.md`; stage 4 builds and reviews the screens against them. When handing to `bmad-method:bmad-prd`, tell it to read `docs/brief.md` and the spike files (`spikes/00-findings.md`, `spikes/NN-<tool>.md`, if present), to save the PRD as `docs/prd.md` (on a later change, add a dated section "Perubahan YYYY-MM-DD" instead of rewriting the approved PRD), and to include: the success measures; robot steps with the route from stage 2, retries and the `Needs attention`, `NEED_HUMAN` and `UI_CHANGED` outcomes; the forbidden actions; the alert recipients (agreed in writing by the Ops owner); the channel users reach it through (for example a SeaTalk bot); and E2E acceptance scenarios on the dummy entity (defining the dummy when stage 2 was skipped). After the user approves the PRD in writing, record lines **PRD** and **Desain** (plus **Dummy**, **Aksi terlarang** and **Penerima alert** when stage 2 was skipped) in `## Catatan proyek`, then go to stage 4. `prd-gas-internal` records these itself. If `bmad-method:bmad-prd` is not installed, write the PRD yourself with the 13 sections of the Final PRD in `prd-gas-internal`, leaving out the Apps Script-only parts.
- Stage 4: `ship-internal` for all types; it adds `smart-autonomous-agent` for the two SMART types and `web-automation-builder` for chrome-extension.
