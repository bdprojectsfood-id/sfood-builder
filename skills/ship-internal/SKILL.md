---
name: ship-internal
description: Carry an internal automation change (Google Apps Script web app, Chrome extension, SMART agent of any kind, Python pipeline) from approved PRD or story to a verified, deployed state. Hands the coding itself to bmad-build and review to bmad-code-review, and adds what they lack for this team's stack - project rules first, parity tests when one rule lives in two codebases, Apps Script "New version" deploys, SMART file sha256 checks, a real post-deploy check, CLAUDE.md update, and commit only with approval. Stage 4 (Bangun) of the team flow. Use it whenever the user says "kerjain", "coding-in", "implement", "build", "deploy", "lanjut bikin fiturnya", hands over a PRD or story, "ada bug", "fix bug di app yang udah live", or asks to fix and ship a change, even if they don't mention deploying.
---

# Ship internal (stage 4: Bangun)

The user wants working software in production, not a diff. Done means three things, reported separately and honestly: tests pass, the change is deployed where it runs, and someone has seen it work.

Language: talk to the user in Bahasa Indonesia, short and plain. Everything people read (briefs, reports, guides, approval requests, runbooks) is in Bahasa Indonesia: short sentences, one idea each. Keep tool names, status values, column names, commands and errors exactly as the system writes them. Code comments and docs follow the project's own language rule (check CLAUDE.md).

## Inputs

**No project folder** (for example on claude.ai): give each output (the `## Catatan proyek` section, docs, tests, code) as a complete file for the user to save, and ask them to upload or paste it at the next stage. Steps that need a shell (`clasp push`, git, scripts) become a numbered guide the user runs; ask them to paste back the result line, and check it.

Project type decides the extra skill (the type comes from line **Jenis proyek** in the `## Catatan proyek` section of CLAUDE.md, or `docs/brief.md`; if both are missing, ask, and record the answer on that line; on a system built before this flow, also record line **Sistem lama**):
- **web-app-gas:** this skill alone, plus `gas-*` skills for Apps Script details (if they are missing, use plain Apps Script: `doGet`/`doPost`, `HtmlService`, `LockService`, Script Properties, and note the missing skill on **Hal terbuka**).
- **chrome-extension:** also `web-automation-builder` when it is a web-automation job (click, fill, upload in an internal tool with a Google Sheet queue); if it is missing, follow the Chrome extension rules in step 4.
- **smart-agent-tool** and **smart-agent-chat:** also `smart-autonomous-agent` (it says which of its parts apply to which kind, and what to do without SMART access).
- **pipeline-python:** this skill alone.

Then read:
- The project's CLAUDE.md (root and any sub-folder one near the files you will change) and the memory index. They hold hard rules: who owns which column, where secrets live, which agent ID is live, what must never be committed. The `## Catatan proyek` section names every earlier output; if it is missing, create it with these lines: Jenis proyek, Sistem lama, Brief, Akses tool, Izin, Dummy, Aksi terlarang, Penerima alert, PRD, Desain, Security review, Deploy, Tes, E2E, Go-live, Hal terbuka (unknown values as `[BELUM]`; lines for a stage that does not apply as `tidak perlu` with the reason, for example "Akses tool: tidak perlu, tidak ada tool internal").
- Read the earlier outputs that exist: `docs/brief.md`, `docs/prd.md` (or the path on line **PRD**), `DESIGN.md` and `EXPERIENCE.md`, and the spike files (`spikes/00-findings.md`, plus `spikes/NN-<tool>.md` for each further tool). Use the builder skills the PRD's architecture section names (for example `gas-doc-engine`, `gas-notifikasi-wa-crm`). For a robot (chrome-extension, smart-agent-tool, or any code that calls an internal tool), build only the route the findings approved (API or browser), only on the hosts and with the roles the approval lists, and refuse the forbidden actions in code. A route or action not in the findings goes back to `tool-access` first.

## 1. Check the baseline and the gate

- Find how the project builds, tests and deploys (package.json scripts, deploy scripts, README). Run the test suite once before changing anything so you know the baseline.
- If the work touches production (live sheets, real emails, real stores), say so up front and plan to test on dummy data only. Line **Dummy** must name a test entity before you deploy; if it says `[BELUM]`, agree one with the user now (what it is, who creates it, how to recreate it) and record it.
- Check the gate from stage 3: line **PRD** shows written approval, or there is an approved story. On a system already live, a new feature or a changed business rule first updates the PRD (back to `prd-gas-internal`, or `bmad-method:bmad-prd` with the instruction `usecase-brainstorm` gives it, or, if it is missing, the 13 Final PRD sections of `prd-gas-internal`; a dated section, not a rewrite of the approved PRD); a bug fix or small change goes straight on here. If `docs/prd.md` exists but line **PRD** says `[BELUM]`, ask the user to confirm the approval in writing and record it; do not send the work back to stage 3 only for a missing record. With no approved PRD and more than a small fix, suggest stage 3 first. For a bug, reproduce it on the dummy entity before changing code.

## 2. Build with BMAD, plus the team's rules

Use `bmad-method:bmad-build` for slicing, coding and its own review loop. If it is not installed, slice the work yourself: riskiest unknown first, one line per slice saying what changes and how you will prove it.

Add these rules on top, because BMAD does not know this stack:
- **Business rules get tests first.** Write the rule as a test with the exact message users will see, then the code. A wrong price or a wrongly rejected file is the expensive bug here.
- **One rule, two places.** If the same rule lives in two codebases (for example a portal QC in JavaScript and a pipeline check in Python), change both in the same slice. Add or run a parity test that feeds both the same inputs and compares outputs.
- **Generated files.** If a file is built from sources (for example `backend/Index.html` built from `frontend/`), edit the sources and rebuild. Never hand-edit the output.
- **Secrets.** Keep them in Script Properties (see `gas-rahasia-script-properties`), secret folders or environment variables. Never print a token or cookie to check it; check its hash or a yes/no.
- Escape any server data before it goes into HTML.
- **Screens.** If the project has screens, build them to the project's `DESIGN.md` and `EXPERIENCE.md` (from `bmad-method:bmad-ux` in stage 3). No `DESIGN.md`? Say the screens are a draft and suggest running `bmad-method:bmad-ux` first. If it is not installed, write `DESIGN.md` (colours, type, components) and `EXPERIENCE.md` (flows, empty and error states) yourself and ask the user to approve them.

Ask the user only when a decision is theirs (behaviour, wording users see, data that will change). Pick sensible defaults for the rest and say which you picked.

## 3. Review and verify

- Run `bmad-method:bmad-code-review` (or the session's code-review skill; with neither, review the diff yourself for correctness, error handling and the business-rule tests) on the finished change. Fix real findings; list the ones you skip and why.
- **Screen review, every change to a screen.** Check it against `DESIGN.md`, then for accessibility (labels, contrast 4.5:1, 44 px touch targets, keyboard use) and phone width. Use `design:accessibility-review` and `design:design-critique`. Fix what blocks a user; list the rest. For screens many people will use, and only if the team installed anti-slop, a deeper check is `antislop-ui`, `antislop-human` (it has a contrast checker script) and `antislop-layoutmobile` together with their core `antislop`; they are large (about 120,000 characters together), so load them for the final review, not for every edit.
- **Security review, every change that touches login, secrets, personal data, permissions or HTML output.** Run the `security-review` skill. Check at least: no secret in code, logs, sheets or frontend; server data escaped before it goes into HTML; each action checks the caller's role; personal data not written to logs or sent to recipients outside the approved lists (line **Penerima alert** for alerts; the PRD's security section for business email such as invoices to merchants); the robot's forbidden actions are refused in code, not only in the prompt; a Chrome extension asks for no more permissions than the approval request lists. Fix every high finding before deploy. Record the result on line **Security review** of the `## Catatan proyek` section (date, version, findings, fixed or accepted by whom); `golive-ops` checks it.
- Run the full test suite, not only the new tests, plus every parity test.
- Check the real behaviour the narrowest safe way: a local mock, a dry-run mode, or the dummy entity in production. Quote the exact result (counts, status values, IDs from the system itself, not from a model's reply).

## 4. Deploy

Follow the project's deploy steps exactly. Patterns that recur:
- **Apps Script web app:** `clasp push`, then Deploy > Manage deployments > Edit > New version. A "New deployment" changes the /exec URL and breaks every link, so never use it for an update.
- **SMART agent:** upload the code files, then compute sha256 of each file on the agent and compare with the local file before releasing. A SMART model can retype IDs or content wrong, so never trust a value it echoes; compare hashes. Use the `smart-platform:smart-agentv2-*` skills for the platform calls; without them, follow the no-SMART-access path in the Inputs of `smart-autonomous-agent`.
- **Chrome extension:** Manifest V3. Raise `version` in `manifest.json` for every release. Build a zip from the source folder only (no secrets, no `node_modules`). Record its `version` and the zip's sha256 on line **Deploy**. Test by loading it unpacked in a clean Chrome profile. Find page elements by role, label or visible text, keep all selectors in one file, and stop with `UI_CHANGED` (plus a screenshot) when one is missing, never guessing another button. Request only the `permissions` and `host_permissions` the task needs, and match them to the approval request from `tool-access`. Hand it to the team by the agreed route (private Web Store listing, or a shared zip with unpacked install) and tell users how to update. Build three health commands the same way a SMART tool agent has them (see `smart-autonomous-agent`): `check` (is the robot signed in, and when does the session expire), `keepalive` (renew the session where the tool allows it), and `probe` (one harmless action on the dummy entity with a known result, used by the daily probe in `golive-ops`). Each writes `ALIVE`, `NEED_HUMAN` or `UI_CHANGED` where Ops can see it (a queue sheet column or an alert), not only in the browser console. An extension runs only while its Chrome is open. For the unattended mode (see `tool-access`): run it in the robot profile on an always-on machine; schedule `keepalive`, `probe` and the queue tick with `chrome.alarms`; let a small Apps Script monitor on the queue sheet (time trigger) send the alerts and the daily summary email, and alert when the extension has written nothing for longer than expected. Every queue row records the extension `version` that processed it. For the helper mode, `check` runs when the person opens it, and the daily probe is a short checklist the Ops owner runs each morning.
- **SMART agent without tool login (smart-agent-chat):** configure prompt, tools and knowledge base through the `smart-platform:smart-agentv2-*` skills (without them, see the no-SMART-access path in `smart-autonomous-agent`); test with realistic prompts through `smart-agentv2-session-operations`, and rerun the full eval set (`tests/agent-eval/`) after every change to the prompt, tools, model or knowledge base, before release; connect it to a test channel of the kind the PRD names (a test SeaTalk bot or test group, never the users' channel) and release through `smart-agentv2-publish-and-integrations`. Check the released version is the one tested.
- Caches (role caches, snapshots) can hide a change for minutes. Say how long.

After deploy, run one real check on the deployed system (open the /exec URL, run the agent's `check`, read the new row) and report what you saw.

Then run the project's smoke test, if it has one (`tests/smoke/`, made in `test-and-demo` A6): the key E2E scenarios on the dummy entity, with fresh labels. For a chat agent, run its eval set (`tests/agent-eval/`). A failure here means the deploy is not done: report it and roll back or fix before anything else.

No smoke test yet (a system built before this flow)? Create a minimal one now in `tests/smoke/`: the case you just fixed, on the dummy entity, as a script or a numbered checklist. Record it on line **Tes**; `test-and-demo` A6 grows it later.

## 5. Close the loop

- Update the `## Catatan proyek` section: line **Deploy** (version, date, smoke test result; sha256 of the SMART files or the extension zip), line **Tes** (where the smoke test or eval set lives), and **Hal terbuka**. Add any new hard rule elsewhere in CLAUDE.md. Save decisions the user made to memory.
- Commit only when the user says so. Show the file list first, use a clear message, and add the attribution line the session asks for.
- Final message, in Bahasa Indonesia: what is live, what was tested and how, what is not done, and what the user must do (for example deploy a new version, restore a role).

## Gate and hand off

Stage 4 passes when the tests pass, the security review has no open high finding, the change is deployed, and the real check plus the smoke test (or eval set) pass on the deployed version. Next stage: `test-and-demo` (stage 5) for the end-to-end test on dummy data, when the change adds or alters a flow. A small fix to a system already live needs only the smoke test above plus the case that caused the fix; say which you chose.

## When things break

Read the error, find the narrowest cause, fix it, and rerun. Do not retry the same failing call blindly. If a step needs a human (password, MFA, approval), stop and ask; never type passwords yourself.
