---
name: ship-internal
description: Carry an internal automation change (Google Apps Script web app, Chrome extension, SMART agent of any kind, Python pipeline) from approved PRD or story to a verified, deployed state. Hands the coding itself to bmad-build and review to bmad-code-review, and adds what they lack for this team's stack - project rules first, parity tests when one rule lives in two codebases, Apps Script "New version" deploys, SMART file sha256 checks, a real post-deploy check, CLAUDE.md update, and commit only with approval. Stage 4 (Bangun) of the team flow. Use it whenever the user says "kerjain", "coding-in", "implement", "build", "deploy", "lanjut bikin fiturnya", hands over a PRD or story, or asks to fix and ship a change, even if they don't mention deploying.
---

# Ship internal (stage 4: Bangun)

The user wants working software in production, not a diff. Done means three things, reported separately and honestly: tests pass, the change is deployed where it runs, and someone has seen it work.

Talk to the user in Bahasa Indonesia, short and plain. Code comments and docs follow the project's own language rule (check CLAUDE.md).

Project type decides the extra skill (the type comes from the stage 1 brief; if it is missing, ask):
- **web-app-gas:** this skill alone, plus `gas-*` skills for Apps Script details.
- **chrome-extension:** also `web-automation-builder` when it is a web-automation job (click, fill, upload in an internal tool with a Google Sheet queue).
- **smart-agent-tool** and **smart-agent-chat:** also `smart-autonomous-agent` (it says which of its parts apply to which kind).
- **pipeline-python:** this skill alone.

## 1. Load the rules before touching code

- Read the project's CLAUDE.md (root and any sub-folder one near the files you will change) and the memory index. They hold hard rules: who owns which column, where secrets live, which agent ID is live, what must never be committed.
- Find how the project builds, tests and deploys (package.json scripts, deploy scripts, README). Run the test suite once before changing anything so you know the baseline.
- If the work touches production (live sheets, real emails, real stores), say so up front and plan to test on dummy data only.
- Check the gate from stage 3: an approved PRD or story. If there is none and the change is more than a small fix, suggest `prd-for-gas` or `bmad-method:bmad-prd` first.

## 2. Build with BMAD, plus the team's rules

Use `bmad-method:bmad-build` for slicing, coding and its own review loop. If it is not installed, slice the work yourself: riskiest unknown first, one line per slice saying what changes and how you will prove it.

Add these rules on top, because BMAD does not know this stack:
- **Business rules get tests first.** Write the rule as a test with the exact message users will see, then the code. A wrong price or a wrongly rejected file is the expensive bug here.
- **One rule, two places.** If the same rule lives in two codebases (for example a portal QC in JavaScript and a pipeline check in Python), change both in the same slice. Add or run a parity test that feeds both the same inputs and compares outputs.
- **Generated files.** If a file is built from sources (for example `backend/Index.html` built from `frontend/`), edit the sources and rebuild. Never hand-edit the output.
- **Secrets.** Keep them in Script Properties (see `gas-rahasia-script-properties`), secret folders or environment variables. Never print a token or cookie to check it; check its hash or a yes/no.
- Escape any server data before it goes into HTML.
- **Screens.** If the project has screens, build them to the project's `DESIGN.md` and `EXPERIENCE.md` (from `bmad-method:bmad-ux` in stage 3). No `DESIGN.md`? Say the screens are a draft and suggest running `bmad-method:bmad-ux` first.

Ask the user only when a decision is theirs (behaviour, wording users see, data that will change). Pick sensible defaults for the rest and say which you picked.

## 3. Review and verify

- Run `bmad-method:bmad-code-review` (or the session's code-review skill) on the finished change. Fix real findings; list the ones you skip and why.
- **Screen review, every change to a screen.** Check it against `DESIGN.md`, then for accessibility (labels, contrast 4.5:1, 44 px touch targets, keyboard use) and phone width. Use `design:accessibility-review` and `design:design-critique`. Fix what blocks a user; list the rest. For screens many people will use, and only if the team installed anti-slop, a deeper check is `antislop-ui`, `antislop-human` (it has a contrast checker script) and `antislop-layoutmobile` together with their core `antislop`; they are large (about 120,000 characters together), so load them for the final review, not for every edit.
- **Security review, every change that touches login, secrets, personal data, permissions or HTML output.** Run the `security-review` skill. Check at least: no secret in code, logs, sheets or frontend; server data escaped before it goes into HTML; each action checks the caller's role; personal data not written to logs or sent to recipients outside the approved list; the robot's forbidden actions are refused in code, not only in the prompt; a Chrome extension asks for no more permissions than the approval request lists. Fix every high finding before deploy. Record the result (date, findings, fixed or accepted by whom) in CLAUDE.md; `golive-ops` checks it.
- Run the full test suite, not only the new tests, plus every parity test.
- Check the real behaviour the narrowest safe way: a local mock, a dry-run mode, or the dummy entity in production. Quote the exact result (counts, status values, IDs from the system itself, not from a model's reply).

## 4. Deploy

Follow the project's deploy steps exactly. Patterns that recur:
- **Apps Script web app:** `clasp push`, then Deploy > Manage deployments > Edit > New version. A "New deployment" changes the /exec URL and breaks every link, so never use it for an update.
- **SMART agent:** upload the code files, then compute sha256 of each file on the agent and compare with the local file before releasing. A SMART model can retype IDs or content wrong, so never trust a value it echoes; compare hashes. Use the `smart-platform:smart-agentv2-*` skills for the platform calls.
- **Chrome extension:** Manifest V3. Raise `version` in `manifest.json` for every release. Build a zip from the source folder only (no secrets, no `node_modules`). Test by loading it unpacked in a clean Chrome profile. Find page elements by role, label or visible text, keep all selectors in one file, and stop with `UI_CHANGED` (plus a screenshot) when one is missing, never guessing another button. Request only the `permissions` and `host_permissions` the task needs, and match them to the approval request from `tool-access`. Hand it to the team by the agreed route (private Web Store listing, or a shared zip with unpacked install) and tell users how to update.
- **SMART agent without tool login (smart-agent-chat):** configure prompt, tools and knowledge base through the `smart-platform:smart-agentv2-*` skills; test with realistic prompts through `smart-agentv2-session-operations`, and rerun the full eval set (`tests/agent-eval/`) after every change to the prompt, tools, model or knowledge base, before release; release through `smart-agentv2-publish-and-integrations`. Check the released version is the one tested.
- Caches (role caches, snapshots) can hide a change for minutes. Say how long.

After deploy, run one real check on the deployed system (open the /exec URL, run the agent's `check`, read the new row) and report what you saw.

Then run the project's smoke test, if it has one (`tests/smoke/`, made in `test-and-demo` A6): the key E2E scenarios on the dummy entity, with fresh labels. For a chat agent, run its eval set (`tests/agent-eval/`). A failure here means the deploy is not done: report it and roll back or fix before anything else.

## 5. Close the loop

- Update CLAUDE.md "status" or "open items" with what changed and any new rule. Save decisions the user made to memory.
- Commit only when the user says so. Show the file list first, use a clear message, and add the attribution line the session asks for.
- Final message, in Bahasa Indonesia: what is live, what was tested and how, what is not done, and what the user must do (for example deploy a new version, restore a role).
- Next stage: `test-and-demo` (stage 5) for the end-to-end test on dummy data, when the change adds or alters a flow. A small fix to a system already live needs only the smoke test above plus the case that caused the fix; say which you chose.

## When things break

Read the error, find the narrowest cause, fix it, and rerun. Do not retry the same failing call blindly. If a step needs a human (password, MFA, approval), stop and ask; never type passwords yourself.
