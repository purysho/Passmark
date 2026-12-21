// Passmark workflow logic — R08, R09, R10, R11, R13, R14, R15. Pure, dependency-free, deterministic.
// Includes a compact synchronous SHA-256 / HMAC-SHA256 (UTF-8) used for approval payload
// binding (R11/R14) and webhook signatures (R13). No function here sends, deletes or modifies
// anything: every output is a report, a staged package or a preview awaiting approval.

import {safeName, toUtcDate} from "./workflows.mjs";

const str = (v) => (typeof v === "string" ? v : v == null ? "" : String(v));
const arr = (v) => (Array.isArray(v) ? v : []);
const norm = (s) => str(s).trim().toLowerCase();
const iso = (d) => (d instanceof Date && !Number.isNaN(d.getTime()) ? d.toISOString() : null);

/* ---------------- SHA-256 / HMAC-SHA256 (synchronous, strings as UTF-8) ---------------- */

const K256 = new Uint32Array([
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2,
]);

function sha256Bytes(bytes) {
  const len = bytes.length, bitLen = len * 8;
  const withPad = new Uint8Array((((len + 9 + 63) >> 6) << 6));
  withPad.set(bytes); withPad[len] = 0x80;
  const dv = new DataView(withPad.buffer);
  dv.setUint32(withPad.length - 8, Math.floor(bitLen / 0x100000000));
  dv.setUint32(withPad.length - 4, bitLen >>> 0);
  const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
  const w = new Uint32Array(64);
  const rr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < withPad.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25), ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K256[i] + w[i]) >>> 0;
      const S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22), maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return H;
}
const enc = (s) => new TextEncoder().encode(str(s));
const hex = (u8) => [...u8].map((b) => b.toString(16).padStart(2, "0")).join("");
const wordsHex = (H) => [...H].map((x) => x.toString(16).padStart(8, "0")).join("");

export function sha256Hex(message) { return wordsHex(sha256Bytes(enc(message))); }

const bytesOf = (hexStr) => { const out = new Uint8Array(hexStr.length / 2); for (let i = 0; i < out.length; i++) out[i] = parseInt(hexStr.substr(i * 2, 2), 16); return out; };

// HMAC-SHA256 = H(opad || H(ipad || message)), keys longer than the 64-byte block are hashed first.
export function hmacSha256Hex(key, message) {
  let k = enc(key);
  if (k.length > 64) k = bytesOf(sha256Hex(key));
  const block = new Uint8Array(64); block.set(k);
  const ipad = block.map((b) => b ^ 0x36), opad = block.map((b) => b ^ 0x5c);
  const msg = enc(message);
  const inner = new Uint8Array(64 + msg.length); inner.set(ipad); inner.set(msg, 64);
  const innerDigest = bytesOf(wordsHex(sha256Bytes(inner)));
  const outer = new Uint8Array(64 + 32); outer.set(opad); outer.set(innerDigest, 64);
  return wordsHex(sha256Bytes(outer));
}

// Deterministic JSON with recursively sorted keys — the bytes both sides sign/compare.
export function canonicalJson(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(v[k])}`).join(",")}}`;
}
export function constantTimeEqual(a, b) {
  const x = str(a), y = str(b); let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x.charCodeAt(i) || 0) ^ (y.charCodeAt(i) || 0);
  return diff === 0;
}

/* ---------------- R08 Assignment tracker ---------------- */

export function assignmentTracker(input = {}) {
  const assignments = arr(input?.assignments).filter((a) => a && str(a.id));
  const roster = [], warnings = [], unmatched = [], duplicates = [], outstanding = [], submitted = [];
  const seenStudent = new Set(), seenAlias = new Map();
  arr(input?.roster).forEach((r, i) => {
    const sid = str(r?.student_id).trim();
    if (!sid) { warnings.push(`ROSTER_ROW_WITHOUT_STABLE_ID:${i}`); return; }
    if (seenStudent.has(sid)) { duplicates.push({ student_id: sid, reason: "duplicate roster entry ignored" }); return; }
    seenStudent.add(sid);
    const alias = str(r.alias) || sid;
    if (seenAlias.has(norm(alias))) warnings.push(`DUPLICATE_ALIAS:${alias}`);
    seenAlias.set(norm(alias), sid);
    roster.push({ student_id: sid, alias });
  });
  if (!roster.length) warnings.push("EMPTY_ROSTER");
  if (!assignments.length) warnings.push("EMPTY_ASSIGNMENTS");

  const submittedKeys = new Set(), seenSubmissionIds = new Set();
  arr(input?.submissions).forEach((s, i) => {
    const sid = str(s?.student_id).trim(), aid = str(s?.assignment_id).trim();
    if (!sid || !aid) { warnings.push(`MALFORMED_SUBMISSION:${i}`); return; }
    if (!seenStudent.has(sid)) { unmatched.push({ student_id: sid, assignment_id: aid, reason: "NOT_ON_ROSTER — not joined by name or alias" }); return; }
    const key = `${sid}|${aid}`, subId = str(s.submission_id) || key;
    if (seenSubmissionIds.has(subId)) { duplicates.push({ submission_id: subId, reason: "duplicate submission ignored" }); return; }
    seenSubmissionIds.add(subId);
    if (submittedKeys.has(key)) return;
    submittedKeys.add(key); submitted.push({ student_id: sid, assignment_id: aid, submitted_at: str(s.submitted_at) });
  });

  const assignmentIds = new Set(assignments.map((a) => str(a.id)));
  for (const sid of submittedKeys) if (!assignmentIds.has(sid.split("|")[1])) warnings.push(`SUBMISSION_FOR_UNKNOWN_ASSIGNMENT:${sid.split("|")[1]}`);

  for (const a of assignments) for (const r of roster) {
    if (!submittedKeys.has(`${r.student_id}|${str(a.id)}`)) outstanding.push({ student_id: r.student_id, alias: r.alias, assignment_id: str(a.id), title: str(a.title), due: str(a.due) || null });
  }
  return {
    status: "report", outstanding, unmatchedSubmissions: unmatched, duplicates, warnings,
    summary: { roster: roster.length, assignments: assignments.length, submitted: submitted.length, outstanding: outstanding.length, unmatchedSubmissions: unmatched.length },
    note: "Outstanding work is flagged for the teacher. No automatic penalties and no messages are generated.",
  };
}

/* ---------------- R09 Resource backup ---------------- */

const HEX64 = /^[0-9a-f]{64}$/i;

export function planBackup(input = {}, { restoreSampleSize = 2 } = {}) {
  const version = str(input?.version).trim() || "unversioned";
  const destinationRoot = str(input?.destinationRoot).replace(/[\\/]+$/, "");
  const sourceRoot = str(input?.sourceRoot).replace(/[\\/]+$/, "");
  const warnings = [], skipped = [], copies = [], conflicts = [], seen = new Map();
  if (!str(input?.version).trim()) warnings.push("NO_VERSION");
  if (!destinationRoot) warnings.push("NO_DESTINATION");
  if (!arr(input?.folders).length) warnings.push("NO_FOLDERS_SELECTED");
  const files = arr(input?.files);
  if (!files.length) warnings.push("EMPTY_FILE_LIST");

  for (const [i, f] of files.entries()) {
    const rawPath = str(f?.path);
    if (!rawPath) { skipped.push({ index: i, reason: "NO_PATH" }); continue; }
    if (rawPath.includes("..")) { skipped.push({ path: rawPath, reason: "PATH_TRAVERSAL" }); continue; }
    const sha = str(f?.sha256).toLowerCase();
    if (!HEX64.test(sha)) { skipped.push({ path: rawPath, reason: "MISSING_OR_INVALID_SHA256" }); continue; }
    const rel = (sourceRoot && rawPath.startsWith(sourceRoot + "/") ? rawPath.slice(sourceRoot.length + 1) : rawPath.replace(/^\/+/, "")).split("/").map(safeName).join("/");
    const to = `${destinationRoot}/${version}/${rel}`;
    if (seen.has(to)) {
      if (seen.get(to) !== sha) conflicts.push({ path: rawPath, reason: "SAME_DESTINATION_DIFFERENT_CHECKSUM" });
      else skipped.push({ path: rawPath, reason: "ALREADY_IN_PLAN" });
      continue;
    }
    seen.set(to, sha);
    copies.push({ from: rawPath, to, sha256: sha, size: Number.isFinite(+f?.size) ? +f.size : null });
  }

  // Deterministic restore sample: evenly spaced across the copy list.
  const n = Math.min(Math.max(0, Math.floor(+restoreSampleSize) || 0), copies.length);
  const restoreSample = n ? [...new Set(Array.from({ length: n }, (_, i) => copies[Math.floor((i * copies.length) / n)]))]
    .map((c) => ({ path: c.to, expectedSha256: c.sha256, verify: "recompute sha256 after restore; must equal expectedSha256" })) : [];

  return {
    status: "plan", version, destinationRoot: destinationRoot ? `${destinationRoot}/${version}` : "",
    copies, restoreSample, conflicts, skipped, warnings,
    noSourceDeletion: true, sourceDeleted: 0,
    summary: { files: files.length, toCopy: copies.length, bytes: copies.reduce((a, c) => a + (c.size || 0), 0), restoreSample: restoreSample.length, skipped: skipped.length, conflicts: conflicts.length },
    note: "Copy-and-verify plan for a new versioned destination. Source files are never deleted or moved.",
  };
}

/* ---------------- R10 Curriculum tracker ---------------- */

export function curriculumTracker(input = {}) {
  const warnings = [], reviewQueue = [], objectives = [], seenObj = new Set();
  const byId = new Map();
  arr(input?.objectives).forEach((o, i) => {
    const id = norm(o?.id);
    if (!id) { warnings.push(`OBJECTIVE_WITHOUT_ID:${i}`); return; }
    if (seenObj.has(id)) { warnings.push(`DUPLICATE_OBJECTIVE:${str(o.id)}`); return; }
    seenObj.add(id);
    const rec = { id: str(o.id).trim(), title: str(o.title), covered: false, lessonCount: 0, lessons: [] };
    objectives.push(rec); byId.set(id, rec);
  });
  if (!objectives.length) warnings.push("NO_OBJECTIVES");
  const seenLesson = new Set(); let lessonsCount = 0;
  arr(input?.lessons).forEach((l, i) => {
    const lid = str(l?.id) || `lesson-${i + 1}`;
    if (seenLesson.has(lid)) { warnings.push(`DUPLICATE_LESSON:${lid}`); return; }
    seenLesson.add(lid); lessonsCount++;
    const ids = [...new Set(arr(l?.objectiveIds).map(norm).filter(Boolean))];
    if (!ids.length) { reviewQueue.push({ lesson: lid, title: str(l.title), issue: "NO_OBJECTIVE_MAPPED" }); return; }
    for (const oid of ids) {
      const rec = byId.get(oid);
      if (!rec) { reviewQueue.push({ lesson: lid, title: str(l.title), objectiveId: str(oid), issue: "UNKNOWN_OBJECTIVE" }); continue; }
      rec.covered = true; rec.lessonCount++; rec.lessons.push(lid);
    }
  });
  const covered = objectives.filter((o) => o.covered).length;
  return {
    status: "report", coverage: objectives, uncovered: objectives.filter((o) => !o.covered).map((o) => o.id), reviewQueue, warnings,
    summary: { objectives: objectives.length, covered, uncovered: objectives.length - covered, lessons: lessonsCount, lessonsWithNoObjective: reviewQueue.filter((r) => r.issue === "NO_OBJECTIVE_MAPPED").length, reviewItems: reviewQueue.length, percentCovered: objectives.length ? Math.round((covered / objectives.length) * 100) : 0 },
    note: "Coverage maps explicit objective IDs only — no fuzzy or inferred matching. Unmatched items wait in reviewQueue.",
  };
}

/* ---------------- R11 Resource distributor ---------------- */

export function stageDistribution(input = {}) {
  const files = arr(input?.files || input?.resourceIndex).filter(Boolean);
  const byId = new Map(files.map((f) => [norm(f.id || f.title), f]));
  const packages = [], blocked = [], warnings = [];
  for (const g of arr(input?.groups)) {
    if (!g) continue;
    const groupId = str(g.group_id);
    const audience = [...new Set(arr(g.audience).map((s) => str(s).trim()).filter(Boolean))];
    const reasons = [], pkgFiles = [], missing = [];
    if (!groupId) reasons.push("MISSING_GROUP_ID");
    if (!audience.length) reasons.push("EMPTY_AUDIENCE");
    for (const ref of arr(g.resources)) {
      const f = byId.get(norm(ref));
      if (!f) { missing.push(str(ref)); continue; }
      pkgFiles.push({ ref: str(f.id || f.title), title: str(f.title), path: str(f.path) });
    }
    if (missing.length) reasons.push("MISSING_RESOURCES");
    const payload = { group_id: groupId, audience: [...audience].sort(), files: pkgFiles.map((f) => f.ref).sort() };
    const payloadHash = sha256Hex(canonicalJson(payload));
    const pkg = {
      group_id: groupId, audience, files: pkgFiles, missing, payloadHash, requiresApproval: true,
      approvalBinds: { actor: true, destination: true, payloadHash: payloadHash, expiresAt: true, runId: true },
      blocked: reasons.length > 0, blockReasons: reasons, delivered: false, staged: reasons.length === 0,
    };
    if (pkg.blocked) blocked.push({ group_id: groupId, reasons }); else packages.push(pkg);
    if (missing.length) warnings.push(`MISSING_RESOURCES:${groupId}`);
  }
  if (!arr(input?.groups).length) warnings.push("NO_GROUPS");
  return {
    status: packages.length ? "awaiting_approval" : "rejected",
    packages, blocked, warnings,
    summary: { groups: arr(input?.groups).length, staged: packages.length, blocked: blocked.length, files: packages.reduce((n, p) => n + p.files.length, 0) },
    note: "Packages are staged only. Delivery happens after a human approves audience + payloadHash; any later change invalidates the approval.",
  };
}

/* ---------------- R13 Feedback collector ---------------- */

export function signFeedback(secret, body) { return hmacSha256Hex(secret, canonicalJson(body)); }

const DEFAULT_FIELDS = ["topic", "message", "sentiment"];
const redact = (text) => {
  let n = 0; const bump = () => { n++; return "[redacted]"; };
  let s = str(text).replace(/\s+/g, " ").trim();
  s = s.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, bump);
  s = s.replace(/(?:\+?\d[\d\s().-]{7,}\d)/g, (m) => (m.replace(/\D/g, "").length >= 8 ? bump() : m));
  return { text: s, count: n };
};

export function collectFeedback(input = {}, { now = new Date(), limits = {} } = {}) {
  const secret = str(input?.secret);
  const maxPerWindow = Number.isFinite(+limits.maxPerWindow) ? +limits.maxPerWindow : (Number.isFinite(+input?.limits?.maxPerWindow) ? +input.limits.maxPerWindow : 5);
  const windowSeconds = Number.isFinite(+limits.windowSeconds) ? +limits.windowSeconds : (Number.isFinite(+input?.limits?.windowSeconds) ? +input.limits.windowSeconds : 60);
  const replayWindowSeconds = Number.isFinite(+limits.replayWindowSeconds) ? +limits.replayWindowSeconds : (Number.isFinite(+input?.limits?.replayWindowSeconds) ? +input.limits.replayWindowSeconds : 300);
  const maxBytes = Number.isFinite(+limits.maxBytes) ? +limits.maxBytes : (Number.isFinite(+input?.limits?.maxBytes) ? +input.limits.maxBytes : 2000);
  const allowedFields = arr(input?.allowedFields).length ? input.allowedFields.map(str) : DEFAULT_FIELDS;
  const nowDate = now instanceof Date ? now : new Date(now);
  const rejected = [], acceptedTimes = [], seenIds = new Set(), byTopic = {};
  let accepted = 0, redactions = 0;
  if (!secret) return { status: "failed", errorCode: "NO_SIGNING_SECRET", accepted: 0, rejected: [], aggregate: null, warnings: ["NO_SIGNING_SECRET"] };
  if (!iso(nowDate)) return { status: "failed", errorCode: "INVALID_NOW", accepted: 0, rejected: [], aggregate: null, warnings: ["INVALID_NOW"] };

  const requests = arr(input?.requests);
  requests.forEach((r, index) => {
    const reject = (code) => rejected.push({ index, id: str(r?.id) || null, code });
    const body = r?.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) return reject("UNEXPECTED_DATA");
    if (JSON.stringify(body).length > maxBytes) return reject("PAYLOAD_TOO_LARGE");
    if (Object.keys(body).some((k) => !allowedFields.includes(k))) return reject("UNEXPECTED_DATA");
    if (!str(body.message).trim()) return reject("MISSING_MESSAGE");
    const received = new Date(str(r?.receivedAt));
    if (!iso(received)) return reject("BAD_TIMESTAMP");
    if (Math.abs(nowDate - received) > replayWindowSeconds * 1000) return reject("REPLAY_OUTSIDE_WINDOW");
    if (!constantTimeEqual(str(r?.signature).toLowerCase(), signFeedback(secret, body))) return reject("UNAUTHENTICATED");
    const id = str(r?.id);
    if (id && seenIds.has(id)) return reject("DUPLICATE_REQUEST");
    const cutoff = received.getTime() - windowSeconds * 1000;
    while (acceptedTimes.length && acceptedTimes[0] < cutoff) acceptedTimes.shift();
    if (acceptedTimes.length >= maxPerWindow) return reject("RATE_LIMITED");
    acceptedTimes.push(received.getTime()); if (id) seenIds.add(id);

    const topic = norm(body.topic).replace(/[^a-z0-9 _-]/g, "").slice(0, 40) || "general";
    const { text, count } = redact(body.message);
    redactions += count; accepted++;
    const t = (byTopic[topic] ||= { topic, count: 0, characters: 0, redactions: 0, sentiment: {} });
    t.count++; t.characters += text.length; t.redactions += count;
    const sent = norm(body.sentiment).slice(0, 20);
    if (sent) t.sentiment[sent] = (t.sentiment[sent] || 0) + 1;
  });

  return {
    status: "aggregated", accepted, rejected, aggregate: { byTopic, redactions, totalCharacters: Object.values(byTopic).reduce((n, t) => n + t.characters, 0) },
    warnings: [], containsRawMessages: false,
    note: "Redacted aggregate only — raw submissions and message text are not retained in the output. Unauthenticated, replayed, oversized or unexpected-field requests are rejected.",
  };
}

/* ---------------- R14 Calendar sync ---------------- */

export function calendarPreview(input = {}, { allowDeletes = false } = {}) {
  const remote = arr(input?.remote), desired = arr(input?.desired || input?.events);
  const warnings = [], creates = [], updates = [], unchanged = [], conflicts = [], deletions = [];
  const remoteById = new Map();
  for (const e of remote) { const id = str(e?.eventId); if (id) remoteById.set(id, e); }
  const seenDesired = new Set();
  const fields = (e) => ({ title: str(e?.title), start: str(e?.start), end: str(e?.end) });

  for (const [i, d] of desired.entries()) {
    if (!d) continue;
    const id = str(d.eventId).trim(), rev = Number(d.revision);
    if (!id) {
      if (!str(d.title) || !str(d.start)) { warnings.push(`MALFORMED_EVENT:${i}`); continue; }
      creates.push({ ...fields(d), approval: "create after approval" }); continue;
    }
    if (seenDesired.has(id)) { conflicts.push({ eventId: id, reason: "DUPLICATE_EVENT_ID_IN_REQUEST" }); continue; }
    seenDesired.add(id);
    const r = remoteById.get(id);
    if (!r) { conflicts.push({ eventId: id, reason: "UNKNOWN_EVENT_ID" }); continue; }
    if (!Number.isFinite(rev)) { conflicts.push({ eventId: id, reason: "MISSING_REVISION" }); continue; }
    const rrev = Number(r.revision);
    if (Number.isFinite(rrev) && rev < rrev) { conflicts.push({ eventId: id, reason: "REMOTE_NEWER_REVISION", localRevision: rev, remoteRevision: rrev }); continue; }
    if (canonicalJson(fields(d)) === canonicalJson(fields(r))) { unchanged.push({ eventId: id, revision: rev }); continue; }
    if (Number.isFinite(rrev) && rev === rrev) { conflicts.push({ eventId: id, reason: "SAME_REVISION_DIFFERENT_CONTENT", revision: rev }); continue; }
    updates.push({ eventId: id, from: fields(r), to: fields(d), expectedRemoteRevision: rrev, newRevision: rev });
  }
  for (const del of arr(input?.deletions)) {
    const id = str(del?.eventId); const r = remoteById.get(id);
    if (!id || !r) { warnings.push(`DELETE_TARGET_NOT_FOUND:${id || "?"}`); continue; }
    if (!allowDeletes || del?.confirmDelete !== true) { warnings.push(`DELETION_IGNORED:${id}`); continue; }
    if (Number(del.expectedRevision) !== Number(r.revision)) { conflicts.push({ eventId: id, reason: "DELETE_REVISION_MISMATCH" }); continue; }
    deletions.push({ eventId: id, expectedRemoteRevision: Number(r.revision), approval: "explicit delete approval required" });
  }
  const preview = { creates, updates, conflicts, deletions };
  const requiresApproval = creates.length + updates.length + deletions.length > 0;
  return {
    status: requiresApproval ? "awaiting_approval" : "succeeded", ...preview, unchanged, warnings,
    requiresApproval, deletesAllowed: allowDeletes === true, writesPerformed: 0,
    payloadHash: sha256Hex(canonicalJson(preview)),
    summary: { creates: creates.length, updates: updates.length, unchanged: unchanged.length, conflicts: conflicts.length, deletions: deletions.length },
    note: "Preview only — no calendar write has happened. Writes need approval bound to payloadHash; deletions are off unless explicitly enabled and confirmed.",
  };
}

/* ---------------- R15 Workload reporter ---------------- */

export function workloadReport(input = {}) {
  const warnings = [], weeks = new Map(), byTitle = new Map(), seenIds = new Set();
  let skipped = 0;
  for (const [i, t] of arr(input?.tasks).entries()) {
    const minutes = Number(t?.minutes), week = str(t?.week).slice(0, 10), title = str(t?.title).trim();
    if (!t || !title || !week || !Number.isFinite(minutes) || minutes < 0 || minutes > 10080) { warnings.push(`MALFORMED_TASK:${i}`); skipped++; continue; }
    const id = str(t.task_id); if (id) { if (seenIds.has(id)) { warnings.push(`DUPLICATE_TASK:${id}`); skipped++; continue; } seenIds.add(id); }
    if (!weeks.has(week)) weeks.set(week, { week, totalMinutes: 0, taskCount: 0, byCategory: {} });
    const w = weeks.get(week);
    w.totalMinutes += minutes; w.taskCount++;
    const cat = str(t.category).trim().toLowerCase() || "uncategorised";
    w.byCategory[cat] = (w.byCategory[cat] || 0) + minutes;
    const key = norm(title).replace(/\s+/g, " ");
    if (!byTitle.has(key)) byTitle.set(key, { title, weeks: new Set(), occurrences: 0, totalMinutes: 0, markedRepeatable: false });
    const e = byTitle.get(key);
    e.weeks.add(week); e.occurrences++; e.totalMinutes += minutes; if (t.repeatable === true) e.markedRepeatable = true;
  }
  const weekList = [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week));
  const repeatableItems = [...byTitle.values()]
    .filter((e) => e.markedRepeatable || e.weeks.size >= 2)
    .map((e) => ({ title: e.title, occurrences: e.occurrences, weeks: e.weeks.size, avgMinutes: Math.round(e.totalMinutes / e.occurrences), estimatedRecurringMinutes: e.weeks.size > 1 ? Math.round(e.totalMinutes / e.weeks.size) : Math.round(e.totalMinutes / e.occurrences) }))
    .sort((a, b) => b.estimatedRecurringMinutes - a.estimatedRecurringMinutes);
  if (!weekList.length) warnings.push("NO_TASKS");
  return {
    status: "report", weeks: weekList,
    repeatable: { items: repeatableItems, totalEstimatedRecurringMinutes: repeatableItems.reduce((n, r) => n + r.estimatedRecurringMinutes, 0) },
    warnings, skipped,
    privacy: { individualRanking: false, staffIdentified: false },
    summary: { weeks: weekList.length, tasks: weekList.reduce((n, w) => n + w.taskCount, 0), totalMinutes: weekList.reduce((n, w) => n + w.totalMinutes, 0) },
    note: "Aggregate workload by week and category only. Owner/staff identifiers are ignored; no individual or staff ranking is produced.",
  };
}

/* ---------------- Outbound connector guards (G4: SSRF, secret redaction) ---------------- */

const ipv4 = (h) => {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (!m) return null;
  const o = m.slice(1).map(Number);
  return o.every((n) => n <= 255) ? o : null;
};
// Non-public IPv4: this-network, private, CGNAT, loopback, link-local (cloud metadata),
// IETF protocol, documentation/benchmark ranges, multicast and reserved.
const blocked4 = ([a, b, c]) =>
  a === 0 || a === 10 || a === 127 || a >= 224 ||
  (a === 100 && b >= 64 && b <= 127) ||
  (a === 169 && b === 254) ||
  (a === 172 && b >= 16 && b <= 31) ||
  (a === 192 && b === 168) ||
  (a === 192 && b === 0 && (c === 0 || c === 2)) ||
  (a === 198 && (b === 18 || b === 19)) ||
  (a === 198 && b === 51 && c === 100) ||
  (a === 203 && b === 0 && c === 113);

function ipv6Groups(input) {
  let s = str(input).toLowerCase().replace(/%.*$/, "");
  if (!s.includes(":")) return null;
  const dotted = /(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.exec(s);
  if (dotted) {
    const o = ipv4(dotted[1]);
    if (!o) return null;
    s = s.slice(0, -dotted[1].length) + ((o[0] << 8) | o[1]).toString(16) + ":" + ((o[2] << 8) | o[3]).toString(16);
  }
  const parts = s.split("::");
  if (parts.length > 2) return null;
  const a = parts[0] ? parts[0].split(":") : [], b = parts.length === 2 && parts[1] ? parts[1].split(":") : [];
  const cells = parts.length === 2 ? [...a, ...Array(8 - a.length - b.length).fill("0"), ...b] : a;
  if (cells.length !== 8 || (parts.length === 2 && a.length + b.length > 7)) return null;
  const out = [];
  for (const c of cells) { if (!/^[0-9a-f]{1,4}$/.test(c)) return null; out.push(parseInt(c, 16)); }
  return out;
}
// Non-public IPv6: unspecified, loopback, IPv4-compatible/mapped (classified as IPv4), NAT64,
// 6to4, Teredo, documentation, link-local, site-local, unique-local and multicast.
function blocked6(g) {
  const [g0, g1, g2, g3, g4, g5, g6, g7] = g;
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && (g5 === 0 || g5 === 0xffff)) return blocked4([g6 >> 8, g6 & 255, g7 >> 8, g7 & 255]);
  if (g0 === 0x64 && g1 === 0xff9b) return true;
  if (g0 === 0x2002 || (g0 === 0x2001 && (g1 === 0x0000 || g1 === 0x0db8))) return true;
  if ((g0 & 0xffc0) === 0xfe80 || (g0 & 0xffc0) === 0xfec0) return true;
  if ((g0 & 0xfe00) === 0xfc00) return true;
  return (g0 & 0xff00) === 0xff00;
}

// SSRF guard to call before ANY outbound connector request. Passmark ships no connector; this is
// for the one you attach. It is lexical: https only, no embedded credentials, port + host
// allowlist, and literal/resolved IP range checks. It does not resolve DNS — resolve the host,
// pass resolvedIps, and re-run this for every redirect hop.
export function checkOutboundUrl(raw, { allowedHosts = [], resolvedIps = [], allowedPorts = [443] } = {}) {
  let u;
  try { u = new URL(str(raw)); } catch (e) { return { ok: false, reasons: ["INVALID_URL"], host: "", url: "" }; }
  const reasons = [];
  if (u.protocol !== "https:") reasons.push("SCHEME_NOT_HTTPS");
  if (u.username || u.password) reasons.push("EMBEDDED_CREDENTIALS");
  const host = u.hostname.toLowerCase().replace(/^\[/, "").replace(/\]$/, "").replace(/\.+$/, "");
  const port = u.port ? Number(u.port) : (u.protocol === "https:" ? 443 : 80);
  if (u.protocol === "https:" && !arr(allowedPorts).map(Number).includes(port)) reasons.push("PORT_NOT_ALLOWED");
  const allow = arr(allowedHosts).map(norm).filter(Boolean);
  if (allow.length && !allow.includes(host)) reasons.push("HOST_NOT_ALLOWED");
  const v4 = ipv4(host);
  if (v4) { if (blocked4(v4)) reasons.push("PRIVATE_IP_LITERAL"); }
  else if (host.includes(":")) { const g = ipv6Groups(host); if (!g || blocked6(g)) reasons.push("PRIVATE_IP_LITERAL"); }
  else if (!host.includes(".") || /(^|\.)(localhost|local|internal|lan|home\.arpa)$/.test(host)) reasons.push("PRIVATE_HOST");
  for (const ip of arr(resolvedIps)) {
    const h = str(ip).toLowerCase().replace(/^\[/, "").replace(/\]$/, "").replace(/\.+$/, "").split("%")[0];
    const a4 = ipv4(h);
    if (a4) { if (blocked4(a4)) reasons.push("RESOLVED_TO_PRIVATE_RANGE"); continue; }
    const g = ipv6Groups(h);
    if (g) { if (blocked6(g)) reasons.push("RESOLVED_TO_PRIVATE_RANGE"); continue; }
    reasons.push("INVALID_RESOLVED_IP");
  }
  const uniq = [...new Set(reasons)];
  return { ok: uniq.length === 0, reasons: uniq, host, url: u.href };
}

// Redact credentials before text (log lines, error messages, tickets) leaves your instance.
export function redactSecrets(text) {
  let n = 0; const bump = () => { n++; return "[redacted]"; };
  let s = str(text);
  s = s.replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, bump);
  s = s.replace(/([a-z][a-z0-9+.-]*:\/\/)([^/\s:@]+):([^/\s@]+)@/gi, (m, scheme) => { n++; return scheme + "[redacted]@"; });
  s = s.replace(/\b(authorization\s*[:=]\s*)?(bearer|basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, (m, p, scheme) => { n++; return (p || "") + scheme + " [redacted]"; });
  s = s.replace(/\b((?:api[_-]?key|access[_-]?token|auth[_-]?token|refresh[_-]?token|client[_-]?secret|password|passwd|secret|token)\s*[:=]\s*)["']?([^\s"'&,;]{4,})["']?/gi, (m, key) => { n++; return key + "[redacted]"; });
  s = s.replace(/\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|xox[baprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|npm_[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,})\b/g, bump);
  return { text: s, count: n };
}

/* ---------------- Ambiguous external outcomes (G4: uncertain ≠ succeeded) ---------------- */

// Retry policy for any external effect you attach after an approval: max 3 retries, bounded
// exponential backoff with small jitter, honours Retry-After, never retries a definitive
// 4xx/validation/auth failure, and requires reconciliation before retrying an ambiguous outcome.
export const RETRY_POLICY = { maxRetries: 3, baseDelaySeconds: 2, maxDelaySeconds: 60 };

const DEFINITIVE_4XX = [400, 401, 403, 404, 405, 409, 410, 413, 422];
const NOT_PROCESSED = [408, 425, 429, 503];

// outcome: {receiptId, statusCode, timedOut, networkError, validationFailed, authFailed,
//           reconciled (true = lookup confirmed the effect was NOT applied; false/undefined = unknown),
//           retryAfterSeconds, attempt (1-based)}
// Returns {state: succeeded|failed|uncertain, action: none|retry|reconcile, delaySeconds, reason}.
export function planRetry(outcome = {}, policy = {}) {
  const { maxRetries, baseDelaySeconds, maxDelaySeconds, random } = { ...RETRY_POLICY, ...policy };
  const o = outcome && typeof outcome === "object" ? outcome : {};
  const attempt = Number.isFinite(+o.attempt) && +o.attempt >= 1 ? Math.floor(+o.attempt) : 1;
  const max = Number.isFinite(+maxRetries) ? Math.max(0, Math.floor(+maxRetries)) : RETRY_POLICY.maxRetries;
  const base = Number.isFinite(+baseDelaySeconds) ? Math.max(0, +baseDelaySeconds) : RETRY_POLICY.baseDelaySeconds;
  const cap = Number.isFinite(+maxDelaySeconds) ? Math.max(base, +maxDelaySeconds) : RETRY_POLICY.maxDelaySeconds;
  const rnd = typeof random === "function" ? random : Math.random;
  const backoff = (n) => Math.min(cap, Math.round(base * Math.pow(2, n - 1) + Math.max(0, Math.min(1, +rnd() || 0)) * base));
  if (str(o.receiptId).trim()) return { state: "succeeded", action: "none", delaySeconds: 0, reason: "RECEIPT_PRESENT" };
  const code = Number(o.statusCode) || 0;
  if (o.validationFailed === true || o.authFailed === true || DEFINITIVE_4XX.includes(code)) {
    return { state: "failed", action: "none", delaySeconds: 0, reason: "DEFINITIVE_FAILURE_NO_RETRY" };
  }
  const retryAfter = Number(o.retryAfterSeconds);
  const notProcessed = NOT_PROCESSED.includes(code);
  const ambiguous = !notProcessed && (o.timedOut === true || o.networkError === true || code >= 500 || code === 0);
  if (ambiguous) {
    if (o.reconciled !== true) return { state: "uncertain", action: "reconcile", delaySeconds: 0, reason: "AMBIGUOUS_RECONCILE_BEFORE_RETRY" };
    if (attempt > max) return { state: "uncertain", action: "none", delaySeconds: 0, reason: "RETRIES_EXHAUSTED_RECONCILE_MANUALLY" };
    const wait = Number.isFinite(retryAfter) && retryAfter >= 0 ? Math.min(cap, Math.round(retryAfter)) : backoff(attempt);
    return { state: "uncertain", action: "retry", delaySeconds: wait, reason: "AMBIGUOUS_CONFIRMED_NOT_APPLIED" };
  }
  if (!notProcessed) return { state: "uncertain", action: "reconcile", delaySeconds: 0, reason: "UNCLASSIFIED_OUTCOME_RECONCILE" };
  if (attempt > max) return { state: "failed", action: "none", delaySeconds: 0, reason: "RETRIES_EXHAUSTED_NOT_APPLIED" };
  const wait = code === 429 || code === 503
    ? (Number.isFinite(retryAfter) && retryAfter >= 0 ? Math.min(cap, Math.round(retryAfter)) : backoff(attempt))
    : backoff(attempt);
  return { state: "failed", action: "retry", delaySeconds: wait, reason: "NOT_PROCESSED_RETRY_WITH_BACKOFF" };
}

// Ambiguous outcome (timeout / 5xx / network reset): look the effect up by idempotency key at the
// destination BEFORE deciding. lookup() -> {found: true, receiptId} | {found: false}.
export function reconcileOutcome(outcome = {}, lookup, policy = {}) {
  const first = planRetry(outcome, policy);
  if (first.action !== "reconcile" || typeof lookup !== "function") return first;
  let found;
  try { found = lookup() || {}; } catch (e) { return { state: "uncertain", action: "none", delaySeconds: 0, reason: "RECONCILIATION_FAILED", lookupError: str((e && e.message) || e) }; }
  if (found.found === true && str(found.receiptId).trim()) {
    return { state: "succeeded", action: "none", delaySeconds: 0, reason: "RECONCILED_EFFECT_ALREADY_APPLIED", receiptId: str(found.receiptId) };
  }
  if (found.found === true) return { state: "uncertain", action: "none", delaySeconds: 0, reason: "RECONCILED_WITHOUT_RECEIPT_MANUAL_REVIEW" };
  return planRetry({ ...outcome, reconciled: true }, policy);
}
