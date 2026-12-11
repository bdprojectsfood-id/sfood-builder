// Static checks for the team skills. Run from anywhere: node scripts/validate.js [--dist]
// --dist also checks that dist/claude-ai/ has one zip per skill (run after build.ps1).
// Prints one line per skill and a total; exits 1 when there is any issue.
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8").replace(/\r\n/g, "\n");

const LANGUAGE =
  "Language: talk to the user in Bahasa Indonesia, short and plain. Everything people read (briefs, reports, guides, approval requests, runbooks) is in Bahasa Indonesia: short sentences, one idea each. Keep tool names, status values, column names, commands and errors exactly as the system writes them.";
const NO_PROJECT_FOLDER =
  "**No project folder** (for example on claude.ai): give each output (the `## Catatan proyek` section, docs, tests, code) as a complete file for the user to save, and ask them to upload or paste it at the next stage. Steps that need a shell (`clasp push`, git, scripts) become a numbered guide the user runs; ask them to paste back the result line, and check it.";

// Old names and phrases. Key: text; value: skills allowed to mention it.
const RETIRED = {
  "prd-for-gas": ["prd-gas-internal", "skill-maintenance"],
  "Step 0": [],
  "The entry point depends": [],
};

const checkDist = process.argv.includes("--dist");
// Latest modification time of any file under dir.
const newest = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).reduce((m, e) => {
    const p = path.join(dir, e.name);
    return Math.max(m, e.isDirectory() ? newest(p) : fs.statSync(p).mtimeMs);
  }, 0);
const count = (text, s) => text.split(s).length - 1;

const skills = fs
  .readdirSync(path.join(root, "skills"), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

const pluginRaw = read(".claude-plugin/plugin.json");
if (pluginRaw.charCodeAt(0) === 0xfeff) {
  console.log("plugin.json: starts with a BOM (save as UTF-8 without BOM)");
  process.exit(1);
}
const plugin = JSON.parse(pluginRaw);
const readme = read("README.md");
const guide = read("guides/panduan-pasang-plugin.html");

let total = 0;
for (const name of skills) {
  const issues = [];
  const file = `skills/${name}/SKILL.md`;
  if (!fs.existsSync(path.join(root, file))) {
    console.log(`${name}: SKILL.md missing`);
    total++;
    continue;
  }
  const t = read(file);

  const fm = t.match(/^---\nname: (.+)\ndescription: (.+)\n---\n/);
  if (!fm) issues.push("frontmatter must be exactly name + description");
  else {
    if (fm[1] !== name) issues.push(`name "${fm[1]}" is not the folder name`);
    if (!/^[a-z0-9-]{1,64}$/.test(fm[1])) issues.push("name must be lowercase letters, digits and hyphens");
    if (fm[2].length > 1024) issues.push(`description ${fm[2].length} chars (max 1024)`);
    if (/[<>]/.test(fm[2])) issues.push("description has < or >");
    // Unquoted YAML: ": " and " #" break strict parsers.
    if (/: | #/.test(fm[2]) && !/^".*"$/.test(fm[2])) issues.push("description has \": \" or \" #\" (invalid in strict YAML)");
  }

  const h1 = t.match(/^# .+$/m);
  if (!h1) issues.push("no H1 title");
  const isStage = !!h1 && /\(stage \d: /.test(h1[0]);

  if (count(t, "\n```") % 2) issues.push("odd number of code fences");
  if (count(t, LANGUAGE) !== 1) issues.push("standard Language line missing or changed");
  if (count(t, "\n## Inputs\n") !== 1) issues.push("needs exactly one ## Inputs");
  if (count(t, "\n## Gate and hand off\n") !== 1) issues.push("needs exactly one ## Gate and hand off");
  if (isStage && count(t, NO_PROJECT_FOLDER) !== 1) issues.push("stage skill without the standard No project folder paragraph");

  for (const [s, allowed] of Object.entries(RETIRED)) {
    if (!allowed.includes(name) && count(t, s)) issues.push(`mentions retired "${s}"`);
  }

  if (!plugin.description.includes(name)) issues.push("not listed in plugin.json description");
  if (!readme.includes("`" + name + "`")) issues.push("not in README");
  if (!guide.includes(name)) issues.push("not in guides/panduan-pasang-plugin.html");
  if (checkDist) {
    const zip = path.join(root, "dist/claude-ai", name + ".zip");
    if (!fs.existsSync(zip)) issues.push("no zip in dist/claude-ai");
    // Stale zip: a file in the skill folder is newer than the zip.
    else if (newest(path.join(root, "skills", name)) > fs.statSync(zip).mtimeMs) issues.push("zip older than the skill files (run build.ps1)");
  }

  total += issues.length;
  console.log(`${name}: ${issues.length ? issues.join("; ") : "OK"}`);
}

// Marketplace: every local source exists, and its plugin.json name matches the entry.
const market = JSON.parse(read(".claude-plugin/marketplace.json"));
const supportSkills = [];
for (const p of market.plugins) {
  if (typeof p.source !== "string" || p.source === "./") continue;
  const pj = path.join(root, p.source, ".claude-plugin/plugin.json");
  if (!fs.existsSync(pj)) { console.log(`marketplace ${p.name}: no plugin.json at ${p.source}`); total++; continue; }
  const name = JSON.parse(fs.readFileSync(pj, "utf8").replace(/^﻿/, "")).name;
  if (name !== p.name) { console.log(`marketplace ${p.name}: plugin.json name is "${name}"`); total++; }
  const sd = path.join(root, p.source, "skills");
  if (fs.existsSync(sd)) for (const s of fs.readdirSync(sd)) supportSkills.push(path.join(sd, s));
}
for (const d of fs.existsSync(path.join(root, "plugins")) ? fs.readdirSync(path.join(root, "plugins")) : []) {
  if (fs.statSync(path.join(root, "plugins", d)).isDirectory() && !market.plugins.some((p) => p.source === "./plugins/" + d)) {
    console.log(`plugins/${d}: not listed in marketplace.json`);
    total++;
  }
}
if (checkDist) {
  for (const s of supportSkills) {
    const zip = path.join(root, "dist/claude-ai/pendukung", path.basename(s) + ".zip");
    if (!fs.existsSync(zip) || newest(s) > fs.statSync(zip).mtimeMs) {
      console.log(`pendukung/${path.basename(s)}.zip: missing or older than the skill (run build.ps1)`);
      total++;
    }
  }
}

if (checkDist) {
  for (const z of fs.readdirSync(path.join(root, "dist/claude-ai")).filter((f) => f.endsWith(".zip"))) {
    if (!skills.includes(z.slice(0, -4))) {
      console.log(`dist/claude-ai/${z}: no skill folder (run build.ps1)`);
      total++;
    }
  }
}

if (!/^\d+\.\d+\.\d+$/.test(plugin.version || "")) {
  console.log(`plugin.json: version "${plugin.version}" is not MAJOR.MINOR.PATCH`);
  total++;
}
console.log(`${skills.length} skills, ${total} issues`);
process.exit(total ? 1 : 0);
