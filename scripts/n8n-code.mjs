// Builds the JavaScript that is inlined into n8n Code nodes (typeVersion 2).
// Source of truth is shared/code/*.mjs — nothing here re-implements workflow logic;
// it strips ESM syntax, wires module dependencies and wraps each function in the
// small n8n glue node (envelope check, stage + payload hash, approval binding).
// scripts/generate-catalogue.mjs embeds the result in workflows/Rxx/export.json.
import { readFileSync } from "node:fs";

const FILES = { core: "shared/code/core.mjs", workflows: "shared/code/workflows.mjs", ops: "shared/code/ops.mjs" };
const DEPS = { core: [], workflows: [], ops: ["workflows"] };

function loadModule(name) {
  let src = readFileSync(FILES[name], "utf8");
  const imports = [];
  src = src.replace(/^import\s*\{([^}]*)\}\s*from\s*["']\.\/([A-Za-z0-9_-]+)\.mjs["'];?[ \t]*$/gm, (_, names, mod) => {
    imports.push({ mod, names: names.split(",").map((s) => s.trim()).filter(Boolean).map((s) => s.split(/\s+as\s+/).map((x) => x.trim())) });
    return "";
  });
  const exported = [];
  for (const m of src.matchAll(/^export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm)) exported.push(m[1]);
  src = src.replace(/^export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, "");
  const leftover = src.split("\n").find((l) => /^\s*(import|export)\s/.test(l));
  if (leftover) throw new Error(`n8n-code: unbundled ESM syntax in ${name}: ${leftover.trim()}`);
  return { src, imports, exported };
}

// Inline one or more modules as an IIFE bundle: `const __pm = { core, workflows, ops }`.
export function bundle(modules) {
  const order = [];
  const add = (m) => { for (const d of DEPS[m]) add(d); if (!order.includes(m)) order.push(m); };
  modules.forEach(add);
  let code = "// Passmark inlined bundle — generated from shared/code/*.mjs by scripts/n8n-code.mjs. Do not edit in n8n; edit shared/code and re-run npm run generate.\n";
  code += "const __pm = (() => {\n  const __pm = {};\n";
  for (const m of order) {
    const { src, imports, exported } = loadModule(m);
    for (const imp of imports) {
      if (!order.includes(imp.mod)) throw new Error(`n8n-code: ${m} imports ${imp.mod} which was not bundled`);
      const names = imp.names.map(([a, b]) => (b === undefined || a === b ? a : `${a}: ${b}`)).join(", ");
      code += "  const { " + names + " } = __pm." + imp.mod + ";\n";
    }
    // String concatenation only: module source contains backticks and ${...} of its own.
    code += "  __pm." + m + " = (() => {\n" + src.trimEnd() + "\n    return { " + exported.join(", ") + " };\n  })();\n";
  }
  code += "  return __pm;\n})();\n";
  return code;
}

const MODULES_FOR = (id) => (["R04", "R05", "R06"].includes(id) ? ["core"] : ["workflows"].includes(id) ? ["workflows"] : ["ops"]);

// One call expression per workflow. `data` is the envelope input; `now` is a Date built from requestedAt.
const CALL = {
  R01: "__pm.workflows.organiseResources(data)",
  R02: "__pm.workflows.prepareLessons(data)",
  R03: "__pm.workflows.weeklyDigest(data)",
  R04: "__pm.core.parentDrafts(data.observations, data.locale || 'en-GB')",
  R05: "__pm.core.validateAssessments(data.rows)",
  R06: "__pm.core.progressReport(__pm.core.validateAssessments(data.rows).valid)",
  R07: "__pm.workflows.substitutePack(data, { authoriseSensitive: data.authoriseSensitive === true })",
  R08: "__pm.ops.assignmentTracker(data)",
  R09: "__pm.ops.planBackup(data)",
  R10: "__pm.ops.curriculumTracker(data)",
  R11: "__pm.ops.stageDistribution(data)",
  R12: "__pm.workflows.weeklyChecklist(data, { timeZone: data.timeZone, now: now })",
  R13: "__pm.ops.collectFeedback(data, { now: now })",
  R14: "__pm.ops.calendarPreview(data)",
  R15: "__pm.ops.workloadReport(data)",
};

// Node names are shared between the generator (connections) and the code (cross-references).
export const NODE = {
  validate: "Validate envelope",
  draft: "Deterministic draft (inline logic)",
  wait: "Wait for approval (resume webhook)",
  verify: "Verify approval binding",
  finalGate: "Build result (from approval)",
  finalOpen: "Build result (no approval needed)",
};

const R13_INPUT = `  let data;
  if (data0 && Array.isArray(data0.requests)) {
    // Batch shape ({requests, limits}): the signing key is NEVER taken from the payload.
    data = { secret: signingKey, requests: data0.requests, limits: data0.limits, allowedFields: data0.allowedFields };
  } else if (data0 && data0.body && typeof data0.body === "object" && data0.signature) {
    // Single signed webhook request: {id, receivedAt, body, signature}.
    data = { secret: signingKey, requests: [{ id: String(data0.id || "webhook-" + env.runId), receivedAt: data0.receivedAt || now.toISOString(), body: data0.body, signature: String(data0.signature) }], limits: data0.limits };
  } else {
    data = { secret: signingKey, requests: [], limits: data0 && data0.limits };
  }`;

export function validateEnvelopeCode(id) {
  return `${bundle(["core"])}const __WF = ${JSON.stringify(id)};
// Accepts either a full run envelope ({schemaVersion:1, ..., input}) or a bare fixture/webhook payload,
// which is wrapped in a synthetic manual envelope (dryRun:true, unique runId, idempotencyKey manual:<id>:<time>).
const out = [];
let seq = 0;
for (const item of items) {
  const raw = item && item.json && typeof item.json === "object" ? item.json : {};
  let env;
  if (raw.schemaVersion === 1 && raw.input && typeof raw.input === "object") {
    env = raw;
  } else {
    let input = raw;
    const isWebhook = raw.headers && raw.body !== undefined && (raw.params !== undefined || raw.query !== undefined);
    if (isWebhook) input = raw.body && typeof raw.body === "object" ? raw.body : {};
    const stamp = new Date().toISOString();
    env = { schemaVersion: 1, runId: "local-" + __WF + "-" + Date.now().toString(36) + "-" + (seq++), workflowId: __WF, tenantId: "local", idempotencyKey: "manual:" + __WF + ":" + stamp, requestedAt: stamp, locale: "en-GB", dryRun: true, input: input };
  }
  const v = __pm.core.validateRun(env);
  if (env.workflowId !== __WF) { v.ok = false; v.errors.push("workflowId must be " + __WF + " for this export"); }
  if (!env.requestedAt || Number.isNaN(Date.parse(env.requestedAt))) { v.ok = false; v.errors.push("requestedAt must be an ISO date-time"); }
  if (typeof env.dryRun !== "boolean") { v.ok = false; v.errors.push("dryRun must be boolean"); }
  out.push({ json: v.ok
    ? { passmark: "envelope", runId: env.runId, workflowId: __WF, idempotencyKey: env.idempotencyKey, requestedAt: env.requestedAt, locale: env.locale, dryRun: env.dryRun, input: env.input, envelope: env }
    : { passmark: "rejected", runId: env.runId || null, workflowId: __WF, errorCode: "INVALID_ENVELOPE", errors: v.errors } });
}
return out;
`;
}

export function draftCode(id, { gate, ttlSeconds, version }) {
  const r13 = id === "R13";
  return `${bundle(["core", "workflows", "ops"])}const __WF = ${JSON.stringify(id)};
const __VERSION = ${JSON.stringify(version)};
const __GATE = ${gate ? "true" : "false"};
const __TTL = ${Number(ttlSeconds)};
// Deterministic transform, no AI. Draft-only/dry-run: nothing is sent, moved or written here.
// payloadHash = sha256(canonicalJson({workflowId, runId, result})) — approval is bound to this exact result.
const out = [];
for (const item of items) {
  const j = item && item.json && typeof item.json === "object" ? item.json : {};
  if (j.passmark !== "envelope") { out.push({ json: j }); continue; }
  const env = j.envelope;
  const now = new Date(env.requestedAt);
  const data0 = env.input && typeof env.input === "object" ? env.input : {};
${r13 ? `  let signingKey = "";
  try { if (typeof $env !== "undefined" && $env) signingKey = $env.PASSMARK_R13_WEBHOOK_SIGNATURE || ""; } catch (e) { signingKey = ""; }
${R13_INPUT}` : `  const data = data0;`}
  let result;
  try {
    result = ${CALL[id]};
  } catch (e) {
    out.push({ json: { passmark: "staged", runId: env.runId, workflowId: __WF, idempotencyKey: env.idempotencyKey, tenantId: env.tenantId, locale: env.locale, dryRun: env.dryRun === true, status: "failed", errorCode: "LOGIC_ERROR", payloadHash: null, expiresAt: null, resumeUrl: "", result: null, warnings: [String((e && e.message) || e)] } });
    continue;
  }
  const warnings = Array.isArray(result && result.warnings) ? result.warnings.map(String) : [];
  const errorCode = result && result.errorCode ? String(result.errorCode) : null;
  const status = errorCode ? "failed" : __GATE ? "awaiting_approval" : "succeeded";
  const payloadHash = __pm.ops.sha256Hex(__pm.ops.canonicalJson({ workflowId: __WF, runId: env.runId, result: result }));
  const expiresAt = new Date(now.getTime() + __TTL * 1000).toISOString();
  let resumeUrl = "";
  try { resumeUrl = typeof $execution !== "undefined" && $execution && $execution.resumeUrl ? String($execution.resumeUrl) : ""; } catch (e) { resumeUrl = ""; }
  out.push({ json: { passmark: "staged", runId: env.runId, workflowId: __WF, idempotencyKey: env.idempotencyKey, tenantId: env.tenantId, locale: env.locale, dryRun: env.dryRun === true, status: status, errorCode: errorCode, payloadHash: payloadHash, expiresAt: expiresAt, resumeUrl: resumeUrl, result: result, warnings: warnings } });
}
return out;
`;
}

export function verifyApprovalCode() {
  return `${bundle(["ops"])}// Approval binding: the resume payload must approve THIS run, THIS exact payloadHash and THIS expiry.
// Expected resume body: {"approve": true, "actor": "<name>", "runId": "...", "payloadHash": "...", "expiresAt": "..."}
const out = [];
let staged = {};
try { staged = $(${JSON.stringify(NODE.draft)}).first().json || {}; } catch (e) { staged = {}; }
let nowMs = Date.now();
try { if (typeof $now !== "undefined" && $now && typeof $now.toMillis === "function") nowMs = $now.toMillis(); } catch (e) { nowMs = Date.now(); }
for (const item of items) {
  const raw = item && item.json && typeof item.json === "object" ? item.json : {};
  const body = raw.body && typeof raw.body === "object" && !Array.isArray(raw.body) ? raw.body : raw;
  const errors = [];
  if (body.approve !== true) errors.push("NOT_APPROVED");
  const actor = typeof body.actor === "string" ? body.actor.trim().slice(0, 200) : "";
  if (!actor) errors.push("ACTOR_REQUIRED");
  if (!staged.runId || body.runId !== staged.runId) errors.push("RUN_MISMATCH");
  // Recompute the hash from the staged result: a staged item whose result was altered after staging fails here.
  const recomputed = staged.result == null || !staged.runId ? "" : __pm.ops.sha256Hex(__pm.ops.canonicalJson({ workflowId: staged.workflowId, runId: staged.runId, result: staged.result }));
  if (!recomputed || !staged.payloadHash || !__pm.ops.constantTimeEqual(recomputed, String(staged.payloadHash))) errors.push("STAGED_PAYLOAD_ALTERED");
  const givenHash = typeof body.payloadHash === "string" ? body.payloadHash.trim().toLowerCase() : "";
  if (!givenHash || !recomputed || !__pm.ops.constantTimeEqual(givenHash, recomputed)) errors.push("PAYLOAD_HASH_MISMATCH");
  const expiresAt = typeof body.expiresAt === "string" ? body.expiresAt : "";
  if (!expiresAt || body.expiresAt !== staged.expiresAt) errors.push("EXPIRY_MISMATCH");
  if (!staged.expiresAt || Number.isNaN(Date.parse(staged.expiresAt)) || Date.parse(staged.expiresAt) < nowMs) errors.push("APPROVAL_EXPIRED");
  out.push({ json: { passmark: "approval", approved: errors.length === 0, actor: actor || null, errors: errors, checkedAt: new Date(nowMs).toISOString(), staged: staged } });
}
return out;
`;
}

const HEAD = (version) => `const __WF = ${JSON.stringify(version.id)};
const __VERSION = ${JSON.stringify(version.version)};
const out = [];
const baseResult = () => ({ schemaVersion: 1, workflowId: __WF, version: __VERSION, runId: null, status: "failed", errorCode: null, warnings: [], errors: [], result: null, payloadHash: null, approval: null, effectReceipts: [], artifactIds: [], note: "" });
`;

export function finalGateCode(id, version) {
  return `${HEAD({ id, version })}// Final result after the Wait node. Any failed check → rejected, nothing happened.
let nowMs = Date.now();
try { if (typeof $now !== "undefined" && $now && typeof $now.toMillis === "function") nowMs = $now.toMillis(); } catch (e) { nowMs = Date.now(); }
for (const item of items) {
  const j = item && item.json && typeof item.json === "object" ? item.json : {};
  const r = baseResult();
  if (j.passmark === "rejected") { r.runId = j.runId || null; r.status = "rejected"; r.errorCode = j.errorCode || "INVALID_ENVELOPE"; r.errors = j.errors || []; r.note = "Envelope rejected before any logic ran. Nothing happened."; out.push({ json: r }); continue; }
  if (j.passmark !== "approval") { r.errorCode = "UNEXPECTED_STATE"; r.errors = ["Expected the Verify approval binding node output"]; r.note = "Nothing happened."; out.push({ json: r }); continue; }
  const st = j.staged && typeof j.staged === "object" ? j.staged : {};
  const errors = Array.isArray(j.errors) ? j.errors.map(String) : [];
  const ok = j.approved === true && errors.length === 0;
  r.runId = st.runId || null;
  r.status = ok ? "succeeded" : "rejected";
  r.errorCode = ok ? null : errors.includes("APPROVAL_EXPIRED") ? "APPROVAL_EXPIRED" : "APPROVAL_INVALID";
  r.warnings = Array.isArray(st.warnings) ? st.warnings : [];
  r.errors = ok ? [] : errors;
  r.result = st.result == null ? null : st.result;
  r.payloadHash = st.payloadHash || null;
  r.approval = { required: true, bound: ok, actor: j.actor || null, payloadHash: st.payloadHash || null, expiresAt: st.expiresAt || null, approvedAt: ok ? new Date(nowMs).toISOString() : null };
  r.note = ok
    ? "Approval binding verified (actor, runId, payloadHash, expiry). Passmark ships no external effect connector — nothing was sent, moved or written by this export."
    : "Approval binding not verified — the run is rejected and nothing was sent, moved or written.";
  out.push({ json: r });
}
return out;
`;
}

export function finalOpenCode(id, version) {
  return `${HEAD({ id, version })}// Final result for report/draft-only workflows: no approval gate, no external effect.
for (const item of items) {
  const j = item && item.json && typeof item.json === "object" ? item.json : {};
  const r = baseResult();
  if (j.passmark === "rejected") { r.runId = j.runId || null; r.status = "rejected"; r.errorCode = j.errorCode || "INVALID_ENVELOPE"; r.errors = j.errors || []; r.note = "Envelope rejected before any logic ran. Nothing happened."; out.push({ json: r }); continue; }
  if (j.passmark !== "staged") { r.errorCode = "UNEXPECTED_STATE"; r.errors = ["Expected the Deterministic draft node output"]; r.note = "Nothing happened."; out.push({ json: r }); continue; }
  const errorCode = j.errorCode || (j.result && j.result.errorCode) || null;
  r.runId = j.runId || null;
  r.status = errorCode ? "failed" : "succeeded";
  r.errorCode = errorCode ? String(errorCode) : null;
  r.warnings = Array.isArray(j.warnings) ? j.warnings : [];
  r.result = j.result == null ? null : j.result;
  r.payloadHash = j.payloadHash || null;
  r.approval = { required: false, bound: false, actor: null, payloadHash: null, expiresAt: null, approvedAt: null };
  r.note = "Report/draft only: no approval gate and no external effect. payloadHash identifies this exact result (sha256 of canonical JSON {workflowId, runId, result}).";
  out.push({ json: r });
}
return out;
`;
}

export const BUNDLE_MODULES = { core: ["core"], workflows: ["workflows"], ops: ["workflows", "ops"] };
export { MODULES_FOR };
