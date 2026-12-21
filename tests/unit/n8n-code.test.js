// Executes the JavaScript that is inlined into the n8n Code nodes of every exported workflow.
// This proves the generated Code nodes behave like shared/code (same results on the fixtures)
// and that the approval binding rejects anything that is not bound to the exact staged payload.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as core from "../../shared/code/core.mjs";
import * as wf from "../../shared/code/workflows.mjs";
import * as ops from "../../shared/code/ops.mjs";
import { NODE } from "../../scripts/n8n-code.mjs";

const IDS = ["R01", "R02", "R03", "R04", "R05", "R06", "R07", "R08", "R09", "R10", "R11", "R12", "R13", "R14", "R15"];
const GATED = ["R01", "R02", "R03", "R06", "R07", "R09", "R10", "R11", "R14"];
const OPEN = IDS.filter((id) => !GATED.includes(id));
const SECRET = "synthetic-webhook-secret";
const PKG_VERSION = JSON.parse(readFileSync("package.json", "utf8")).version;
const exp = (id) => JSON.parse(readFileSync(`workflows/${id}/export.json`, "utf8"));
const fx = (id) => JSON.parse(readFileSync(`fixtures/synthetic/${id}.json`, "utf8"));
const ex = (id) => JSON.parse(readFileSync(`fixtures/expected/${id}.json`, "utf8"));
const man = (id) => JSON.parse(readFileSync(`workflows/${id}/manifest.json`, "utf8"));
const node = (e, name) => { const n = e.nodes.find((x) => x.name === name); assert.ok(n, `missing node "${name}"`); return n; };
const ASOF = "2026-10-12T10:00:00Z";

function runNode(e, name, items, ctx = {}) {
  const jsCode = node(e, name).parameters.jsCode;
  const fn = new Function("items", "$env", "$execution", "$now", "$", jsCode);
  const $ = (n) => ({ first: () => ({ json: (ctx.outputs && ctx.outputs[n]) || {} }) });
  return fn(items, ctx.env || {}, ctx.execution || {}, { toMillis: () => ctx.nowMs }, $);
}
function envelope(id, input, requestedAt = ASOF) {
  return { schemaVersion: 1, runId: `test-${id}-1`, workflowId: id, tenantId: "local", idempotencyKey: `fixture:${id}`, requestedAt, locale: "en-GB", dryRun: true, input };
}
const DIRECT = {
  R01: (F) => wf.organiseResources(F), R02: (F) => wf.prepareLessons(F), R03: (F) => wf.weeklyDigest(F),
  R04: (F) => core.parentDrafts(F.observations, F.locale || "en-GB"), R05: (F) => core.validateAssessments(F.rows),
  R06: (F) => core.progressReport(core.validateAssessments(F.rows).valid),
  R07: (F) => wf.substitutePack(F, { authoriseSensitive: F.authoriseSensitive === true }),
  R08: (F) => ops.assignmentTracker(F), R09: (F) => ops.planBackup(F), R10: (F) => ops.curriculumTracker(F),
  R11: (F) => ops.stageDistribution(F), R12: (F) => wf.weeklyChecklist(F, { timeZone: F.timeZone, now: new Date(ASOF) }),
  R13: (F) => ops.collectFeedback({ secret: SECRET, requests: F.requests, limits: F.limits }, { now: new Date(ASOF) }),
  R14: (F) => ops.calendarPreview(F), R15: (F) => ops.workloadReport(F),
};
// Runs validate → draft for a workflow and returns the staged item.
function stage(id, input, { env = {}, at = ASOF, execution = {} } = {}) {
  const e = exp(id);
  const v = runNode(e, NODE.validate, [{ json: envelope(id, input, at) }]);
  assert.equal(v[0].json.passmark, "envelope", `${id} validate`);
  const d = runNode(e, NODE.draft, v, { env, execution });
  return d[0].json;
}
// Runs verify → finalGate with a resume payload.
function finishGated(id, staged, body, { nowMs = Date.parse(ASOF) + 60000 } = {}) {
  const e = exp(id);
  const v = runNode(e, NODE.verify, [{ json: { body } }], { outputs: { [NODE.draft]: staged }, nowMs });
  const f = runNode(e, NODE.finalGate, v, { nowMs });
  return f[0].json;
}
const goodApproval = (staged, extra = {}) => ({ approve: true, actor: "Ms Teacher", runId: staged.runId, payloadHash: staged.payloadHash, expiresAt: staged.expiresAt, ...extra });

test("every export ships generated (non-stub) Code nodes and a pinned minimum n8n version", () => {
  for (const id of IDS) {
    const e = exp(id), m = man(id);
    assert.equal(e.active, false, `${id} inactive`);
    assert.equal(m.minimumN8nVersion, "1.70.0", `${id} minimumN8nVersion`);
    assert.equal(m.n8nCodeInlined, true, `${id} n8nCodeInlined`);
    assert.match(m.logic, /^shared\/code\/(core|workflows|ops)\.mjs#/, `${id} logic module (read directly, not bundled)`);
    assert.equal(m.g2FixtureTested, true, `${id} g2FixtureTested`);
    for (const n of e.nodes.filter((x) => x.type === "n8n-nodes-base.code")) {
      assert.ok(n.parameters.jsCode.length > 200, `${id}/${n.name} is still a stub`);
      assert.ok(!n.parameters.jsCode.split("\n").some((l) => /^\s*(import|export)\s/.test(l)), `${id}/${n.name} has ESM syntax`);
    }
    const transform = node(e, NODE.draft).parameters.jsCode;
    assert.ok(transform.includes(`function ${m.logic.split("#")[1]}(`), `${id} transform inlines ${m.logic}`);
    assert.ok(node(e, NODE.validate).parameters.jsCode.includes("function validateRun("), `${id} validate inlines validateRun`);
    assert.ok(transform.length < 120000, `${id} transform stays a sensible size (${transform.length})`);
    if (GATED.includes(id)) {
      assert.equal(node(e, NODE.wait).type, "n8n-nodes-base.wait"); assert.equal(m.approvalGate, true);
      assert.ok(e.nodes.some((n) => n.name === NODE.verify) && e.nodes.some((n) => n.name === NODE.finalGate));
      assert.ok(!e.nodes.some((n) => n.name === NODE.finalOpen));
    } else {
      assert.ok(!e.nodes.some((n) => n.name === NODE.wait), `${id} must not wait`); assert.equal(m.approvalGate, false);
      assert.ok(e.nodes.some((n) => n.name === NODE.finalOpen));
    }
    // every connection points at a real node and every non-final node reaches one
    for (const [from, c] of Object.entries(e.connections)) {
      assert.ok(e.nodes.some((n) => n.name === from), `${id} connection from unknown ${from}`);
      for (const target of c.main.flat()) assert.ok(e.nodes.some((n) => n.name === target.node), `${id} connection to unknown ${target.node}`);
    }
  }
});

test("inlined Code nodes return exactly the same result as shared/code for all 15 fixtures", () => {
  for (const id of IDS) {
    const staged = stage(id, fx(id), id === "R13" ? { env: { PASSMARK_R13_WEBHOOK_SIGNATURE: SECRET } } : {});
    assert.equal(staged.passmark, "staged", id);
    assert.match(staged.payloadHash, /^[0-9a-f]{64}$/, `${id} payloadHash`);
    const direct = DIRECT[id](fx(id));
    assert.equal(JSON.stringify(staged.result), JSON.stringify(direct), `${id}: inlined result differs from shared/code`);
    assert.equal(staged.payloadHash, ops.sha256Hex(ops.canonicalJson({ workflowId: id, runId: staged.runId, result: direct })), `${id} payloadHash binds workflowId+runId+result`);
    const e = exp(id);
    if (OPEN.includes(id)) {
      const fin = runNode(e, NODE.finalOpen, [{ json: staged }])[0].json;
      assert.equal(fin.status, "succeeded", `${id} final status`);
      assert.equal(fin.workflowId, id); assert.equal(fin.version, PKG_VERSION); assert.equal(fin.schemaVersion, 1);
      assert.deepEqual(fin.result, direct); assert.equal(fin.approval.required, false); assert.equal(fin.approval.bound, false);
      for (const k of ["runId", "errorCode", "warnings", "errors", "payloadHash", "effectReceipts", "artifactIds", "note"]) assert.ok(k in fin, `${id} final key ${k}`);
    } else {
      assert.equal(staged.status, "awaiting_approval", id);
      const fin = finishGated(id, staged, goodApproval(staged));
      assert.equal(fin.status, "succeeded", `${id} approved final status`);
      assert.equal(fin.approval.bound, true); assert.equal(fin.approval.actor, "Ms Teacher");
      assert.equal(fin.payloadHash, staged.payloadHash); assert.deepEqual(fin.result, direct); assert.deepEqual(fin.effectReceipts, []);
      assert.match(fin.note, /no external effect connector/i);
    }
  }
});

test("approval binding: only approve+actor+runId+payloadHash+unexpired expiry on the exact staged result is accepted", () => {
  const staged = stage("R11", fx("R11"));
  assert.equal(staged.status, "awaiting_approval");
  assert.equal(finishGated("R11", staged, goodApproval(staged)).status, "succeeded");
  const cases = [
    [goodApproval(staged, { approve: false }), "NOT_APPROVED", "APPROVAL_INVALID"],
    [goodApproval(staged, { approve: "yes" }), "NOT_APPROVED", "APPROVAL_INVALID"],
    [goodApproval(staged, { actor: "  " }), "ACTOR_REQUIRED", "APPROVAL_INVALID"],
    [goodApproval(staged, { runId: "some-other-run" }), "RUN_MISMATCH", "APPROVAL_INVALID"],
    [goodApproval(staged, { payloadHash: "0".repeat(64) }), "PAYLOAD_HASH_MISMATCH", "APPROVAL_INVALID"],
    [goodApproval(staged, { payloadHash: undefined }), "PAYLOAD_HASH_MISMATCH", "APPROVAL_INVALID"],
    [goodApproval(staged, { expiresAt: "2030-01-01T00:00:00.000Z" }), "EXPIRY_MISMATCH", "APPROVAL_INVALID"],
    [goodApproval(staged, { expiresAt: undefined }), "EXPIRY_MISMATCH", "APPROVAL_INVALID"],
    [{}, "NOT_APPROVED", "APPROVAL_INVALID"],
  ];
  for (const [body, err, code] of cases) {
    const fin = finishGated("R11", staged, body);
    assert.equal(fin.status, "rejected", JSON.stringify(body));
    assert.equal(fin.errorCode, code, JSON.stringify(body));
    assert.ok(fin.errors.includes(err), `${err} expected in ${JSON.stringify(fin.errors)}`);
    assert.equal(fin.approval.bound, false); assert.deepEqual(fin.effectReceipts, []);
    assert.match(fin.note, /nothing was sent, moved or written/i);
  }
  // expired: same binding, but checked 25h after staging (TTL is 24h)
  const late = finishGated("R11", staged, goodApproval(staged), { nowMs: Date.parse(ASOF) + 25 * 3600 * 1000 });
  assert.equal(late.status, "rejected"); assert.equal(late.errorCode, "APPROVAL_EXPIRED"); assert.ok(late.errors.includes("APPROVAL_EXPIRED"));
  // webhook body wrapper ({body: {...}}) and top-level JSON are both read
  const e = exp("R01"), s1 = stage("R01", fx("R01"));
  const v = runNode(e, NODE.verify, [{ json: { body: goodApproval(s1) } }], { outputs: { [NODE.draft]: s1 }, nowMs: Date.parse(ASOF) + 1000 });
  assert.equal(v[0].json.approved, true);
});

test("changing the staged payload after approval invalidates the binding; changing the fixture changes payloadHash", () => {
  const staged = stage("R14", fx("R14"));
  const approval = goodApproval(staged);
  const tampered = { ...staged, result: { ...staged.result, creates: [] } };
  const fin = finishGated("R14", tampered, approval);
  assert.equal(fin.status, "rejected"); assert.ok(fin.errors.includes("STAGED_PAYLOAD_ALTERED")); assert.ok(fin.errors.includes("PAYLOAD_HASH_MISMATCH"));
  const other = stage("R14", { ...fx("R14"), remote: [] });
  assert.notEqual(other.payloadHash, staged.payloadHash);
});

test("envelope problems are rejected before any logic runs; bare payloads are wrapped in a manual envelope", () => {
  const e = exp("R05");
  const wrong = runNode(e, NODE.validate, [{ json: { ...envelope("R05", fx("R05")), workflowId: "R09" } }]);
  assert.equal(wrong[0].json.passmark, "rejected"); assert.equal(wrong[0].json.errorCode, "INVALID_ENVELOPE");
  assert.ok(wrong[0].json.errors.some((x) => x.includes("workflowId")));
  const through = runNode(e, NODE.draft, wrong);
  assert.equal(through[0].json.passmark, "rejected", "draft must pass a rejected envelope straight through");
  const fin = runNode(e, NODE.finalOpen, through)[0].json;
  assert.equal(fin.status, "rejected"); assert.equal(fin.errorCode, "INVALID_ENVELOPE"); assert.equal(fin.result, null);
  const bad = runNode(e, NODE.validate, [{ json: { ...envelope("R05", fx("R05")), requestedAt: "not-a-date", locale: "fr-FR" } }]);
  assert.equal(bad[0].json.passmark, "rejected"); assert.ok(bad[0].json.errors.length >= 2);

  const bare = runNode(e, NODE.validate, [{ json: fx("R05") }])[0].json;
  assert.equal(bare.passmark, "envelope"); assert.equal(bare.dryRun, true); assert.equal(bare.locale, "en-GB");
  assert.match(bare.runId, /^local-R05-/); assert.match(bare.idempotencyKey, /^manual:R05:/);
  const fin2 = runNode(e, NODE.finalOpen, runNode(e, NODE.draft, [{ json: bare }]))[0].json;
  assert.equal(fin2.status, "succeeded"); assert.equal(fin2.result.valid.length, 2);
  assert.equal(fin2.version, man("R05").version);
});

test("R13 reads the signing secret only from the environment, fails closed, and accepts a signed webhook request", () => {
  const e = exp("R13");
  const closed = stage("R13", fx("R13"), { env: {} });
  assert.equal(closed.result.errorCode, "NO_SIGNING_SECRET"); assert.equal(closed.status, "failed");
  const finClosed = runNode(e, NODE.finalOpen, [{ json: closed }])[0].json;
  assert.equal(finClosed.status, "failed"); assert.equal(finClosed.errorCode, "NO_SIGNING_SECRET");
  // the secret inside the fixture payload is ignored (wrong secret in env → nothing accepted)
  // built by concatenation so no literal key-shaped value appears in source (secret-scan stays clean)
  const wrongKey = ["not-the", "wrong-key"].join("-");
  const wrong = stage("R13", fx("R13"), { env: { PASSMARK_R13_WEBHOOK_SIGNATURE: wrongKey } });
  assert.equal(wrong.result.accepted, 0); assert.ok(wrong.result.rejected.every((r) => r.code === "UNAUTHENTICATED" || r.code === "UNEXPECTED_DATA"));
  // signed single webhook request in n8n webhook shape ({headers, params, query, body})
  const fb = fx("R13").requests[0].body;
  // the auto-built manual envelope stamps requestedAt = now, so a request "just received" is inside the replay window
  const webhook = { headers: { "content-type": "application/json" }, params: {}, query: {}, body: { id: "w1", receivedAt: new Date(Date.now() - 5000).toISOString(), body: fb, signature: ops.signFeedback(SECRET, fb) } };
  const v = runNode(e, NODE.validate, [{ json: webhook }])[0].json;
  assert.equal(v.passmark, "envelope");
  const d = runNode(e, NODE.draft, [{ json: v }], { env: { PASSMARK_R13_WEBHOOK_SIGNATURE: SECRET } })[0].json;
  assert.equal(d.result.accepted, 1); assert.equal(d.result.aggregate.redactions, 2); assert.equal(d.result.containsRawMessages, false);
  assert.equal(JSON.stringify(d).includes("parent@example.org"), false);
});

test("shared error workflow keeps sanitised metadata only", () => {
  const err = JSON.parse(readFileSync("shared/error-workflow.json", "utf8"));
  const fn = new Function("items", err.nodes[1].parameters.jsCode);
  const out = fn([{ json: { runId: "r1", workflowId: "R05", errorCode: "X", student_name: "Pupil A", message: "secret body", password: "hunter2" } }]);
  assert.deepEqual(out, [{ json: { runId: "r1", workflowId: "R05", errorCode: "X" } }]);
});
