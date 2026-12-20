// Passmark workflow logic — R01, R02, R03, R07, R12. Pure, dependency-free, deterministic.
// Used by the browser lab, Node tests/smoke, and (v0.0.5) inlined into n8n Code nodes.
// Every function returns a plain JSON-serialisable object. Nothing here sends, moves or deletes:
// outputs are dry-run plans / drafts for human approval.

const str = (v) => (typeof v === "string" ? v : v == null ? "" : String(v));
const arr = (v) => (Array.isArray(v) ? v : []);
const iso = (d) => (d instanceof Date && !Number.isNaN(d.getTime()) ? d.toISOString() : null);

/* ---------------- Timezone helpers (IANA, DST-aware, no libraries) ---------------- */

export function tzOffsetMinutes(date, timeZone) {
  // "GMT+01:00" / "GMT-04:00" / "GMT" (longOffset is supported in Node 20+ and modern browsers)
  const part = new Intl.DateTimeFormat("en-GB", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(date).find((p) => p.type === "timeZoneName")?.value || "GMT";
  const m = part.match(/GMT([+-])(\d{1,2}):?(\d{2})?/);
  if (!m) return 0;
  return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0));
}

export function tzParts(date, timeZone) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(date).map((x) => [x.type, x.value]));
  return { year: +p.year, month: +p.month, day: +p.day, hour: +p.hour % 24, minute: +p.minute, second: +p.second };
}

export function isValidTimeZone(tz) {
  if (typeof tz !== "string" || !tz) return false;
  try { new Intl.DateTimeFormat("en-GB", { timeZone: tz }); return true; } catch { return false; }
}

// Interpret a local wall-clock string ("2026-03-30T09:00" or with seconds) in an IANA zone → UTC Date.
export function zonedToUtc(local, timeZone) {
  const m = str(local).match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!m) return null;
  const [, y, mo, d, h = "9", mi = "0", s = "0"] = m;
  const guess = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
  const off1 = tzOffsetMinutes(new Date(guess), timeZone);
  const utc = guess - off1 * 60000;
  const off2 = tzOffsetMinutes(new Date(utc), timeZone); // re-check across a DST boundary
  return new Date(guess - off2 * 60000);
}

const HAS_TZ = /(?:Z|[+-]\d{2}:?\d{2})$/i;
export function toUtcDate(value, timeZone) {
  const s = str(value).trim();
  if (!s) return null;
  if (HAS_TZ.test(s)) { const d = new Date(s); return iso(d) ? d : null; }
  return zonedToUtc(s, timeZone);
}

export function formatLocal(date, timeZone) {
  const p = tzParts(date, timeZone);
  const z = (n) => String(n).padStart(2, "0");
  return `${p.year}-${z(p.month)}-${z(p.day)} ${z(p.hour)}:${z(p.minute)}`;
}

export function localDateKey(date, timeZone) {
  const p = tzParts(date, timeZone);
  return Date.UTC(p.year, p.month - 1, p.day);
}

/* ---------------- R01 Resource organiser ---------------- */

// Unicode-safe filename sanitiser: strips traversal/control/Windows-reserved characters.
export function safeName(name) {
  let s = str(name).normalize("NFKC").replace(/[\u0000-\u001f\u007f]/g, "");
  s = s.replace(/[\\/]+/g, "_").replace(/\.{2,}/g, "_").replace(/[<>:"|?*]/g, "_");
  s = s.replace(/\s+/g, " ").trim().replace(/^\.+/, "").replace(/[. ]+$/, "");
  if (!s) s = "unnamed";
  return s.slice(0, 180);
}

const extOf = (name) => { const m = str(name).toLowerCase().match(/\.([a-z0-9]{1,8})$/); return m ? m[1] : ""; };

export function organiseResources(input = {}, { dryRun = true } = {}) {
  const taxonomy = input?.taxonomy || {};
  const categories = taxonomy.categories && typeof taxonomy.categories === "object" ? taxonomy.categories : {};
  const fallback = str(taxonomy.fallback) || "unsorted";
  const root = str(input?.root || "").replace(/[\\/]+$/, "");
  const warnings = [], skipped = [], duplicates = [], moves = [];
  const seenContent = new Map(), seenDest = new Map();
  const items = arr(input?.inventory);
  if (!arr(input?.inventory).length) warnings.push("EMPTY_INVENTORY");
  if (!Object.keys(categories).length) warnings.push("EMPTY_TAXONOMY");

  items.forEach((it, i) => {
    const rawName = str(it?.name || (str(it?.path).split(/[\\/]/).pop()));
    if (!rawName) { skipped.push({ index: i, reason: "NO_NAME" }); return; }
    const rawPath = str(it?.path) || rawName;
    if (rawPath.includes("..")) { skipped.push({ index: i, path: rawPath, reason: "PATH_TRAVERSAL" }); return; }

    const safe = safeName(rawName);
    const ext = extOf(safe);
    const category = Object.keys(categories).find((c) => arr(categories[c]).map((e) => str(e).toLowerCase().replace(/^\./, "")).includes(ext)) || fallback;

    // Duplicate detection: content hash when supplied, otherwise (case-folded name + size).
    const key = it?.sha256 ? `sha:${str(it.sha256).toLowerCase()}`
      : (it?.size != null ? `ns:${safe.toLowerCase()}|${Number(it.size)}` : null);
    if (key && seenContent.has(key)) {
      duplicates.push({ path: rawPath, duplicateOf: seenContent.get(key), reason: it?.sha256 ? "same sha256" : "same name and size" });
      return;
    }
    if (key) seenContent.set(key, rawPath);

    // Destination collision: different files landing on the same sanitised name.
    const baseKey = `${category}/${safe.toLowerCase()}`;
    let destName = safe;
    const n = (seenDest.get(baseKey) || 0) + 1;
    seenDest.set(baseKey, n);
    if (n > 1) {
      const dot = safe.lastIndexOf(".");
      destName = dot > 0 ? `${safe.slice(0, dot)} (${n})${safe.slice(dot)}` : `${safe} (${n})`;
    }
    moves.push({ from: rawPath, to: `${root}/${category}/${destName}`, category, renamed: destName !== rawName });
  });

  const undoManifest = moves.slice().reverse().map((m) => ({ from: m.to, to: m.from }));
  return {
    dryRun: dryRun !== false,
    moves, duplicates, skipped, undoManifest, warnings,
    summary: { input: items.length, toMove: moves.length, renamed: moves.filter((m) => m.renamed).length, duplicates: duplicates.length, skipped: skipped.length },
    note: "Plan only. Moves happen after approval; undoManifest reverses them in reverse order. Duplicates are left in place for review.",
  };
}

/* ---------------- R02 Lesson preparation ---------------- */

const norm = (s) => str(s).trim().toLowerCase();

export function prepareLessons(input = {}) {
  const timetable = arr(input?.timetable), resources = arr(input?.resourceIndex);
  const warnings = [], folders = [], missing = [];
  const byId = new Map(), byTitle = new Map();
  for (const r of resources) {
    if (!r || (!r.id && !r.title)) { warnings.push("RESOURCE_WITHOUT_ID"); continue; }
    if (r.id) byId.set(norm(r.id), r);
    if (r.title) byTitle.set(norm(r.title), r);
  }
  if (!timetable.length) warnings.push("EMPTY_TIMETABLE");

  timetable.forEach((e, i) => {
    const classId = str(e?.class_id) || `class-${i + 1}`;
    const grade = str(e?.grade), unit = str(e?.unit);
    const required = arr(e?.required);
    const items = [];
    const add = (r, ref) => { if (!items.some((x) => x.ref === (r.id || r.title))) items.push({ ref: r.id || r.title, title: str(r.title), path: str(r.path), type: str(r.type) }); };

    if (required.length) {
      for (const want of required) {
        const r = byId.get(norm(want)) || byTitle.get(norm(want));
        if (!r) { missing.push({ class_id: classId, grade, unit, item: str(want), reason: "NOT_IN_INDEX" }); continue; }
        if ((r.grade && norm(r.grade) !== norm(grade)) || (r.unit && norm(r.unit) !== norm(unit))) {
          missing.push({ class_id: classId, grade, unit, item: str(r.title || want), reason: "GRADE_UNIT_MISMATCH", indexedAs: `${str(r.grade)}/${str(r.unit)}` });
          continue;
        }
        add(r, want);
      }
    } else {
      const auto = resources.filter((r) => r && norm(r.grade) === norm(grade) && norm(r.unit) === norm(unit));
      if (!auto.length) { missing.push({ class_id: classId, grade, unit, item: "", reason: "NO_RESOURCES_FOR_UNIT" }); }
      auto.forEach((r) => add(r));
    }
    folders.push({ class_id: classId, grade, unit, items, status: items.length ? "assembled (copy-only)" : "empty — see missing" });
  });

  return {
    folders, missing, warnings,
    copyOnly: true,
    summary: { lessons: timetable.length, files: folders.reduce((n, f) => n + f.items.length, 0), missing: missing.length },
    note: "Copy-only folder plan. Missing resources are listed as-is — Passmark never fabricates a resource.",
  };
}

/* ---------------- R03 Weekly digest ---------------- */

export function weeklyDigest(input = {}, { weekStart } = {}) {
  const warnings = [], logs = [];
  const start = str(input?.weekStart || weekStart);
  let from = null, to = null;
  if (start) {
    const d = new Date(`${start}T00:00:00Z`);
    if (!iso(d)) return { status: "failed", errorCode: "INVALID_WEEK_START", draft: "", warnings: ["INVALID_WEEK_START"] };
    from = d; to = new Date(d.getTime() + 7 * 86400000);
  }
  arr(input?.logs).forEach((l, i) => {
    const d = new Date(str(l?.date));
    if (!l || !str(l?.topic) || Number.isNaN(d.getTime())) { warnings.push(`MALFORMED_LOG_ROW:${i}`); return; }
    if (from && (d < from || d >= to)) return;
    logs.push({ class_id: str(l.class_id) || "unassigned", date: d, dateKey: iso(d).slice(0, 10), topic: str(l.topic), notes: str(l.notes).replace(/\s+/g, " ").trim(), completed: l.completed === true, followUp: str(l.followUp).replace(/\s+/g, " ").trim() });
  });
  logs.sort((a, b) => a.date - b.date || a.class_id.localeCompare(b.class_id));

  const classes = new Map();
  for (const l of logs) { if (!classes.has(l.class_id)) classes.set(l.class_id, []); classes.get(l.class_id).push(l); }
  const followUps = logs.filter((l) => l.followUp).length;
  const lines = ["# Weekly digest — DRAFT for teacher review (not shared)", ""];
  lines.push(from ? `Period: ${iso(from).slice(0, 10)} → ${iso(new Date(to - 86400000)).slice(0, 10)}` : "Period: all logged lessons", "");
  if (!logs.length) lines.push("_No lessons logged in this period._", "");
  for (const [cls, list] of [...classes].sort((a, b) => a[0].localeCompare(b[0]))) {
    lines.push(`## Class ${cls}`, "");
    for (const l of list) lines.push(`- ${l.dateKey} — **${l.topic}**${l.completed ? " (completed)" : " (not marked complete)"}${l.notes ? `: ${l.notes}` : ""}`);
    const fu = list.filter((l) => l.followUp);
    if (fu.length) { lines.push(""); for (const l of fu) lines.push(`- Follow-up (${l.dateKey}): ${l.followUp}`); }
    lines.push("");
  }
  lines.push("## Summary", "", `- Lessons logged: ${logs.length} across ${classes.size} class(es)`, `- Follow-ups: ${followUps}`, "- Generated deterministically from lesson logs; no inference added.");

  return {
    status: "draft",
    draft: lines.join("\n") + "\n",
    warnings,
    summary: { lessons: logs.length, classes: classes.size, followUps, excludedByPeriod: arr(input?.logs).length - logs.length - warnings.length },
    note: "Markdown draft only. A teacher reviews and shares it; nothing is published.",
  };
}

/* ---------------- R07 Substitute pack ---------------- */

export function substitutePack(input = {}, { authoriseSensitive = false } = {}) {
  const plan = input?.plan || input || {};
  const resources = arr(input?.resourceIndex);
  const byId = new Map(resources.filter(Boolean).map((r) => [norm(r.id || r.title), r]));
  const warnings = [], files = [], missing = [], excludedSensitive = [], sensitiveNotes = [];
  const lessons = arr(plan.lessons);
  if (!lessons.length) warnings.push("EMPTY_PLAN");
  if (arr(plan.routines).length === 0) warnings.push("NO_ROUTINES");
  if (arr(plan.checklist).length === 0) warnings.push("NO_CHECKLIST");

  lessons.forEach((l, i) => {
    const period = str(l?.period) || `lesson-${i + 1}`;
    for (const ref of arr(l?.resources)) {
      const r = byId.get(norm(ref));
      if (!r) { missing.push({ period, item: str(ref), reason: "NOT_IN_INDEX" }); continue; }
      if (!files.some((f) => f.ref === (r.id || r.title))) files.push({ ref: r.id || r.title, title: str(r.title), path: str(r.path), type: str(r.type), period });
    }
    const notes = arr(l?.sensitiveNotes).map(str).filter(Boolean);
    if (notes.length) {
      if (authoriseSensitive) notes.forEach((n) => sensitiveNotes.push({ period, note: n }));
      else excludedSensitive.push({ period, count: notes.length });
    }
  });

  return {
    class_id: str(plan.class_id), date: str(plan.date),
    files, missing,
    lessons: lessons.map((l, i) => ({ period: str(l?.period) || `lesson-${i + 1}`, title: str(l?.title), resources: arr(l?.resources).map(str), notes: str(l?.notes) })),
    routines: arr(plan.routines).map(str), checklist: arr(plan.checklist).map(str),
    sensitiveIncluded: authoriseSensitive && sensitiveNotes.length > 0,
    sensitiveNotes: authoriseSensitive ? sensitiveNotes : [],
    excludedSensitive, warnings, copyOnly: true,
    summary: { files: files.length, missing: missing.length, excludedSensitiveNotes: excludedSensitive.reduce((n, x) => n + x.count, 0) },
    note: authoriseSensitive ? "Sensitive notes INCLUDED because authoriseSensitive was explicitly set." : "Sensitive notes excluded (contents not reproduced). Copy-only pack; no source files are moved.",
  };
}

/* ---------------- R12 Weekly preparation ---------------- */

const DATETIME_LOCAL = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?)?(?:\.[\d]+)?(?:Z|[+-]\d{2}:?\d{2})?$/;

export function weeklyChecklist(input = {}, { timeZone, now = new Date(), windowDays = 7 } = {}) {
  const tz = str(timeZone || input?.timeZone || "Europe/London");
  if (!isValidTimeZone(tz)) return { status: "failed", errorCode: "INVALID_TIMEZONE", items: [], warnings: ["INVALID_TIMEZONE"] };
  const nowDate = now instanceof Date ? now : new Date(now);
  if (!iso(nowDate)) return { status: "failed", errorCode: "INVALID_NOW", items: [], warnings: ["INVALID_NOW"] };
  const warnings = [], duplicates = [], seen = new Map(), items = [], window = Number.isFinite(+windowDays) && +windowDays > 0 ? +windowDays : 7;

  const addItem = (id, title, dueRaw, extra) => {
    if (!DATETIME_LOCAL.test(str(dueRaw).trim()) || !toUtcDate(dueRaw, tz)) { warnings.push(`INVALID_DUE:${id}`); return; }
    const key = norm(id) || `title:${norm(title)}|${str(dueRaw)}`;
    if (seen.has(key)) { duplicates.push({ id, title, duplicateOf: seen.get(key) }); return; }
    seen.set(key, id || title);
    items.push({ id: str(id) || key, title: str(title), dueUtc: toUtcDate(dueRaw, tz), ...extra });
  };

  for (const t of arr(input?.tasks)) {
    if (!t || !str(t?.title)) { warnings.push("TASK_WITHOUT_TITLE"); continue; }
    addItem(t.id, t.title, t.due, { kind: "task", dependsOn: arr(t.dependsOn).map(str) });
  }
  for (const l of arr(input?.timetable)) {
    if (!l) { warnings.push("MALFORMED_TIMETABLE_ROW"); continue; }
    const due = l.startsAt ?? l.start ?? `${str(l.date)}T${str(l.time || l.startTime || "09:00")}`;
    addItem(l.id || `lesson:${str(l.class_id) || "class"}:${str(due)}`, `Prepare: ${str(l.title) || str(l.class_id) || "lesson"}`, due, { kind: "lesson-prep", dependsOn: arr(l.dependsOn).map(str) });
  }

  // Dependencies: topological order; unknown deps and cycles are reported, never hidden.
  const ids = new Set(items.map((x) => x.id));
  const byId = new Map(items.map((x) => [x.id, x]));
  for (const it of items) for (const d of it.dependsOn) if (!byId.has(d)) warnings.push(`UNKNOWN_DEPENDENCY:${it.id}->${d}`);
  const ordered = [], state = new Map();
  const visit = (it) => {
    const s = state.get(it.id);
    if (s === 2) return true;
    if (s === 1) { warnings.push(`DEPENDENCY_CYCLE:${it.id}`); return false; }
    state.set(it.id, 1);
    for (const d of it.dependsOn) { const dep = byId.get(d); if (dep && !visit(dep)) { state.set(it.id, 2); return false; } }
    state.set(it.id, 2); ordered.push(it); return true;
  };
  for (const it of items.slice().sort((a, b) => a.dueUtc - b.dueUtc)) if (!state.get(it.id)) visit(it);
  for (const it of items) if (!ordered.includes(it)) ordered.push(it);

  const todayKey = localDateKey(nowDate, tz);
  const out = ordered.map((it) => {
    const daysUntil = Math.round((localDateKey(it.dueUtc, tz) - todayKey) / 86400000);
    return {
      id: it.id, title: it.title, kind: it.kind, dependsOn: it.dependsOn,
      dueUtc: iso(it.dueUtc), dueLocal: formatLocal(it.dueUtc, tz),
      daysUntil, overdue: it.dueUtc < nowDate, withinWindow: daysUntil >= 0 && daysUntil < window,
    };
  });

  return {
    status: "draft", timeZone: tz, generatedAt: iso(nowDate), windowDays: window,
    items: out, duplicates, warnings,
    summary: { items: out.length, overdue: out.filter((x) => x.overdue).length, withinWindow: out.filter((x) => x.withinWindow).length, duplicates: duplicates.length },
    note: "Checklist draft in the configured IANA timezone (DST-aware). Duplicate tasks are ignored and reported. No reminders are sent.",
  };
}
