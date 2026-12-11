# Regression tests for the team skills

Use these in step 6 of `skill-maintenance`. Add a prompt or a scenario whenever a real project shows a gap, so the same gap is tested next time.

## Routing prompts

Give the subagent the `name` and `description` of every team skill and of the competing skills that are installed (at least `prd-for-gas`, `bmad-method:bmad-prd`, `product-management:brainstorm`, `engineering:testing-strategy`, `engineering:deploy-checklist`, `engineering:incident-response`, `anthropic-skills:skill-creator`, `web-automation-builder`). Ask which one skill Claude would load first for each prompt, or "none". PASS when it matches the expected skill.

| # | Prompt | Expected |
|---|---|---|
| 1 | "kita punya akses Sheets sama SMART, kira-kira bisa otomasi apa ya buat tim ops?" | `usecase-brainstorm` |
| 2 | "ide bisnis jualan kopi online, bantu brainstorm" | not a team skill |
| 3 | "cek dulu robot bisa login ke Food Admin ga sebelum kita bikin" | `tool-access` |
| 4 | "bikin PRD web app GAS buat approval cuti di kantor" | `prd-gas-internal` |
| 5 | "bikin PRD web app GAS buat komunitas lari saya" | `prd-for-gas` |
| 6 | "bikin PRD web app GAS buat absensi" (audience unclear) | `prd-gas-internal` (it asks the audience first) |
| 7 | "PRD fitur baru buat agent SMART yang udah jalan" | `bmad-method:bmad-prd` |
| 8 | "deploy perubahan extension Chrome robot ke prod" | `ship-internal` |
| 9 | "bikin agent SMART yang login ke MIS tiap pagi" | `smart-autonomous-agent` |
| 10 | "tes end to end dari form sampai masuk Food Admin pakai data dummy" | `test-and-demo` |
| 11 | "siapin demo buat bos minggu depan" | `test-and-demo` |
| 12 | "bikin strategi testing buat library open source" | not a team skill |
| 13 | "rencana cutover dan matikan sistem lama" | `golive-ops` |
| 14 | "robot error semalam, NEED_HUMAN numpuk" | `golive-ops` |
| 15 | "test-and-demo kurang cek data dummy udah dihapus, tambahin" | `skill-maintenance` |
| 16 | "cek skill tim masih rapi ga" | `skill-maintenance` |
| 17 | "bikin skill pribadi buat nulis caption Instagram" | `anthropic-skills:skill-creator` |
| 18 | "update app cuti yang udah live, ada bug di tombol approve" | `ship-internal` |
| 19 | "tolong rapihin deskripsi skill ship-internal biar lebih kepanggil" | `skill-maintenance` |
| 20 | "edit skill prd-for-gas biar ada bagian keamanan" (personal use, not a team flow gap) | `anthropic-skills:skill-creator` |
| 21 | "PRD dari bmad-prd di proyek kita ga ada bagian keamanan, tambahin di alur tim" | `skill-maintenance` |
| 22 | "rilis versi baru plugin sfood-builder" | `skill-maintenance` |
| 23 | "update runbook ops untuk app cuti" | `golive-ops` |
| 24 | "bikin PRD buat extension Chrome robot Food Admin" (access already proven) | `bmad-method:bmad-prd` |
| 25 | "deploy fitur baru ke prod untuk app GAS yang udah live" | `ship-internal` |

## Flow scenarios

Give the subagent every team SKILL.md, the README, and one scenario. Ask it to walk the scenario stage by stage on paper, as Claude following each skill, and to report each break with file and section: a missing input, a `## Catatan proyek` line nobody fills or nobody reads, a wrong or missing path, a broken step or heading reference, a gate that cannot pass, a hand-off to a skill that does not take it. Verdict per scenario: CONNECTED or the list of breaks.

1. **Unattended Chrome extension on Food Admin.** New idea from the Ops team. Robot account, approval from security and the tool owner, extension in a robot Chrome profile, `chrome.alarms` checks, Apps Script monitor for alerts. Through all 6 stages, then one bug fix after go-live.
2. **SMART chat agent on SeaTalk.** No internal tool login at first, so stage 2 is skipped. After go-live, the team asks for a feature that needs a tool (MIS) login, which re-enters stage 2 and updates Jenis proyek.
3. **Legacy GAS app.** An existing Apps Script app with a bug and a new feature request. Starts at stage 4 for the bug and stage 3 for the feature, with no `## Catatan proyek` yet.
4. **No project folder.** Scenario 1, stages 1 to 3 only, on claude.ai: every output must come back as a file for the user, and shell steps as a guide.

When a change adds a project type, add a scenario for it here, and routing prompts for it (build, deploy, test, go-live) in the table above.

## Subagent brief (template)

```
You test team skills on paper. Do not edit any file.
Files: <list of SKILL.md paths>, README.md.
Task: <routing table, or one flow scenario from regression.md>.
Report: for routing, one line per prompt "# | expected | chosen | PASS/FAIL | why".
For flow, each break as "file > section: what is missing or wrong", then a verdict CONNECTED or BROKEN.
Quote the exact sentence from the skill for every break. If you are unsure, mark it UNSURE, not BROKEN.
```
