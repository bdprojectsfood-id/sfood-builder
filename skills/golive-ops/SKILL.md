---
name: golive-ops
description: Take a tested internal automation (Apps Script web app, Chrome extension, SMART agent, pipeline) live and hand it to Ops - cutover plan with date, freeze and rollback steps, a tested rollback, switching off the legacy system and its triggers, an Ops runbook in Bahasa Indonesia (Needs attention, NEED_HUMAN, alerts, who owns what, how to resolve), daily summary and monitoring, restoring temporary access changes, and a retrospective. Stage 6 (Go-live dan operasi) of the team flow; its gate is "Ops ready, rollback tested". Use it whenever the user says "go-live", "go live", "cutover", "rilis pertama ke prod", "serah terima ke Ops", "matikan sistem lama", "runbook", "monitoring", "retro", "insiden", "robot error", or asks what is left before a system runs on its own, even if they don't say "go-live".
---

# Go-live and operation (stage 6: Go-live dan operasi)

A system is live when Ops can run it without the builder. That means three things: the switch happens on a known date with a way back, the old system is really off, and Ops knows what each alert means and what to do about it.

Language: talk to the user in Bahasa Indonesia, short and plain. Everything people read (briefs, reports, guides, approval requests, runbooks) is in Bahasa Indonesia: short sentences, one idea each. Keep tool names, status values, column names, commands and errors exactly as the system writes them. Everything Ops reads (cutover plan, runbook, summaries) has one action per sentence.

## Inputs

**No project folder** (for example on claude.ai): give each output (the `## Catatan proyek` section, docs, tests, code) as a complete file for the user to save, and ask them to upload or paste it at the next stage. Steps that need a shell (`clasp push`, git, scripts) become a numbered guide the user runs; ask them to paste back the result line, and check it.

The `## Catatan proyek` section of CLAUDE.md (every line), `docs/e2e-report.md`, `docs/prd.md`, the spike files and `spikes/approval-request.md` when stage 2 ran, and `tests/smoke/` or `tests/agent-eval/`. Step 1 checks each of them.

## Ground rules

- Switching off a legacy system, deleting triggers and changing production access are hard to undo. Before each of those actions, state in full sentences what will change, and wait for the user to confirm.

## 1. Check the entry gate

Read the `## Catatan proyek` section of CLAUDE.md first; each check below names its line. Then confirm, with evidence, before planning the cutover:
- Stage 5 passed: `docs/e2e-report.md` (line **E2E**) shows every scenario PASS or accepted in writing, on the version you will release. For robot types it includes the `NEED_HUMAN` and `UI_CHANGED` scenarios.
- When line **Akses tool** is not `tidak perlu`: the tool-access approval (line **Izin**, `spikes/approval-request.md`) still covers production use, including the robot account and where its session is stored, and the spike files (`spikes/00-findings.md`, `spikes/NN-<tool>.md`) give the forbidden actions and the dummy entity. When stage 2 was skipped, take these from lines **Dummy** and **Aksi terlarang** and the PRD (`docs/prd.md`); missing spike files are then not a stop.
- The deployed version is the tested version (Apps Script deployment version, SMART file sha256 values, extension `manifest.json` `version` plus the zip's sha256).
- A security review (`security-review`, see `ship-internal` step 3) was done on this version, with no open high finding (line **Security review**). If there is no record of it, run it now.
- A smoke test (`tests/smoke/`) or, for a chat agent, an eval set (`tests/agent-eval/`) exists and passed on this version (lines **Tes** and **Deploy**).
- Robot types: the `probe` command exists (see `ship-internal` step 4 and `smart-autonomous-agent`); the daily probe in step 6 needs it.

If any is missing, stop and name the stage to go back to.

## 2. Cutover plan

If `engineering:deploy-checklist` is available, use it to draft the checklist, then make sure it holds these:
- **Tanggal dan jam** of the switch, and who is on hand (builder, Ops owner, tool owner contact).
- **Freeze:** from when no new input goes to the old system, and how users are told.
- **Langkah cutover:** numbered, one action each, with the check that proves it worked.
- **Langkah rollback:** numbered, with the trigger to use it (for example "more than N items in `Needs attention` within 1 hour", "login `NEED_HUMAN` not fixed in 30 minutes") and who decides.
- **Data in flight:** what happens to items the old system has half done.
- **Data migration**, when the old system holds data the new one needs (member lists, history, settings): for Apps Script on Sheets, use `gas-migrasi-database` (import module that is safe to rerun, dry run first, delta sync up to cutover). For other stores, follow the same pattern: dry run with counts, real run, compare counts and a sample of rows, then a last delta sync during the freeze. Never delete the old data; keep it read-only.
- **Rollback by type:** Apps Script, redeploy the previous version on the same deployment; SMART agent, release the previous version or disable its triggers; Chrome extension, ship the previous zip and ask users to update or remove the extension; pipeline, disable the schedule and restore the previous script.

Test the rollback before the cutover date: run it on the dummy entity or in the test profile, and record the time it took. The gate does not pass on an untested rollback.

Save the plan as `docs/cutover.md` and publish it as a page the user can share.

## 3. Cut over

On the date, go step by step and report each step's check:
- Release the production configuration (Apps Script "New version" on the existing deployment; SMART agent release with the PRODUCTION prompt, still on the test channel; extension version shared with users; see `ship-internal`). Steps a person must do (clicks in a console, user installs) get a guide page in the team layout.
- The production configuration may differ from the tested one only in environment values (PRODUCTION prompt line, production sheet, triggers). Right after release, run the smoke test or the eval set against it once, before real users or real items reach it. Only when it passes, connect the users' channel (for example the SeaTalk bot) or turn on the real queue.
- Turn on the production triggers (robot account, user's time zone, no expiry).
- Watch the first real items end to end, as in `test-and-demo` A4-A5, and report them.

## 4. Switch off the legacy system

Start from line **Sistem lama**. No legacy system (a new tool, or a manual process that just stops)? Write that in the cutover plan, tell the people who did the manual work when to stop, and skip to step 5.

List everything the old system runs: time triggers, form triggers, scheduled scripts on laptops, cron jobs, old SMART agents, shared sheets with formulas that still write. For each, write: where it is, who owns it, how to switch it off, and how to switch it back on (part of the rollback).

Switch them off one at a time, after confirmation, and check each one is really off (trigger list empty, no new rows after the next scheduled time). Keep the old code and data read-only for the agreed period; do not delete them.

## 5. Ops runbook

Write `docs/runbook-ops.md` in Bahasa Indonesia for Ops, who did not build the system (a system live before this flow may have none; write it now, or update the existing one):
- **Gambaran singkat:** what the system does, its schedule, where to see its state (Jobs and Events tabs, tracker), in a few lines.
- **Siapa pegang apa:** owner of the system, of the robot account, of the tool, of the sheet; how to reach each.
- **Status dan artinya:** every status the system writes (for example `Needs attention`, `NEED_HUMAN`, `SCHEDULED`, `Complete`) with what it means and whether action is needed.
- **Kalau muncul alert:** one row per alert: what you see, likely cause, what to do, when to escalate. `NEED_HUMAN` always means a human signs the robot in again in its own profile; nobody shares or stores the password.
- **Laporan dari pengguna:** where users report a problem (one channel or form), what Ops asks for (what they did, when, the label or ID, a screenshot), and how Ops checks the Jobs and Events tabs first. A real bug goes to the builder, who reproduces it on the dummy entity, finds the cause (with `engineering:debug` if available; otherwise reproduce, read the run log and the Events tab, and change one thing at a time), fixes it through `ship-internal`, and adds the case to the smoke test or eval set so it cannot come back.
- **Kalau tool berubah tampilan** (robot types only: chrome-extension, smart-agent-tool): the robot stops with `UI_CHANGED` and alerts Ops. Ops does not retry by hand. The builder compares the new page with the old one, fixes the selector or API call, runs the smoke test on the dummy entity, then redeploys. Items in the queue wait; nothing is lost.
- **Aksi yang dilarang:** the forbidden actions, copied from the spike files, `spikes/00-findings.md` (and `spikes/NN-<tool>.md` for each further tool), and line **Aksi terlarang** (from the PRD when stage 2 was skipped). If the two differ, stop and ask which one is right.
- **Knowledge base** (chat agents): who updates which source, on which day, and how to check the agent picked it up (run the eval set).
- **Cek kesehatan:** how to ask for a health check (the agent's `check`, last tick results, newest state files) and what a healthy result looks like.
- **Rollback:** a pointer to `docs/cutover.md` and who may decide it.

Walk the Ops owner through it once (or get them to read it and confirm). The gate needs their "siap".

## 6. Monitoring

- A daily summary email to Ops: items processed, items in `Needs attention`, login state and session expiry, last successful run.
- An alert for every `Needs attention`, `NEED_HUMAN` and `UI_CHANGED`, to the recipients on line **Penerima alert** only (approved in stage 2; if stage 2 was skipped, the recipients the Ops owner agreed to in writing, which you then record on that line).
- For a SMART agent, use `smart-platform:smart-agentv2-session-debugging` when a run fails and the cause is unclear (if it is missing, read the agent's session history and run log).
- **Daily probe** (robot types): once a day, before working hours, the robot does one harmless action on the dummy entity (for example read its price, or upload its current price) and checks the result. A failure (`NEED_HUMAN`, `UI_CHANGED`, wrong value) alerts Ops before real work fails. For a chat agent, the probe is three eval questions with known answers.
- Agree how long the builder watches the summaries before handing over fully (for example one week).

## 7. Restore temporary changes

List every temporary change made during build, test and demo: extra roles given to people or the robot, test triggers, shared links, dummy files left open, debug flags. Restore each one after confirmation and record it. Keep demo and test records the user wants as evidence.

## 8. Retrospective

After the watch period, run `bmad-method:bmad-retrospective` if available; otherwise write a short retro in Bahasa Indonesia: what went well, what hurt, what to change in these skills, and the real numbers against the success measures (the brief from stage 1, or the PRD when there is no brief). Save new team rules to memory, and suggest changes to the team skills where a stage missed something.

## Gate and hand off

The gate passes only when both are true:
- the Ops owner said "siap" after reading the runbook, and
- the rollback was tested and its time recorded.

Record on line **Go-live** of the `## Catatan proyek` section: go-live date, version, legacy system state, `docs/cutover.md`, `docs/runbook-ops.md`, Ops owner. Move what is still open to **Hal terbuka**. Final message: what is live, what is off, what Ops watches, and what is still open.

## After go-live: where a change goes back in

Write this in the runbook too, so Ops and the builder route requests the same way:
- **Bug or wrong result:** reproduce on the dummy entity, then `ship-internal` (stage 4), then the smoke test; add the case to the smoke test or eval set.
- **Small change** (a label, a recipient, a schedule): `ship-internal` (stage 4), smoke test.
- **New feature or changed business rule:** update the PRD first (`prd-gas-internal`, or `bmad-method:bmad-prd` with the same instruction `usecase-brainstorm` gives it, or, if it is missing, the 13 Final PRD sections of `prd-gas-internal`; stage 3, written approval, line **PRD**), then stages 4 and 5 for the changed flow, then a short cutover with rollback here.
- **New internal tool, new route, or new robot action:** `tool-access` (stage 2) first, because the old approval does not cover it; it also updates line **Jenis proyek**. Then the PRD update as above, then stages 4 to 6.
