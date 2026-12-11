---
name: usecase-brainstorm
description: Brainstorm automation or app use cases that fit the access and capabilities the user ALREADY has (connectors, MCP servers, internal tools, robot accounts, SMART agents, Apps Script, Sheets), rank them, and turn the chosen one into a one-page brief in Bahasa Indonesia, then hand off to tool-access or the PRD skill. Stage 1 (Ide) of the team flow. Use this whenever the user asks "what can we build", "use case apa yang bisa", "ide otomasi", "brainstorm", wants to know what is possible with their current tools, or starts a new project idea, even if they don't say "brainstorm".
---

# Use-case brainstorm (stage 1: Ide)

The goal is ideas the user can really ship next week with what they have today, not a wish list. Most failed projects die on access (no account, no API, no approval), so check access before you get excited about value.

Write everything the user reads in Bahasa Indonesia: short sentences, one idea each, plain words. Keep technical names (tool names, column names, errors) as they are.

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
6. Risiko terbesar and Pertanyaan terbuka.

Keep facts the user gave exactly; where two facts conflict, say so in one line instead of picking one.

Do not write the PRD here. The PRD belongs to stage 3 (`prd-for-gas`, or `bmad-method:bmad-prd` for non-Apps-Script projects), after access is proven.

## 5. Deliver and hand off

Publish the brainstorm and the brief as a page or doc the user can share (an artifact if the session can publish one), and also save the brief as `docs/brief.md` when working in a repo.

End with the next step:
- If the brief needs any internal tool marked "perlu izin" or not yet proven (types chrome-extension and smart-agent-tool always do), the next step is `tool-access` (stage 2). Types without an internal tool (smart-agent-chat, pipeline-python on own data) skip stage 2.
- Stage 3: `prd-for-gas` for web-app-gas; `bmad-method:bmad-prd` for every other type. Any project with screens (web-app-gas, an extension popup, a page people use) also gets `bmad-method:bmad-ux`, which writes `DESIGN.md` and `EXPERIENCE.md`; stage 4 builds and reviews the screens against them.
- Stage 4: `ship-internal` for all types; it adds `smart-autonomous-agent` for the two SMART types and `web-automation-builder` for chrome-extension.
