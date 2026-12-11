---
name: test-and-demo
description: Prove a deployed internal automation works end to end and show it to stakeholders. Part A runs an end-to-end test through the real entry point (web form, portal, sheet) to the final system of record (for example Food Admin) on dummy data the skill creates, labels and tracks, with evidence in Bahasa Indonesia. Part B prepares a live demo - health check, demo and rehearsal files, dry run, and a step-by-step guide page in simple Bahasa Indonesia for a presenter who does not know the project. Stage 5 (Uji dan demo) of the team flow. Use it whenever the user says "test end to end", "uji E2E", "coba dari awal sampai akhir", "bikin data dummy", "pastikan jalan di prod", "demo", "live demo", "presentasi ke bos", "panduan demo", "siapin demo", or asks if a system is ready to show, even if they only say "test" about an internal automation.
---

# Test and demo (stage 5: Uji dan demo)

Two jobs that share the same dummy data and the same safety rules:
- **A. E2E test:** evidence a non-engineer can trust: "this file, sent this way at this time, ended in this state in the real system". Unit tests do not prove that; only the real entry point and the real sink do.
- **B. Demo:** a live demo fails on small things (an expired login, a file already sent, a step the presenter does not understand, a wait nobody explained). Remove each of those first, then hand the presenter a guide they can follow without knowing the project.

Run A before B. A demo of an untested flow is a gamble.

Language: talk to the user in Bahasa Indonesia, short and plain. Everything people read (briefs, reports, guides, approval requests, runbooks) is in Bahasa Indonesia: short sentences, one idea each. Keep tool names, status values, column names, commands and errors exactly as the system writes them. Keep UI labels and IDs exactly as the app shows them.

## Inputs

**No project folder** (for example on claude.ai): give each output (the `## Catatan proyek` section, docs, tests, code) as a complete file for the user to save, and ask them to upload or paste it at the next stage. Steps that need a shell (`clasp push`, git, scripts) become a numbered guide the user runs; ask them to paste back the result line, and check it.

- Find the dummy entities on line **Dummy** of the `## Catatan proyek` section in CLAUDE.md (also `spikes/00-findings.md` (and `spikes/NN-<tool>.md` for each further tool) and PRD section on acceptance tests, `docs/prd.md`): a test store, test merchant, test promotion, test sheet. Only these may be touched. If none is recorded, stop and ask the user to create one, then record it on line **Dummy**. Do not test on a real entity.
- Take the scenarios from the PRD's acceptance test section (`docs/prd.md`) as the starting list; add the ones below that it misses.
- Lines **Jenis proyek** (which entry point applies, below) and **Deploy** (the version under test, with its sha256 when the stack has one).

## Ground rules (both parts)

- Use values that cause no real change (for example the dummy store's current price), so an upload changes nothing even if it succeeds.
- List the forbidden actions (Confirm on a conflict, delete a task) and never do them.
- If the system is in production and emails real people, check who receives test emails. Use the tester's own account as the submitter.

## Entry point by project type

- **web-app-gas:** the web form or portal, then the sheet or system of record. For a job started by a time trigger (for example a monthly invoice run), run its handler once by hand, or with a one-off test trigger, on the dummy entity only, then read its output (sheet row, PDF, email to the tester).
- **chrome-extension:** the extension's own button or queue row in the real tool (a dummy entity), then the tool's result page. Test in a clean Chrome profile.
- **smart-agent-tool:** the trigger or the queue row, then the tool.
- **smart-agent-chat:** a real chat message to the released agent, through the same kind of channel users will use (the test bot or test group from stage 4), then the answer. Scenarios: normal question, question outside its scope, missing knowledge, a request for a forbidden action, a long or messy input. Judge each answer against a written expected answer. Save the questions and expected answers as the agent's eval set in `tests/agent-eval/`, so they can be rerun after every change.
- **pipeline-python:** the scheduled run or its command, then the output file or sheet.

Everything below uses "entry point" and "final sink" in this sense.

## Part A: End-to-end test

### A1. Design scenarios

If `bmad-method:bmad-qa-generate-e2e-tests` is available, use it to draft automated tests for the parts that can run without the real sink. The scenarios below still run by hand on the real system.

One scenario per path, each with a label like `E2E-01`:
- happy path (all rows pass, every upload succeeds),
- partial reject (some rows fail a rule, the rest go through),
- file reject (the whole file is refused at the entry point, for example two dates in one file),
- time-related cases (a future date, a cut-off time),
- a restart or retry in the middle (the system must not repeat a finished action),
- robot types only (chrome-extension, smart-agent-tool): **login lost**, by running the robot in a profile or with a session that is signed out; expect status `NEED_HUMAN`, an alert to the approved recipients, and no action on the tool;
- robot types only: **page changed**, by pointing one selector or endpoint at a name that does not exist (in the test build only); expect `UI_CHANGED` with a screenshot, an alert, the item left in the queue, and no guessed click;
- anything the latest change touched.

These two failure scenarios prove the alerts Ops will depend on in `golive-ops`. Restore the session and the selector after the test, and say so in the report.

For each scenario write: input, expected result at each stage, and where you will read it.

### A2. Create labeled test data

Create each test file with a script, not by hand, so it can be recreated: a title containing the label, the dummy entity, the scenario rows, and the date. Keep a map of label to file ID in a scratch file. Verify each file by reading it back (title and key cells) rather than trusting an ID echoed by an agent or model.

Each file can usually be sent once (sending locks or consumes it). For a rerun, create a new label (`E2E-10`), never reuse a sent one.

### A3. Dry run, then send

- Run the entry point's own check without sending (for example the portal's "Cek file"), save the visible result and a screenshot, and compare with the expectation.
- Only then send, through the same UI a real user uses. Record the send time.

Drive the browser over CDP (claude-in-chrome, browser-use or Playwright) when the user's own signed-in Chrome is available; otherwise ask the user to click and tell you when.

### A4. Monitor every stage

Write a small polling script that reads the state the system exposes (tracker row by label, Jobs tab, Events tab) every minute and prints only changes, with the time. Stop when every scenario reaches a final state or a time limit passes. Know the system's schedule (for example a tick every 5 minutes, slower at night, a scheduled step at 01:10) so a normal wait is not called a failure.

### A5. Check the final sink

Confirm in the system of record that the action really happened: the operation ID, the status (for example `Preprocessed`, `SCHEDULED`, `Complete`), and that the values match. Also check side effects: remark written back, email received, status in the user-facing list.

### A6. Report

One table, one row per scenario: label, what it tests, expected, actual, evidence (op ID, timestamps, status), PASS/FAIL. Then:
- failures with the exact error and the likely cause,
- anything left in an attention state on purpose (keep it as a record unless the user says otherwise),
- what to clean up and who does it.

Save the report as `docs/e2e-report.md` (keep production sheet IDs out of it if project rules forbid committing them), set line **E2E** in the `## Catatan proyek` section (path, date, tested version with its sha256 from line **Deploy**, PASS count, accepted FAILs and who accepted them), and save the key facts to memory.

Then turn the passing scenarios into a smoke test that can be rerun without you: the A2 data script, the send step, and the A4-A5 checks, in `tests/smoke/`, each run with fresh labels on the dummy entity. Keep it short (the happy path plus one reject usually), so it fits after every deploy. `ship-internal` runs it after each deploy and `golive-ops` checks it exists. Record its path on line **Tes**. If a step can only be done by hand, write it as a numbered checklist in the same folder instead. Do not fix and retest silently: report the failure first, then propose the fix (back to `ship-internal`).

## Part B: Demo

### B1. Health check (do it, don't describe it)

One line per part the demo passes through, with evidence:
- login of every robot or agent in the flow (for example a driver `check` returning `ALIVE`, and when the session expires),
- the last scheduled run and whether every step passed,
- the presenter's own access (role, cache delay),
- the time window: when the scheduler runs, cut-off warnings, what happens at night.

If anything fails, fix it or tell the user before writing the guide.

### B2. Demo files and rehearsal files

Ask the demo date first; date-bound inputs must match the demo day so the flow runs immediately.

Make, on dummy data only, with the same script as A2:
- one file the entry point rejects (it can be shown many times, since it cannot be sent),
- one main file that shows the full path, ideally with one passing row and one rejected row,
- one small backup file that takes the fastest path,
- rehearsal copies of the main and backup files (for example `DEMO-TEST-01`), because each file can usually be sent only once.

Verify each file by reading it back, then dry-run each one through the entry point's check without sending, and note the exact text the presenter will see.

No files in this project type? Prepare the inputs instead: for a chat agent, 3 to 5 prepared questions from the eval set (one normal, one out of scope, one that shows "tidak tahu"), each with the answer to expect; for a pipeline, a dummy input and the output to show. The guide's Salin buttons then copy these inputs.

### B3. Write the guide

Audience: a presenter who has never seen the project. Language: Bahasa Indonesia in simplified-technical style (ASD-STE100 spirit): one action per sentence, mostly under 20 words, active voice, imperative, no project jargon. Keep UI labels exactly as the app shows them and put them in a label chip.

Content:
- Header: what the system does in 2-3 sentences; four facts (valid date, start-before time, duration, last check time).
- **Sebelum** (about 30 minutes before): open the app and confirm the right view; open the tabs to show; the files with Salin link and Lihat buttons; an optional rehearsal with the rehearsal files; time check; things not to touch (robot windows).
- **Saat demo**: numbered steps. Each step has one action, a grey info box with **Tempat** (which tab, menu or button), **Akun** (whose account; the robot has its own and its window stays untouched) and **Perlu tahu** (what can go wrong), the buttons it needs (copy buttons repeated inside the step so the presenter never scrolls), a green "Hasil yang benar" box with the exact expected text, and a violet (not red: red means danger) "Ucapkan" line with one or two sentences to say. Tick boxes work and show "x dari N langkah selesai"; the current step is marked "Sekarang". The send step starts a timer; the wait step shows the timer with the clock time for each milestone and a message that changes as time passes, turning red at the point where the backup should be used.
- **Ada masalah?**: a two-column table with headers "Yang Anda lihat" and "Yang Anda lakukan". The timer stays visible (header chip or sticky bar) on every step once started. Include the forbidden actions (never Confirm, never delete), the backup path, and who to call.
- **Sesudah**: check the final result, restore any temporary access change (button to open the sheet, copy button for the value), report the result (copy button with a report template), and "jangan kirim ulang file demo".
- **Istilah**: 6-8 plain definitions.

Layout (chosen by the user, option C): two columns on a wide screen.
- **Left, scrolls:** header (title, date, start-before time, duration, "x dari N langkah selesai"), three tabs (Sebelum, Saat demo, Sesudah), then the step cards. Each card shows number, title, the Tempat/Akun/Perlu tahu box, "Hasil yang benar", "Ucapkan", and a tick box (44 px target). The first unticked step gets a blue outline and the label "Sekarang"; done steps fade and show a check mark.
- **Right, fixed panel (about 360 px), never scrolls away:** the timer (large clock, message that changes with time, clock times for each milestone, Mulai timer button, turns red at the backup point); the demo files with one Salin link button each (DITOLAK, UTAMA, CADANGAN); the "Ada masalah?" list.
- Narrow screen (under about 900 px): the panel moves above the steps.
- Reference (only when the plugin folder is available; the layout above is complete without it): `guides/panduan-pasang-plugin.html` in the sfood-automation plugin is a working page in this layout (step cards, fixed panel with Salin buttons, "Ada masalah?", localStorage ticks). Add the timer and the three tabs for a demo.

Interaction details: copy buttons use the Clipboard API inside the click handler with a textarea fallback and a short "Tersalin" confirmation; links open in a new tab; tick boxes and the timer start time are kept in localStorage with try/catch; every value inserted into HTML is escaped.

### B4. Publish and hand over

Publish the guide as an artifact (private to the user) and keep a local copy outside the repo if it contains production sheet IDs, since project rules often forbid committing IDs. Tell the user: the link, the files and what each one shows, the start-before time, and what to undo after the demo. Save the demo date, files and guide link to memory.

After the demo, if `product-management:stakeholder-update` is available, offer a short update for stakeholders built from the A6 report and the demo result.

## Gate and hand off

Stage 5 passes when every E2E scenario is PASS (or each FAIL is accepted in writing by the user) and, for a new system, the demo is done or scheduled with a checked guide. A change to a system already live needs a demo only if the user asks for one. Next stage: `golive-ops` (stage 6).
