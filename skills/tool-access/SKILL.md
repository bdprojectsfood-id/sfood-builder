---
name: tool-access
description: Prove that a robot can reach an internal web tool (for example Food Admin, MIS, FOMS) before anyone designs or builds on it - spike one tool at a time (login type, session lifetime, the API behind the pages, irreversible actions, a dummy entity), prove login plus one harmless action on the dummy entity, write a filled approval request in Bahasa Indonesia for security and the tool owner, and set up the robot account and secret storage. Stage 2 (Akses tool) of the team flow; its gate is "login proven + written approval". Use it whenever the user asks "bisa diakses robot nggak", "cek akses", "spike", "login otomatis ke tool X", "minta izin security", "akun robot", or a brief or PRD depends on an internal tool nobody has automated yet, even if they don't say "access".
---

# Tool access (stage 2: Akses tool)

Most automation projects die on access, not on code: no account, no API, a login that expires every hour, or no approval. This stage finds that out in a day, before a PRD is written around a tool the robot cannot reach.

Language: talk to the user in Bahasa Indonesia, short and plain. Everything people read (briefs, reports, guides, approval requests, runbooks) is in Bahasa Indonesia: short sentences, one idea each. Keep tool names, status values, column names, commands and errors exactly as the system writes them. Also keep URLs, endpoints and cookie names exact.

## Inputs

**No project folder** (for example on claude.ai): give each output (the `## Catatan proyek` section, docs, tests, code) as a complete file for the user to save, and ask them to upload or paste it at the next stage. Steps that need a shell (`clasp push`, git, scripts) become a numbered guide the user runs; ask them to paste back the result line, and check it.

- `docs/brief.md` (stage 1): the tools marked "perlu izin" and the first task.
- The `## Catatan proyek` section of CLAUDE.md (line **Jenis proyek**), spike files already in `spikes/`, and memory.

Skip this stage when the project touches no internal tool (for example a SMART chat agent on its own knowledge base, or a pipeline on the team's own sheets). A Chrome extension still needs this stage: the tool owner must agree, and the extension's permissions go into the approval request. Decide its run mode first, because it changes steps 3 to 5:
- **helper:** a person clicks it while working, in their own signed-in session. No robot account and no session export; the approval lists who may install it.
- **unattended:** it works a queue on its own, in a dedicated robot account's own Chrome profile on an always-on machine. The session stays in that profile (no `storage_state` export). Steps 3 and 5 apply as for any robot, without the export.

## Ground rules (never break these)

- Never store passwords, TOTP seeds or MFA backup codes. Never script a way around MFA or a captcha.
- Never type a password yourself. A human signs in; you work with the session after that.
- First login and every password/MFA challenge stay with a human, permanently. Automation may only renew a session the tool itself allows to renew.
- During the spike, touch only the dummy entity. Do not click irreversible actions (Confirm, Delete, Publish, Submit to merchant) at all.
- Do not let session files, cookies or tokens reach chat, logs or the repo. Check them by hash or yes/no.
- For MIS, FOMS or any tool holding PII or money: no robot use beyond the spike until the written approval in step 4 exists.

## 1. Scope the spike

Ask, in one message, only what you cannot find in CLAUDE.md, the brief or memory:
- Which tool, which URL, and which single task the robot must do first.
- Who owns the tool (team and person) and who in security approves robot access.
- Is there a dummy entity (test store, test merchant, test promotion)? If not, ask the tool owner for one before going further.

Spike one tool at a time. A second tool gets its own spike file.

## 2. Spike the tool

Work in the user's own signed-in Chrome (claude-in-chrome or browser-use; or Playwright `connect_over_cdp` on a debug port). No browser tools in this session: guide the user through DevTools > Network, ask them to paste the request lines with cookie and token values removed, and turn step 3 into a script the user runs and whose `RESULT` line they paste back. Answer each question and note the evidence:

1. **Login type:** Google SSO, own password, MFA (which kind)? What happens when the session ends: bounce to SSO, error page, silent logout?
2. **Session lifetime:** which cookies matter, their expiry, and what renews them (any request, a refresh endpoint, a new SSO round trip). If you can, leave a session idle and check again later.
3. **API behind the pages:** do the task by hand and read the network requests. Note endpoint, method, auth header or cookie, request shape and response shape. Calling these endpoints is faster and steadier than clicking. Never call a write endpoint on a real entity.
4. **Official route:** does the tool offer an API key, service account or OAuth client? If yes, this is the preferred route; ask the tool owner for it instead of a browser session.
5. **Irreversible actions:** list every button or endpoint that cannot be undone. These become forbidden for the robot unless the user decides otherwise in writing.
6. **Dummy entity:** its ID, what is safe to change on it, and what value makes an action a no-op (for example its current price).
7. **Limits:** rate limits, IP or device checks, captchas, "new device" emails.

Write the answers to `spikes/00-findings.md` (or `spikes/NN-<tool>.md` for a second tool) in the project, with a short verdict on top: **bisa** (robot can do it), **bisa dengan syarat** (needs approval or an official key), or **tidak bisa** (stop and tell the user why).

## 3. Prove it on the dummy entity

Prove the two things the whole project rests on, with a small throwaway script:
- **Login:** a fresh robot-style session (separate Chrome profile, `--user-data-dir`, its own CDP port such as 9223) reaches the task page after one human sign-in. Report `ALIVE` and the session expiry time.
- **One action:** the first task, done once on the dummy entity, through the API if one exists. Read the result back from the tool itself (operation ID, status), not from a model's reply.

If either fails, stop. Report the exact error and the options (official key, different task, manual step). Do not move to stage 3.

## 4. Write the approval request

Produce a filled request in Bahasa Indonesia that the user can send to security and the tool owner as is. Short sentences, one fact each. Sections:

1. **Ringkasan:** what the robot does, why, and how often.
2. **Akun robot:** account name, who owns it, which roles it needs (least privilege), who signs it in.
3. **Cara login dan sesi:** login type, how the session is renewed, what happens at MFA (`NEED_HUMAN`, alert to Ops), confirmation that no password or MFA secret is stored.
4. **Tempat penyimpanan sesi:** where the session lives (for example the SMART agent's `secret/` folder, or Script Properties), who can read it, how it is deleted.
5. **Data pribadi (PII):** which personal data the robot reads or writes, where it goes, how long it is kept.
6. **Penerima email:** who receives alerts and summaries; no external recipients.
7. **Aksi yang dilarang:** the irreversible actions from the spike.
8. **Uji coba:** the dummy entity and the proof from step 3.
9. **Rollback:** how to switch the robot off and revoke its session in minutes.
10. **Izin ekstensi** (chrome-extension only): run mode (helper or unattended), and every entry of `permissions` and `host_permissions`, each with one line on why it is needed. Write the first list from the planned work; `ship-internal` checks the final `manifest.json` against it, and any new entry needs approval again.

Save it as `spikes/approval-request.md` and publish it as a page the user can share if the session can publish.

## 5. Set up the robot account and secret storage

After approval (the user confirms it in writing, or pastes it):
- A dedicated robot account, never a person's, with only the roles in the request.
- Its own Chrome profile for the one human sign-in.
- Session export (SMART agents and scripts only; an extension keeps its session in its profile): Playwright `storage_state` with only the cookies of the domains the tool needs (for example the tool domain plus `accounts.google.com` and `.google.com` for SSO). Fewer cookies, smaller blast radius.
- Secret storage: Apps Script uses Script Properties (`gas-rahasia-script-properties`); a SMART agent uses its `secret/` folder, filled through the gateway file upload plus the agent file write operation, never as a chat or session attachment. Delete the local copy after.
- Google API access for the robot (Sheets, Drive, Gmail) uses an OAuth client in a GCP project the robot owns, with the token in the same secret storage. A Chrome extension reads and writes its queue sheet with `chrome.identity` under its profile's own account, or through an Apps Script web app endpoint; never with a token pasted into the extension.

## Gate and hand off

The gate passes only when both are true:
- login and one action are proven on the dummy entity (step 3), and
- written approval from security and the tool owner exists (step 4).

Record the result in the `## Catatan proyek` section of the project's CLAUDE.md, lines **Akses tool** (tool, route, robot account, where the session is stored), **Izin** (approval date and approver), **Dummy** (entity and how to recreate it), **Aksi terlarang** and **Penerima alert**, and in memory. Add to lines **Dummy**, **Aksi terlarang** and **Penerima alert** per tool; never remove what an earlier stage wrote. If this stage adds a tool to a project that had none (for example a chat agent that now creates tickets), update line **Jenis proyek** to list all types (for example `smart-agent-chat + smart-agent-tool`); later stages pick their steps from it. If the section is missing, create it with these lines: Jenis proyek, Sistem lama, Brief, Akses tool, Izin, Dummy, Aksi terlarang, Penerima alert, PRD, Desain, Security review, Deploy, Tes, E2E, Go-live, Hal terbuka (unknown values as `[BELUM]`; lines for a stage that does not apply as `tidak perlu` with the reason, for example "Akses tool: tidak perlu, tidak ada tool internal"). Next stage: `prd-gas-internal` or `bmad-method:bmad-prd` (stage 3), with the spike files (`spikes/00-findings.md` (and `spikes/NN-<tool>.md` for each further tool)) as input. Give `bmad-method:bmad-prd` the same instruction `usecase-brainstorm` gives it (if it is missing, write the PRD with the 13 Final PRD sections of `prd-gas-internal`): read `docs/brief.md` and the findings, save or update `docs/prd.md`, and record line **PRD** after written approval. Then `ship-internal` (stage 4).
