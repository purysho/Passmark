// Secret scan (gate G0). Fails if credential-like material is found in project files.
// scanText() is exported so tests can prove each rule fires; the CLI scans the allowlisted
// tree and exits 1 on any finding. Findings never echo the matched value.
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCAN_DIRS = [".github", "deploy", "docs", "fixtures", "public", "scripts", "shared", "tests", "workflows"];
const SCAN_FILES = [".gitignore", "CHANGELOG.md", "HANDOFF.md", "LICENSE", "README.md", "ROADMAP.md", "SECURITY.md", "THIRD_PARTY_NOTICES.md", "package.json", "package-lock.json"];
const TEXT_EXT = new Set([".yml", ".yaml", ".json", ".md", ".mjs", ".js", ".css", ".html", ".py", ".sql", ".example", ".txt", ".gitignore", ""]);
const SKIP_NAMES = new Set(["node_modules", ".git", "__pycache__", "dist"]);
// Obvious placeholder values that are not secrets.
const PLACEHOLDER = /^(?:\$\{?|<|\[|synthetic|change-me|change_me|example|placeholder|redacted|your[-_]|xxx|\*{3,}|not[-_]a[-_]secret)/i;

const RULES = [
  { id: "private-key", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { id: "aws-access-key-id", re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { id: "github-token", re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,})\b/g },
  { id: "slack-token", re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g },
  { id: "api-secret-key", re: /\bsk-(?:ant-|live-|proj-)?[A-Za-z0-9_-]{20,}\b/g },
  { id: "google-api-key", re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { id: "stripe-live-key", re: /\b(?:sk|rk)_live_[0-9A-Za-z]{20,}\b/g },
  { id: "npm-token", re: /\bnpm_[A-Za-z0-9]{36}\b/g },
  { id: "jwt", re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
  { id: "bearer-token", re: /\bBearer\s+[A-Za-z0-9._~+/=-]{24,}/g },
];

// credential = "literal" / credential: 'literal' (quoted value of 8+ chars)
const ASSIGN_QUOTED = /(?:api[_-]?key|passw(?:or)?d|client[_-]?secret|auth[_-]?token|access[_-]?token|private[_-]?key)\s*["']?\s*[:=]\s*["'`]([^"'`\s]{8,})["'`]/gi;
// ENV_NAME_WITH_SECRET_WORD=value (.env style, unquoted)
const ASSIGN_ENV = /^(?:export\s+)?[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|PASSWD|API_KEY|PRIVATE_KEY)[A-Z0-9_]*\s*=\s*(\S+)\s*$/;
const R13_LITERAL = /PASSMARK_R13_WEBHOOK_SIGNATURE\s*[:=]\s*(["']?)([A-Za-z0-9+/=_-]{8,})\1/g;

export function scanText(text) {
  const findings = [];
  const lines = String(text).split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const r of RULES) {
      r.re.lastIndex = 0;
      if (r.re.test(line)) findings.push({ line: i + 1, rule: r.id });
    }
    ASSIGN_QUOTED.lastIndex = 0;
    let m;
    while ((m = ASSIGN_QUOTED.exec(line))) {
      if (!PLACEHOLDER.test(m[1])) findings.push({ line: i + 1, rule: "credential-assignment" });
    }
    const e = ASSIGN_ENV.exec(line.trim());
    if (e && !PLACEHOLDER.test(e[1])) findings.push({ line: i + 1, rule: "credential-env-assignment" });
    // A literal Passmark R13 signing key must never be embedded anywhere. Quoted values of 8+
    // chars always count; unquoted values count when they look like a key (12+ chars with a
    // digit or base64 punctuation) so identifiers such as a variable name are not flagged.
    R13_LITERAL.lastIndex = 0;
    let r13;
    while ((r13 = R13_LITERAL.exec(line))) {
      const quoted = r13[1] !== "", v = r13[2];
      if (PLACEHOLDER.test(v)) continue;
      if (quoted ? v.length >= 8 : v.length >= 12 && /[\d+/=]/.test(v)) findings.push({ line: i + 1, rule: "r13-signing-key-literal" });
    }
  });
  return findings;
}

function walk(dir, out) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir).sort()) {
    if (SKIP_NAMES.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { walk(p, out); continue; }
    if (!TEXT_EXT.has(extname(name)) && !name.startsWith(".")) continue;
    if (/\.(png|jpe?g|webp|gif|zip|pyc|woff2?)$/i.test(name)) continue;
    out.push(p);
  }
}

export function scanRepo(root = ".") {
  const files = [];
  for (const d of SCAN_DIRS) walk(join(root, d), files);
  for (const f of SCAN_FILES) if (existsSync(join(root, f))) files.push(join(root, f));
  const findings = [];
  for (const f of [...new Set(files)].sort()) {
    let text;
    try { text = readFileSync(f, "utf8"); } catch { continue; }
    for (const x of scanText(text)) findings.push({ file: f.replace(/^\.\//, ""), ...x });
  }
  return { files: files.length, findings };
}

const isMain = Boolean(process.argv[1]) && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { files, findings } = scanRepo(".");
  if (findings.length) {
    for (const f of findings) console.error(`FAIL secret-scan ${f.file}:${f.line} [${f.rule}]`);
    console.error(`${findings.length} potential secret(s) found in ${files} files`);
    process.exit(1);
  }
  console.log(`✓ secret-scan: ${files} files, no credential-like material (patterns: ${RULES.length + 3})`);
}
