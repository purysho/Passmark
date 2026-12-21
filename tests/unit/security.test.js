// Gate G4 security cases + G0 evidence checks. Synthetic inputs only; no real credentials.
// NOTE: this file is scanned by scripts/secret-scan.mjs, so fake credential strings are built
// at runtime by concatenation and never appear literally in the source.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isPathInside, csvSafe, parseCsv, sanitizeFilename, validateAssessments } from "../../shared/code/core.mjs";
import { safeName, organiseResources } from "../../shared/code/workflows.mjs";
import { planBackup, signFeedback, collectFeedback, redactSecrets, checkOutboundUrl, planRetry, reconcileOutcome, RETRY_POLICY } from "../../shared/code/ops.mjs";
import { scanText, scanRepo } from "../../scripts/secret-scan.mjs";
import { buildInventory } from "../../scripts/deps-inventory.mjs";

const HEX = (c) => String(c).repeat(64);
const SECRET = "synthetic-webhook-secret";
const NOW = new Date("2026-10-12T10:00:00Z");

/* ---------- G4: SSRF (outbound connector guard) ---------- */
test("G4 SSRF: checkOutboundUrl rejects non-https, credentials in URL, private hosts and non-public IP ranges", () => {
  const blocked = [
    "http://example.org/hook",
    "https://teacher:pw@example.org/hook",
    "https://localhost/hook", "https://api.localhost/hook", "https://printer.local/x",
    "https://metadata.google.internal/computeMetadata/v1/",
    "https://intranet/wiki", "https://svc.internal/x", "https://box.lan/x",
    "https://127.0.0.1/x", "https://127.1.2.3:443/x", "https://10.1.2.3/x", "https://172.16.0.5/x",
    "https://172.31.255.1/x", "https://192.168.1.10/x", "https://169.254.169.254/latest/meta-data",
    "https://100.64.0.1/x", "https://0.0.0.0/x", "https://198.18.0.1/x", "https://224.0.0.1/x",
    "https://[::1]/x", "https://[::]/x", "https://[fe80::1]/x", "https://[fd00::1]/x",
    "https://[::ffff:127.0.0.1]/x", "https://[::ffff:169.254.169.254]/x", "https://[64:ff9b::7f00:1]/x",
    "https://example.org:8443/x", "not a url", "",
  ];
  for (const url of blocked) assert.equal(checkOutboundUrl(url).ok, false, `expected blocked: ${url}`);
  assert.deepEqual(checkOutboundUrl("http://example.org/").reasons, ["SCHEME_NOT_HTTPS"]);
  assert.deepEqual(checkOutboundUrl("https://169.254.169.254/latest").reasons, ["PRIVATE_IP_LITERAL"]);
  assert.deepEqual(checkOutboundUrl("https://example.org:8443/").reasons, ["PORT_NOT_ALLOWED"]);
  assert.deepEqual(checkOutboundUrl("https://[::ffff:127.0.0.1]/").reasons, ["PRIVATE_IP_LITERAL"]);
});

test("G4 SSRF: allowlisted public https passes; resolved private/failed IPs and off-allowlist hosts fail", () => {
  const ok = checkOutboundUrl("https://hooks.example.org/passmark", { allowedHosts: ["hooks.example.org"], resolvedIps: ["93.184.216.34", "2606:2800:220:1:248:1893:25c8:1946"] });
  assert.equal(ok.ok, true, JSON.stringify(ok));
  assert.equal(ok.host, "hooks.example.org");
  assert.equal(checkOutboundUrl("https://93.184.216.34/hook", { resolvedIps: ["93.184.216.34"] }).ok, true);
  assert.deepEqual(checkOutboundUrl("https://hooks.example.org/x", { resolvedIps: ["10.0.0.7"] }).reasons, ["RESOLVED_TO_PRIVATE_RANGE"]);
  assert.deepEqual(checkOutboundUrl("https://hooks.example.org/x", { resolvedIps: ["::1"] }).reasons, ["RESOLVED_TO_PRIVATE_RANGE"]);
  assert.deepEqual(checkOutboundUrl("https://hooks.example.org/x", { resolvedIps: ["not-an-ip"] }).reasons, ["INVALID_RESOLVED_IP"]);
  assert.deepEqual(checkOutboundUrl("https://hooks.example.org/x", { allowedHosts: ["other.example.org"] }).reasons, ["HOST_NOT_ALLOWED"]);
  assert.equal(checkOutboundUrl("https://hooks.example.org:8443/x", { allowedPorts: [443, 8443] }).ok, true);
});

/* ---------- G4: path traversal & filename handling ---------- */
test("G4 traversal: R01/R09 skip traversal paths; safeName removes separators, dot-runs and control chars", () => {
  const r = organiseResources({ root: "/resources", taxonomy: { categories: { docs: ["pdf"] } }, inventory: [
    { name: "../evil.pdf" }, { path: "/in/..\\..\\win.pdf" }, { name: "ok.pdf", path: "/in/ok.pdf" }, { name: "a\u0000b.pdf" },
  ] });
  assert.deepEqual(r.skipped.map((s) => s.reason), ["PATH_TRAVERSAL", "PATH_TRAVERSAL"]);
  assert.deepEqual(r.moves.map((m) => m.to), ["/resources/docs/ok.pdf", "/resources/docs/ab.pdf"]);
  for (const bad of ["..\\..\\etc/passwd", "a/b/c.txt", "x\u0000y.pdf", ".hidden", "  spaced  .pdf ", "CON.txt", "a".repeat(400) + ".pdf"]) {
    const s = safeName(bad);
    assert.ok(s.length > 0 && s.length <= 180, bad);
    assert.ok(!s.includes("/") && !s.includes("\\") && !s.includes("..") && !/[\u0000-\u001f]/.test(s), bad);
  }
  assert.equal(sanitizeFilename("../../etc/passwd").includes(".."), false);
  const b = planBackup({ destinationRoot: "/b", version: "v1", folders: ["/s"], files: [{ path: "/s/../x.pdf", sha256: HEX("a") }, { path: "/s/a\\..\\b.pdf", sha256: HEX("b") }] });
  assert.deepEqual(b.skipped.map((s) => s.reason), ["PATH_TRAVERSAL", "PATH_TRAVERSAL"]);
  assert.ok(b.copies.every((c) => !c.to.includes("..") && c.to.startsWith("/b/v1/")));
});

test("G4 traversal: isPathInside rejects dot-dot segments, NUL bytes, backslash tricks and sibling prefixes", () => {
  assert.equal(isPathInside("/data/allowed", "/data/allowed/x.txt"), true);
  assert.equal(isPathInside("/data/allowed/", "/data/allowed/sub/y.txt"), true);
  assert.equal(isPathInside("/data/allowed", "/data/allowed-evil/x"), false);
  assert.equal(isPathInside("/data/allowed", "/data/allowed/../secret"), false);
  assert.equal(isPathInside("/data/allowed", "/data/allowed/./ok.txt"), true);
  assert.equal(isPathInside("/data/allowed", "/data/allowed\\..\\secret"), false);
  assert.equal(isPathInside("/data/allowed", "/data/allowed/x\u0000.txt"), false);
  assert.equal(isPathInside("", "/anything"), false);
  assert.equal(isPathInside("/data/..", "/data/../x"), false);
});

/* ---------- G4: malicious CSV / formula injection ---------- */
test("G4 malicious CSV: formula prefixes neutralised, header names cannot pollute prototypes, CRLF tolerated", () => {
  for (const v of ["=2+2", "+SUM(A1)", "-1+1", "@cmd", "\t=1", "\r=1", "=HYPERLINK(\"http://evil.invalid\")"]) {
    const out = csvSafe(v);
    assert.ok(out.startsWith("'"), `must prefix ${JSON.stringify(v)}`);
    assert.equal(out.slice(1), v);
  }
  assert.equal(csvSafe("plain text"), "plain text");
  assert.equal(csvSafe(42), "42");
  assert.equal(csvSafe(null), "");
  const parsed = parseCsv("student_id,__proto__,constructor,score\r\nSYN-1,polluted,evil,=1+1\r\nSYN-2,ok,ok,7\r\n");
  assert.equal({}.polluted, undefined);
  assert.equal(({}).constructor, Object);
  assert.equal(Object.getPrototypeOf({}), Object.prototype);
  assert.equal(Object.prototype.hasOwnProperty.call(parsed.rows[0], "__proto__"), true);
  assert.equal(parsed.rows[0].score, "=1+1");
  assert.equal(csvSafe(parsed.rows[0].score), "'=1+1");
  const r = validateAssessments([{ student_id: "=cmd|' /C calc'!A0", assessment_id: "Q1", score: 5, max_score: 10, assessed_at: "2026-10-05T09:00:00Z" }]);
  assert.equal(r.valid.length, 1);
  assert.equal(csvSafe(r.valid[0].student_id), "'=cmd|' /C calc'!A0");
  assert.doesNotThrow(() => parseCsv("only-header"));
  assert.deepEqual(parseCsv("").rows, []);
});

/* ---------- G4: unauthorised webhook + oversized payload ---------- */
test("G4 webhook: wrong key, missing signature, replayed request and oversized signed payload are rejected", () => {
  const body = { topic: "Homework", message: "All good" };
  const at = "2026-10-12T09:59:40Z";
  const big = { topic: "x", message: "y".repeat(2500) };
  const r = collectFeedback({ secret: SECRET, requests: [
    { id: "a", receivedAt: at, body, signature: signFeedback("attacker-key", body) },
    { id: "b", receivedAt: at, body },
    { id: "c", receivedAt: at, body, signature: signFeedback(SECRET, body), secret: "attacker-key" },
    { id: "d", receivedAt: "2026-10-12T09:50:00Z", body, signature: signFeedback(SECRET, body) },
    { id: "e", receivedAt: at, body: big, signature: signFeedback(SECRET, big) },
  ] }, { now: NOW });
  assert.deepEqual(r.rejected.map((x) => x.code), ["UNAUTHENTICATED", "UNAUTHENTICATED", "REPLAY_OUTSIDE_WINDOW", "PAYLOAD_TOO_LARGE"]);
  assert.equal(r.accepted, 1);
  assert.equal(r.aggregate.byTopic.homework.count, 1);
  assert.equal(r.containsRawMessages, false);
  assert.ok(!JSON.stringify(r).includes("yyyyyyyyyy"));
});

test("G4 webhook: a key supplied by the caller can never authenticate; unset key fails closed", () => {
  const body = { topic: "Homework", message: "Hello" };
  const req = [{ id: "x", receivedAt: "2026-10-12T09:59:40Z", body, signature: signFeedback("attacker-key", body) }];
  assert.equal(collectFeedback({ requests: req }, { now: NOW }).errorCode, "NO_SIGNING_SECRET");
  assert.equal(collectFeedback({ secret: "", requests: req, key: "attacker-key" }, { now: NOW }).errorCode, "NO_SIGNING_SECRET");
  assert.equal(collectFeedback({ secret: SECRET, requests: req }, { now: NOW }).rejected[0].code, "UNAUTHENTICATED");
});

/* ---------- G4: credential redaction ---------- */
test("G4 credential redaction: redactSecrets strips tokens, URL credentials, bearer headers, key=value pairs and private keys", () => {
  const fakeGh = "ghp_" + "A1b2C3d4E5".repeat(4);
  const fakeJwt = ["eyJ" + "hbGciOiJIUzI1NiJ9", "eyJ" + "zdWIiOiIxMjM0NTY3ODkwIn0", "SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV"].join(".");
  const bearer = "abcdefghijklmnopqrstuvwxyz0123456789";
  const urlCred = "https://" + "teacher" + ":" + "s3cretPass" + "@calendar.example.org/feed?token=abcd1234efgh";
  const raw = [
    "Authorization: Bearer " + bearer,
    "token " + fakeGh,
    fakeJwt,
    urlCred,
    "api_key=abcd1234efgh",
    "-----BEGIN " + "PRIVATE KEY-----\nMIIEowIBAAKCAQEA\n-----END " + "PRIVATE KEY-----",
  ].join("\n");
  const { text, count } = redactSecrets(raw);
  for (const leak of [fakeGh, fakeJwt, "s3cretPass", "abcd1234efgh", bearer, "MIIEowIBAAKCAQEA"]) {
    assert.equal(text.includes(leak), false, `leaked ${leak.slice(0, 4)}…`);
  }
  assert.ok(count >= 6, `expected >= 6 redactions, got ${count}`);
  assert.ok(text.includes("[redacted]"));
  assert.equal(redactSecrets("plain log line about a lesson, nothing to hide").count, 0);
  assert.equal(redactSecrets("see https://example.org/lessons/7a for the worksheet").text, "see https://example.org/lessons/7a for the worksheet");
});

/* ---------- G4: ambiguous timeout → uncertain, reconcile before retry ---------- */
test("G4 retry policy: success needs a receipt; definitive failures never retry; not-processed responses retry with bounded backoff", () => {
  const P = { maxRetries: 3, baseDelaySeconds: 2, maxDelaySeconds: 8, random: () => 0 };
  assert.deepEqual(planRetry({ receiptId: "rcpt-1" }, P), { state: "succeeded", action: "none", delaySeconds: 0, reason: "RECEIPT_PRESENT" });
  for (const o of [{ statusCode: 400 }, { statusCode: 401 }, { statusCode: 403 }, { statusCode: 404 }, { statusCode: 409 }, { statusCode: 422 }, { validationFailed: true }, { authFailed: true }]) {
    const p = planRetry(o, P);
    assert.deepEqual([p.state, p.action, p.reason], ["failed", "none", "DEFINITIVE_FAILURE_NO_RETRY"], JSON.stringify(o));
  }
  assert.equal(planRetry({ statusCode: 429, attempt: 1 }, P).action, "retry");
  assert.equal(planRetry({ statusCode: 429, attempt: 1, retryAfterSeconds: 30 }, P).delaySeconds, 8); // clamped
  assert.equal(planRetry({ statusCode: 503, attempt: 2, retryAfterSeconds: 5 }, P).delaySeconds, 5); // honours Retry-After
  assert.equal(planRetry({ statusCode: 503, attempt: 3 }, P).delaySeconds, 8);
  const ex = planRetry({ statusCode: 429, attempt: 4 }, P);
  assert.deepEqual([ex.state, ex.action, ex.reason], ["failed", "none", "RETRIES_EXHAUSTED_NOT_APPLIED"]);
  assert.deepEqual(RETRY_POLICY, { maxRetries: 3, baseDelaySeconds: 2, maxDelaySeconds: 60 });
});

test("G4 ambiguous timeout: unknown outcome is uncertain and must be reconciled before any retry; uncertain is never succeeded", () => {
  const P = { maxRetries: 3, baseDelaySeconds: 2, maxDelaySeconds: 8, random: () => 0 };
  for (const o of [{ timedOut: true, attempt: 1 }, { statusCode: 502, attempt: 1 }, { networkError: true, attempt: 1 }, { statusCode: 500, attempt: 1 }, { attempt: 1 }]) {
    const p = planRetry(o, P);
    assert.deepEqual([p.state, p.action, p.reason], ["uncertain", "reconcile", "AMBIGUOUS_RECONCILE_BEFORE_RETRY"], JSON.stringify(o));
  }
  assert.equal(planRetry({ timedOut: true, attempt: 1, reconciled: true }, P).delaySeconds, 2);
  assert.equal(planRetry({ timedOut: true, attempt: 2, reconciled: true }, P).delaySeconds, 4);
  assert.equal(planRetry({ timedOut: true, attempt: 3, reconciled: true }, P).delaySeconds, 8);
  const ex = planRetry({ timedOut: true, attempt: 4, reconciled: true }, P);
  assert.deepEqual([ex.state, ex.action, ex.reason], ["uncertain", "none", "RETRIES_EXHAUSTED_RECONCILE_MANUALLY"]);
  assert.equal(planRetry({ statusCode: 302, attempt: 1 }, P).reason, "UNCLASSIFIED_OUTCOME_RECONCILE");
  // jitter stays inside the bound
  const j = planRetry({ statusCode: 429, attempt: 1 }, { ...P, random: () => 0.99 });
  assert.ok(j.delaySeconds >= 2 && j.delaySeconds <= 8);
});

test("G4 ambiguous timeout reconciliation: lookup decides — found → succeeded with receipt, not found → retry, lookup error → uncertain/manual", () => {
  const P = { maxRetries: 3, baseDelaySeconds: 2, maxDelaySeconds: 8, random: () => 0 };
  let calls = 0;
  const found = reconcileOutcome({ timedOut: true, attempt: 1 }, () => { calls++; return { found: true, receiptId: "rcpt-9" }; }, P);
  assert.deepEqual(found, { state: "succeeded", action: "none", delaySeconds: 0, reason: "RECONCILED_EFFECT_ALREADY_APPLIED", receiptId: "rcpt-9" });
  assert.equal(calls, 1);
  const notFound = reconcileOutcome({ timedOut: true, attempt: 1 }, () => ({ found: false }), P);
  assert.deepEqual([notFound.state, notFound.action, notFound.delaySeconds, notFound.reason], ["uncertain", "retry", 2, "AMBIGUOUS_CONFIRMED_NOT_APPLIED"]);
  assert.notEqual(notFound.state, "succeeded");
  const failedLookup = reconcileOutcome({ timedOut: true, attempt: 1 }, () => { throw new Error("lookup offline"); }, P);
  assert.deepEqual([failedLookup.state, failedLookup.action, failedLookup.reason], ["uncertain", "none", "RECONCILIATION_FAILED"]);
  const noReceipt = reconcileOutcome({ timedOut: true, attempt: 1 }, () => ({ found: true }), P);
  assert.deepEqual([noReceipt.state, noReceipt.reason], ["uncertain", "RECONCILED_WITHOUT_RECEIPT_MANUAL_REVIEW"]);
  let looked = 0;
  const definitive = reconcileOutcome({ statusCode: 422 }, () => { looked++; return { found: true, receiptId: "x" }; }, P);
  assert.deepEqual([definitive.state, definitive.action, looked], ["failed", "none", 0]);
  // without a lookup function an ambiguous outcome stays uncertain and asks for reconciliation
  assert.equal(reconcileOutcome({ timedOut: true, attempt: 1 }, undefined, P).action, "reconcile");
});

/* ---------- G0: secret scan ---------- */
test("G0 secret scan: rules fire on credential shapes; placeholders and synthetic fixtures stay quiet", () => {
  const gh = "ghp_" + "Ab12".repeat(10);
  const aws = "AKIA" + "IOSFODNN7EXAMPLE";
  const jwt = ["eyJ" + "hbGciOiJIUzI1NiJ9", "eyJ" + "zdWIiOiIxMjM0NTY3ODkwIn0", "SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV"].join(".");
  const pk = "-----BEGIN " + "RSA PRIVATE KEY-----";
  const rules = (s) => scanText(s).map((f) => f.rule);
  assert.ok(rules("token " + gh).includes("github-token"));
  assert.ok(rules("id " + aws).includes("aws-access-key-id"));
  assert.ok(rules(jwt).includes("jwt"));
  assert.ok(rules(pk).includes("private-key"));
  assert.ok(rules("Bearer " + "Z".repeat(30)).includes("bearer-token"));
  assert.ok(rules("npm_" + "a1B2".repeat(9)).includes("npm-token"));
  assert.ok(rules("sk-" + "proj-abc123".repeat(3)).includes("api-secret-key"));
  assert.ok(rules("xoxb-" + "1234567890-abcdefghij").includes("slack-token"));
  assert.ok(rules(["pass", "word"].join("") + ' = "' + "hunter2hunter2" + '"').includes("credential-assignment"));
  assert.ok(rules("DB_PASSWORD=" + "s3cr3tvalue").includes("credential-env-assignment"));
  assert.ok(rules("PASSMARK_R13_WEBHOOK_SIGNATURE=" + "a1b2c3d4e5f6").includes("r13-signing-key-literal"));
  for (const okLine of [
    "DB_PASSWORD=change-me-local-demo-only",
    "PASSMARK_R13_WEBHOOK_SIGNATURE=",
    "PASSMARK_R13_WEBHOOK_SIGNATURE=${PASSMARK_R13_WEBHOOK_SIGNATURE:-}",
    '"secret": "synthetic-webhook-secret",',
    'api_key = "${API_KEY}"',
    "Normal documentation sentence about signing keys.",
  ]) assert.deepEqual(scanText(okLine), [], okLine);
});

test("G0 secret scan: the repository tree has no credential-like material", () => {
  const { files, findings } = scanRepo(".");
  assert.ok(files > 100, `expected the scan to cover the repo, saw ${files} files`);
  assert.deepEqual(findings, []);
});

/* ---------- G0: dependency & licence inventory ---------- */
test("G0 dependency inventory: zero npm packages, built-ins only, digests pinned, committed inventory in sync", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  for (const k of ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]) {
    assert.equal(Object.keys(pkg[k] || {}).length, 0, `unexpected ${k}`);
  }
  const { text, problems } = buildInventory();
  assert.deepEqual(problems, []);
  assert.equal(readFileSync("docs/dependency-inventory.md", "utf8"), text, "run npm run audit:deps");
  assert.match(text, /runtime `dependencies`: \*\*none\*\*/);
  assert.match(text, /Sustainable Use License/);
  assert.match(text, /PostgreSQL Licence/);
  assert.match(text, /PSF-2\.0/);
  assert.doesNotMatch(text, /UNPINNED/);
});
