---
name: smart-autonomous-agent
description: Build and ship a SMART platform agent of either kind - a chat or report agent with no tool login, or an agent that operates an internal web tool (for example Food Admin, MIS, FOMS) on its own, 24/7, with a robot account whose login renews itself, scheduled triggers, health checks, retries and Ops alerts, so no human has to log in day to day. Part of stage 4 (Bangun); expects the tool-access gate (stage 2) to be passed. Covers session seeding, the driver script (check / keepalive / renew / action), safe secret handling, deploying and verifying files on the agent, triggers, and speed tuning. Use it whenever the user wants an agent or robot that logs in to an internal tool, runs unattended, "jalan 24 jam", "auto login", "tanpa bantuan manusia", or wants to move a laptop automation onto SMART, even if they don't say "SMART".
---

# SMART agent: chat agents and autonomous tool agents (stage 4: Bangun)

An unattended agent fails in three ways: its login dies, it does something irreversible by mistake, or it fails silently. Design against all three from the first day. Speed comes after that.

Language: talk to the user in Bahasa Indonesia, short and plain. Everything people read (briefs, reports, guides, approval requests, runbooks) is in Bahasa Indonesia: short sentences, one idea each. Keep tool names, status values, column names, commands and errors exactly as the system writes them.

## Inputs

**No project folder** (for example on claude.ai): give each output (the `## Catatan proyek` section, docs, tests, code) as a complete file for the user to save, and ask them to upload or paste it at the next stage. Steps that need a shell (`clasp push`, git, scripts) become a numbered guide the user runs; ask them to paste back the result line, and check it.

- Line **Jenis proyek** in the `## Catatan proyek` section of CLAUDE.md (or `docs/brief.md`): smart-agent-chat or smart-agent-tool. The table below says which parts apply.
- `docs/prd.md`: the job, the channel, the forbidden actions and the alert recipients.
- For smart-agent-tool: the spike files and the approval from `tool-access` (part 1 checks them).

If the `smart-platform` skills are missing, use the SMART MCP tools directly (start with their `get_guide_*` tools). If the session has no SMART access at all, write the prompt, tool list, knowledge sources and files, plus a step guide in the team layout that the user follows in the SMART web UI, and verify each value they paste back (sha256 for files).

This skill runs inside `ship-internal` (stage 4). It does not replace that skill's review, security review and record steps.

## Ground rules: what "no human needed" means (smart-agent-tool)

Day-to-day running is fully automatic: the agent keeps its session alive and renews it on its own (in an earlier project this was proven with an hourly keepalive and a logged `login: RENEWED` after 24 hours). Two moments still belong to a human, and the skill keeps them there on purpose:
- the very first login of the robot account, and
- any password or MFA challenge the tool raises later (the agent reports `NEED_HUMAN` and alerts Ops).

Do not store passwords, TOTP seeds or MFA backup codes to get past MFA, and do not script a way around it: that defeats a security control and usually breaks company policy. If the tool offers an official non-interactive route (API key, service account, OAuth client with refresh token approved by the tool owner), prefer it over a browser session and ask the user to get it approved. Before any of this, confirm the user has approval from security and the tool owner for a robot account to access the tool and for its session to be stored on SMART.

## Which parts apply to your agent

Two kinds of SMART agent use this skill. Check line **Jenis proyek**.

| Part | smart-agent-chat (no tool login) | smart-agent-tool (logs in to a tool) |
|---|---|---|
| A. Define the job and the limits | yes | yes |
| 1. Access gate | skip | yes |
| 2. Seed the session | skip | yes |
| 3. Driver script | skip | yes |
| 4. Deploy to the agent | yes | yes |
| 5. Triggers and monitoring | daily probe (three eval questions) and summary; more only if it runs on a schedule | yes |
| 6. Make it fast | only if slow | yes |
| 7. Prove it end to end | yes | yes |

A combined type (for example `smart-agent-chat + smart-agent-tool`) follows the smart-agent-tool column.

## A. Define the job and the limits (both kinds)

- Write the agent's job in one sentence, who talks to it or what triggers it, and what a good answer or result looks like.
- Write the forbidden actions and out-of-scope topics into the prompt, and state the environment (TEST or PRODUCTION).
- Pick its tools and knowledge bases with `smart-platform:smart-agentv2-tool-and-kb-discovery`. Create and configure it with `smart-agentv2-agent-creation` and `smart-agentv2-agent-configuration`. Turn on only the runtime capabilities it needs (`smart-agentv2-runtime-capabilities`).
- Tell the agent what to do when it does not know: say so and name who to ask. Never let it guess a price, ID or policy.
- Knowledge base owner: who updates each source, how often, and how a change reaches the agent. A stale knowledge base gives confident wrong answers; put the owner and the update day in CLAUDE.md and in the Ops runbook.
- Keep an eval set in the project (`tests/agent-eval/`): each question with the expected answer or the rule a good answer meets, covering normal questions, out-of-scope questions, missing knowledge and requests for forbidden actions. Rerun all of it after every change to the prompt, tools, model or knowledge base, and before every release. A change that makes an old question fail is not released.
- A chat agent that stops here still goes through parts 4 and 7: deploy, then prove it with real messages.

## 1. Start from a passed access gate (smart-agent-tool only)

The spike, the robot account, the session export and the approval belong to the `tool-access` skill (stage 2). Before building the agent, confirm these exist; if not, run `tool-access` first:
- `spikes/00-findings.md` (or `spikes/NN-<tool>.md` for a further tool) with verdict **bisa** or **bisa dengan syarat** (conditions met), the API endpoints, the forbidden actions and the dummy entity (also on lines **Akses tool**, **Dummy** and **Aksi terlarang** of the `## Catatan proyek` section in CLAUDE.md).
- Written approval from security and the tool owner (required for MIS/FOMS).
- A dedicated robot account and its exported `storage_state`, ready to upload.

## 2. Seed the session on the agent (smart-agent-tool only)

- Send the session to the agent's `secret/` folder through the gateway file upload plus the agent file write operation, never as a chat or session attachment (attachments can reach the model). Delete the local copy after.
- Put the robot's Google API token (Sheets, Drive, Gmail) in the same secret folder.
- Run `check` (part 3) once right after seeding and confirm `ALIVE` before scheduling anything.

## 3. Driver script (smart-agent-tool only)

One script (for example `driver.py`) with subcommands, each printing a single final line `RESULT {json}` so it is easy to read back:
- `check`: open the tool with the stored state, report `ALIVE` or `NEED_HUMAN`, and save the refreshed state.
- `keepalive`: same as check, scheduled often enough to stay inside the session lifetime.
- renew inside every command: when the tool bounces to SSO, follow the SSO with the stored Google session; log `login: RENEWED` or `login: ALREADY` with the expiry time.
- the action commands (upload, export, read status), each with `--dry-run`, an idempotency key so a retry never repeats a done action, and a hard refusal of the forbidden actions.
- Retries: a small fixed number (for example 3), spaced out; after that mark the item `Needs attention` and alert Ops by email. A stale claim (older than about 30 minutes) is released and counts as an attempt.
- Log every run to a file on the agent and the important events to a sheet (Jobs/Events tabs) so humans can see state without logging in.
- **Survive UI changes.** Prefer the API found in the spike over the page. Where you must use the page, find elements by role, label or visible text, never by long CSS paths or position. Keep all selectors in one place in the driver. When an expected element is missing, stop with `UI_CHANGED`, save a screenshot and the page HTML to the log folder, and alert Ops; never guess another button.
- A `probe` subcommand: one harmless action on the dummy entity with a known result, used by the daily probe in `golive-ops`.

## 4. Deploy to the SMART agent (both kinds)

Use the SMART agent skills (`smart-agentv2-*`) for the platform calls. Patterns that matter:
- Layout on the agent: code in one folder, secrets in `secret/`, state in a state folder per profile (test and prod apart).
- After upload, compute sha256 of each file on the agent and compare with local. Never copy an ID or value from the SMART model's reply into code without this kind of check; the model can retype it wrong.
- The SMART model often returns only the last line of a command's output, and session history may not keep tool output. Make each command print one line (pipe through `tr '\n' ' '`) and ask the model to reply with that line verbatim.
- The agent prompt should state the environment (TEST or PRODUCTION) and the forbidden actions, then be released.

## 5. Triggers and monitoring

- Triggers created by the robot account, in the user's time zone, with no expiry: a frequent tick during working hours (for example every 5 minutes 07-23), a slower one at night (hourly), and an hourly keepalive.
- A daily summary email and an Ops alert for every `Needs attention`, every `NEED_HUMAN` and every `UI_CHANGED`.
- A daily `probe` trigger before working hours, so a dead login or a changed page is found before real work fails.
- A health check the user can ask for any time: `check` result, the last few tick results, and the newest state files. Note that the sandbox may show file times in UTC.

## 6. Make it fast

- Prefer API calls over page clicks; batch rows into one upload file instead of one action per row.
- Reuse one browser context per run; block images and fonts.
- Run independent lanes in parallel where the tool allows (for example Base and Slash uploads), but serialize anything that can conflict.
- Keep the tick short and idempotent: do the queued work, write state, exit. Long waits become scheduled work (`notBefore`) picked up by a later tick.

## 7. Prove it end to end (both kinds)

For a chat agent, send realistic messages to the released agent (see "Entry point by project type" in `test-and-demo`) and compare each answer with a written expected answer. Use `smart-agentv2-session-debugging` when an answer is wrong and the cause is unclear (if it is missing, read the session history and the run log).

For a tool agent, run the flow on the dummy entity through the real entry point, from submit to final status, including a deliberate failure and a restart in the middle (the idempotency key must stop a second upload). The `test-and-demo` skill (stage 5) describes this, including the `NEED_HUMAN` and `UI_CHANGED` failure scenarios. Record the result on line **E2E** of the `## Catatan proyek` section in CLAUDE.md (report in `docs/e2e-report.md`). Release and cutover go through `golive-ops` (stage 6).

## Gate and hand off

This skill's part of stage 4 passes when the files on the agent match the local sha256 values, the released version is the tested one, and the eval set (chat) or the dummy-entity flow with a deliberate failure and a restart (tool) passes. Then return to `ship-internal` step 5 to record, commit and report. Stage 5 is `test-and-demo`.
