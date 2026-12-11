---
name: skill-maintenance
description: Change, add, check or release only the 8 team skills in the sfood-builder plugin (usecase-brainstorm, tool-access, prd-gas-internal, ship-internal, smart-autonomous-agent, test-and-demo, golive-ops, skill-maintenance) - trace what an edit touches, validate, regression-test with subagents, bump the version, rebuild the zips, commit after approval, and write a team release note in Bahasa Indonesia. Outside the 6 project stages. Use it whenever the user says "update skill", "perbaiki skill", "tambahin ke skill", "skill kurang", "skill tim", "rilis skill", "versi baru skill", "cek skill tim", "tambah jenis proyek", "tambah skill baru ke plugin", "rapihin deskripsi skill", "biar skill kepanggil", names a team skill and says it lacks something ("test-and-demo kurang ..., tambahin"), or reports a gap a team skill showed in a real project. Also for a gap in another plugin's skill the team calls (bmad-prd, gas-*) - worked around here, never edited there. For personal or other skills use skill-creator.
---

# Skill maintenance (outside the 6 stages)

Keep the team skills working as one flow. A change in one skill often touches others through the `## Catatan proyek` lines, the fixed paths and the hand-offs, so every change is traced, tested and released the same way.

Language: talk to the user in Bahasa Indonesia, short and plain. Everything people read (briefs, reports, guides, approval requests, runbooks) is in Bahasa Indonesia: short sentences, one idea each. Keep tool names, status values, column names, commands and errors exactly as the system writes them.

## Inputs

- The request: what is wrong or missing, in which project and stage, what happened, and what should have happened. Ask for this evidence when the user gives only a wish ("skill kurang bagus").
- The plugin repo `sfood-builder` (git, branch main). It holds `skills/<name>/SKILL.md`, `scripts/validate.js`, `scripts/build.ps1`, `README.md`, `alur-proyek.html`, `guides/`, `team-guardrails/`, `.claude-plugin/plugin.json` and `dist/claude-ai/`. If the current folder is not this repo, ask for its path.
- `references/regression.md` in this skill: routing prompts, flow scenarios and the subagent brief for step 6.

**No repo** (for example on claude.ai; check this before asking for a repo path): ask the user to upload or paste every team SKILL.md, `README.md`, `.claude-plugin/plugin.json`, `alur-proyek.html`, `guides/` and `team-guardrails/`, and the output of `git status --short` and `git tag --sort=-v:refname`, and do steps 1 to 4 from them. Run the step 6 flow scenarios yourself in the conversation, one at a time, and mark routing tests as skipped. Then give every changed file complete, with the version bump and the release note, and give the commands of steps 5 and 7 as a numbered guide for the user to run in Claude Code. Ask them to paste back the output of `node scripts/validate.js`, and check it.

## Ground rules

- Edit only skills in this plugin's `skills/` folder. Never edit a skill from another plugin, including the support copies in `plugins/` (`bmad-method`, `smart-platform`, `prd-for-gas`, `gas-*`, `web-automation-builder` and others): an update of that plugin overwrites the edit. Handle such a gap as in "When the gap is in another plugin" below.
- Read an external skill before you rely on it or tell the user to install it. Installed plugin skills are under `~/.claude/plugins/`; search there for its SKILL.md.
- Show the plan and wait for the user's yes before the first edit (step 3). Commit and tag only after a second yes (step 7). Push only when the user asks.
- Install no skill that is not installed yet. `scripts/build.ps1 -Sync` only updates skills that are already in `~/.claude/skills/`.
- Never put passwords, tokens or other secrets in a skill, a reference file or a guide.
- Keep the standard structure (README section "Struktur standar SKILL.md"): instructions in English, everything people read in Bahasa Indonesia.

## 1. Understand and classify the request

First check the repo state: `git status --short`, `git tag --sort=-v:refname` (first line) and `version` in `.claude-plugin/plugin.json`. If there are uncommitted changes, or the version is already above the last tag, tell the user and ask: commit that work first, or ship it in this same release. Never bump twice for one release.

Then quote what the skill already says on the topic: the gap may be partly closed already. Restate the gap in one or two sentences and say what "done" means. Then put it in one class; the class sets the version bump and the tests:

| Class | Example | Version | Tests in step 6 |
|---|---|---|---|
| Health check only | "cek skill tim masih rapi ga" | none | `validate.js --dist` + routing + flow scenario 1; no edits |
| Wording or a small fix in one skill | unclear step, wrong command | patch (0.7.0 to 0.7.1) | validate; routing only if the description changed |
| Missing step or check | E2E does not check dummy cleanup | patch, or minor if a shared contract changes | validate + every flow scenario that reaches that stage |
| Shared contract change | new `## Catatan proyek` line, new fixed path, new re-entry rule | minor | validate + all flow scenarios |
| New project type or new skill | Next.js web app, a new stage helper | minor | validate + routing + all flow scenarios + one new scenario |
| Rename or removal of a skill | | minor | everything; old copies must be removed (step 8) |

For a health check, run `node scripts/validate.js --dist` (it also checks that every skill has a zip) and step 6, report, and stop.

## 2. Find everything the change touches

Search the whole repo, not only the skill named in the request: `skills/`, `README.md`, `alur-proyek.html`, `guides/`, `team-guardrails/`, `.claude-plugin/plugin.json`. Search case-insensitive for the section heading, the skill names, the `## Catatan proyek` line names, the fixed paths and the project type names involved, and also for the topic words (for a dummy cleanup gap: `dummy`, `clean up`, `hapus`).

Shared contracts. Change one, and you must update every skill that reads or writes it, the README table and the diagram:
- the 16 lines of `## Catatan proyek` (Jenis proyek, Sistem lama, Brief, Akses tool, Izin, Dummy, Aksi terlarang, Penerima alert, PRD, Desain, Security review, Deploy, Tes, E2E, Go-live, Hal terbuka) and which stage fills each;
- the fixed paths (`docs/brief.md`, `spikes/00-findings.md`, `spikes/NN-<tool>.md`, `spikes/approval-request.md`, `docs/prd.md`, `DESIGN.md`, `EXPERIENCE.md`, `tests/smoke/`, `tests/agent-eval/`, `docs/e2e-report.md`, `docs/cutover.md`, `docs/runbook-ops.md`);
- the project types (`web-app-gas`, `chrome-extension`, `smart-agent-tool`, `smart-agent-chat`, `pipeline-python`) and where each skill picks its path by type ("Entry point by project type" in `test-and-demo`, "Project type decides the extra skill" in `ship-internal`);
- stage numbers and names, each skill's gate, and the re-entry rules after go-live;
- references to another skill's step by number or heading ("see `ship-internal` step 4").

List each touched file and section, with one line on why.

## 3. Show the plan and wait

Give the user, in Bahasa Indonesia:
- the class and the new version;
- per file: the section, and what changes (short before and after);
- what the change means for projects already running (for example: "proyek lama perlu tambah baris X di Catatan proyek");
- the tests you will run.

Wait for a clear yes. If the user changes the plan, show the new plan again.

## 4. Edit

- Make the smallest edit that closes the gap. Add no feature nobody asked for; list ideas at the end instead.
- Use exact, unique anchors. For edits across several files, use a script that checks every anchor first and writes nothing if one fails.
- Keep each description under 1024 characters, with the trigger words. If you change a description, routing tests in step 6 are required.
- New skill: follow the standard structure. Add it to the README table "Isi", to the skill list in `.claude-plugin/plugin.json` `description`, to the skill list and counts in `guides/panduan-pasang-plugin.html`, and to `alur-proyek.html` when it belongs to a stage. A stage skill has `(stage N: <Tahap>)` in its title and the identical **No project folder** paragraph in `## Inputs`.
- New project type: grep an existing type name (`pipeline-python`) and its plain-words name (`pipeline`, `Python pipeline`) across the repo, and update every hit, including the descriptions (so a request for the new type routes to `ship-internal`, `test-and-demo` and `golive-ops`). Also update the per-type lists that do not name every type: the deploy patterns in `ship-internal` step 4, "Rollback by type" in `golive-ops`, the "robot types only" rules in `test-and-demo` and `golive-ops`, and the robot type definition in the Inputs of `ship-internal` (say whether the new type is a robot type). In step 3, ask the user for the new type's deploy target and rollback, if no skill says it yet. Add the type to the list in step 2 of this skill.

## 5. Validate

Run from the repo root:

```
node scripts/validate.js
```

It checks every skill: frontmatter name equals the folder, description length and characters that break YAML (`: ` and ` #`), code fences, the identical Language line, `## Inputs`, `## Gate and hand off`, the **No project folder** paragraph in stage skills, retired names and stale phrases, and that each skill is listed in `plugin.json`, the README and the install guide. Fix every issue and run it again until it prints `0 issues`.

## 6. Run the regression tests

Use subagents with the brief in `references/regression.md`, and run independent subagents at the same time:
- Routing: give the subagent all descriptions (team skills and the other installed skills that compete) and the prompts. Expected skill per prompt is in the reference.
- Flow: give the subagent every SKILL.md and the README, and one scenario each. It walks the scenario stage by stage, on paper, and reports each break: a missing input, a line nobody fills, a wrong path, a broken step reference, a gate that cannot pass.

When the change comes from a real project gap, or adds a project type or a skill, first add the prompt or the flow scenario that would have caught it to `references/regression.md`. Fix each confirmed break, then rerun only the failed tests. Report counts in the release note (for example "routing 18/18, flow 3/3 CONNECTED"). A test you skipped is reported as skipped, not as passed.

## 7. Release

1. Set the new version in `.claude-plugin/plugin.json`. Save it as UTF-8 without BOM (PowerShell 5.1 `Set-Content -Encoding utf8` adds a BOM; `validate.js` rejects it).
2. Rebuild the zips and update local copies: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/build.ps1 -Sync`. It builds one zip per skill in `dist/claude-ai/` (entries `name/SKILL.md` with forward slashes; never use `Compress-Archive`), removes zips with no skill folder, copies to the skills already installed in `~/.claude/skills/`, and compares hashes. Check that it ends with `OK`, then run `node scripts/validate.js --dist`.
3. When the diagram changed, open `alur-proyek.html` and check it. If the user keeps it or a guide as a published page, republish it.
4. Show `git status --short` and the commit message, and ask for a yes. Then commit, and tag `v<version>`. End the commit message with the attribution line your environment asks for, if any.
5. When the plugin is installed from the repo (not as copies in `~/.claude/skills/`), the new version reaches this machine only after a push: with the user's yes to push, run `git push origin main --tags`, then `claude plugin marketplace update sfood-builder` and `claude plugin update sfood-builder@sfood-builder`, and check the version folder under `~/.claude/plugins/cache/sfood-builder/`. The change takes effect in a new session.

## 8. Tell the team

Write the release note in Bahasa Indonesia, ready to paste in the team chat:
- version and date;
- one line per change, in plain words;
- Claude Code users: `/plugin marketplace update sfood-builder`;
- claude.ai users: which zips to upload again. On a rename or removal: which old skill to delete first, because two copies with the same content both trigger;
- running projects: what to add or change, if anything;
- test results from step 6.

## When the gap is in another plugin

- First check whether the team already covers the gap, in the instruction the team gives that skill or in a team skill. Example: a PRD from `bmad-method:bmad-prd` without security: `prd-gas-internal` has it as section 9, but check whether the hand-off list for `bmad-prd` asks for it too. If it is covered, tell the user and stop.
- Otherwise plan a workaround on our side, in the instruction the team gives that skill. For `bmad-method:bmad-prd` this is the hand-off instruction in the `## Gate and hand off` of `usecase-brainstorm`, which `tool-access`, `ship-internal` and `golive-ops` reuse. Handle it as a normal change from step 1 (class, plan and yes, edit in step 4, tests, release).
- Write a short proposal in Bahasa Indonesia for that plugin's owner: skill name, problem, evidence, suggested change. Give it to the user; do not send it yourself.

## Gate and hand off

Done when, with evidence:
- `node scripts/validate.js` prints `0 issues`;
- the tests for the class passed, or a failure is accepted by the user in writing;
- the version is bumped, the zips are rebuilt and `build.ps1` ended with `OK`;
- the commit and tag exist (after the user's yes);
- the release note is given to the user.

Then tell the user what is still theirs: push the repo, upload the zips to claude.ai, send the release note.
