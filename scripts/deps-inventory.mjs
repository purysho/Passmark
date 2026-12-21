// Dependency & licence inventory (gate G0). Zero third-party npm packages; Node.js built-ins only.
// Scans every import in shared/, scripts/, tests/, public/ plus the Python mock receiver's imports
// and the container images pinned in deploy/. The Playwright browser harness is allowed only in
// tests/e2e/ and only at the exact version pinned in tests/e2e/harness.json: it is installed with
// --no-save, is not a project dependency and never ships in an archive.
// Writes docs/dependency-inventory.md (deterministic); `--check` fails if the committed inventory is
// stale or an uninventoried import appears.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const JS_DIRS = ["shared", "scripts", "tests", "public"];
const HARNESS_FILE = "tests/e2e/harness.json";
const NODE_BUILTIN = /^(?:node:)?[a-z][a-z0-9_/-]*$/;
const IMAGE_LICENCE = [
  [/^n8nio\/n8n/, "Sustainable Use License", "n8n itself is not MIT. Referenced by pin only; Passmark does not redistribute or host it."],
  [/^postgres:/, "PostgreSQL Licence", "n8n database + passmark schema. Referenced by pin only."],
  [/^python:/, "PSF-2.0", "Base image for the stdlib-only mock receiver. Referenced by pin only."],
];

function walk(dir, ext, out) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, ext, out);
    else if (ext.includes(extname(name))) out.push(p);
  }
}

export function collectImports() {
  const builtins = new Map(); // module -> Set(files)
  const harness = new Map(); // test-only harness module -> Set(files)
  const py = new Map();
  const unexpected = [];
  const jsFiles = [];
  for (const d of JS_DIRS) walk(d, [".mjs", ".js"], jsFiles);
  for (const f of jsFiles.sort()) {
    const src = readFileSync(f, "utf8");
    const specs = new Set();
    for (const m of src.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)) specs.add(m[1]);
    for (const s of specs) {
      if (s.startsWith(".")) continue; // repo-internal
      if (s === "playwright" || s.startsWith("playwright/")) {
        if (f.startsWith("tests/e2e/")) {
          if (!harness.has("playwright")) harness.set("playwright", new Set());
          harness.get("playwright").add(f);
        } else {
          unexpected.push(`${f}: ${s} (test-only harness imported outside tests/e2e/)`);
        }
        continue;
      }
      const name = s.replace(/^node:/, "");
      if (!NODE_BUILTIN.test(name)) { unexpected.push(`${f}: ${s}`); continue; }
      if (!builtins.has(name)) builtins.set(name, new Set());
      builtins.get(name).add(f);
    }
  }
  for (const f of ["deploy/mock-receiver/mock_receiver.py"].filter(existsSync)) {
    for (const m of readFileSync(f, "utf8").matchAll(/^\s*(?:import|from)\s+([a-z_][a-z0-9_]*)/gm)) {
      if (!py.has(m[1])) py.set(m[1], new Set());
      py.get(m[1]).add(f);
    }
  }
  return { builtins, harness, py, unexpected, jsFiles };
}

export function collectImages() {
  const images = [];
  const compose = readFileSync("deploy/compose.yaml", "utf8");
  for (const m of compose.matchAll(/^\s*image:\s*(\S+)\s*$/gm)) images.push(m[1]);
  const dockerfile = readFileSync("deploy/mock-receiver/Dockerfile", "utf8");
  for (const m of dockerfile.matchAll(/^FROM\s+(\S+)/gm)) images.push(m[1]);
  return images;
}

export function buildInventory() {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  const harnessPin = JSON.parse(readFileSync(HARNESS_FILE, "utf8"));
  const { builtins, harness, py, unexpected } = collectImports();
  const problems = [];
  for (const k of ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]) {
    if (pkg[k] && Object.keys(pkg[k]).length) problems.push(`package.json has ${k}: ${Object.keys(pkg[k]).join(", ")} — inventory them before shipping`);
  }
  for (const u of unexpected) problems.push(`uninventoried import: ${u}`);
  if (!/^\d+\.\d+\.\d+$/.test(harnessPin.playwright || "")) problems.push(`${HARNESS_FILE} must pin an exact playwright version (x.y.z)`);
  if (!harnessPin.licence) problems.push(`${HARNESS_FILE} must record the harness licence`);
  for (const name of harness.keys()) {
    if (name !== "playwright") problems.push(`test-only harness not allowed: ${name} (only playwright is inventoried)`);
  }
  const images = collectImages();
  const rows = [];
  for (const ref of images) {
    const name = ref.split("@")[0];
    const [, licence, note] = IMAGE_LICENCE.find(([re]) => re.test(name)) || [null, "UNKNOWN — review before release", "Not in the licence map"];
    const pin = /@sha256:([0-9a-f]{64})$/.exec(ref);
    rows.push(`| \`${name}\` | \`sha256:${pin ? pin[1].slice(0, 12) + "…" : "UNPINNED"}\` | ${licence} | ${note} |`);
    if (!pin) problems.push(`image is not digest-pinned: ${ref}`);
  }
  const lines = [];
  lines.push("# Dependency & licence inventory", "");
  lines.push("<!-- Generated by scripts/deps-inventory.mjs — do not edit by hand. Regenerate: npm run audit:deps -->", "");
  lines.push("Gate G0 evidence. Covers everything Passmark ships or pins: npm packages, the test-only browser harness, Node.js built-ins, Python standard library, container images.", "");
  lines.push("## npm packages", "");
  lines.push("- runtime `dependencies`: **none** (0)");
  lines.push("- `devDependencies`: **none** (0) — unit tests use the built-in `node --test` runner");
  lines.push("- `optionalDependencies` / `peerDependencies`: **none** (0)", "");
  lines.push("## Test-only browser harness (never a project dependency, never shipped)", "");
  const usedBy = [...(harness.get("playwright") || [])].sort().map((f) => `\`${f}\``).join(", ") || "_not imported yet_";
  lines.push(`- \`playwright\` **${harnessPin.playwright}** — licence ${harnessPin.licence}. Pinned in \`${HARNESS_FILE}\`; CI installs it with \`npm install --no-save --package-lock=false\` and \`npx playwright install --with-deps chromium\`. It is not listed in \`package.json\` or \`package-lock.json\` and is excluded from every release archive.`);
  lines.push(`- Imported only by: ${usedBy}`, "");
  lines.push("## Node.js built-in modules (Node.js licence: MIT)", "");
  lines.push("| Module | Used by |", "|---|---|");
  for (const [name, files] of [...builtins].sort((a, b) => a[0].localeCompare(b[0]))) {
    const dirs = [...new Set([...files].map((f) => f.split("/").slice(0, 2).join("/")))].sort();
    lines.push(`| \`${name}\` | ${dirs.map((d) => `\`${d}\``).join(", ")} |`);
  }
  lines.push("", "## Python standard library — `deploy/mock-receiver` (Python licence: PSF-2.0)", "");
  lines.push([...py.keys()].sort().map((m) => `\`${m}\``).join(", ") || "_none_", "");
  lines.push("## Container images pinned in `deploy/` (referenced by digest, not redistributed)", "");
  lines.push("| Image | Digest | Licence (upstream) | Notes |", "|---|---|---|---|");
  lines.push(...rows);
  lines.push("", "## Passmark-authored material", "");
  lines.push("| What | Licence |", "|---|---|");
  lines.push("| `shared/code/*.mjs`, `scripts/*.mjs`, `public/` site, `workflows/`, `tests/` | MIT-NC — MIT with a non-commercial restriction (custom, source-available; see `LICENSE`) |");
  lines.push("| Synthetic fixtures in `fixtures/` and `workflows/*/fixture.json` | MIT-NC (same as above); no real pupil data |");
  lines.push("", "## Not covered here", "");
  lines.push("- Your n8n instance, its database contents and any connector credentials you add — owned by your institution.");
  lines.push("- GitHub-hosted CI/Pages runners — governed by GitHub's terms.", "");
  return { text: lines.join("\n"), problems };
}

const isMain = Boolean(process.argv[1]) && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const OUT = "docs/dependency-inventory.md";
  const check = process.argv.includes("--check");
  const { text, problems } = buildInventory();
  if (problems.length) {
    for (const p of problems) console.error("FAIL deps-inventory:", p);
    process.exit(1);
  }
  if (check) {
    if (!existsSync(OUT) || readFileSync(OUT, "utf8") !== text) { console.error(`FAIL deps-inventory: ${OUT} is out of date — run npm run audit:deps`); process.exit(1); }
    console.log(`✓ audit:deps: ${OUT} matches (0 npm packages; built-ins + pinned images + test-only harness inventoried)`);
  } else {
    writeFileSync(OUT, text);
    console.log(`wrote ${OUT}`);
  }
}
