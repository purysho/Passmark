// Gate G2 (fixture level): run every implemented workflow on its synthetic fixture and
// assert the semantic expectations in fixtures/expected/<id>.json. Exit 1 on any mismatch.
import {readFileSync} from "node:fs";
import {validateAssessments,progressReport,parentDrafts} from "../shared/code/core.mjs";
import {organiseResources,prepareLessons,weeklyDigest,substitutePack,weeklyChecklist} from "../shared/code/workflows.mjs";
const fx=id=>JSON.parse(readFileSync(`fixtures/synthetic/${id}.json`,"utf8"));
const ex=id=>JSON.parse(readFileSync(`fixtures/expected/${id}.json`,"utf8"));
const eq=(a,b,msg)=>{ if(JSON.stringify(a)!==JSON.stringify(b)) throw new Error(`${msg}: got ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`); };
const ok=(cond,msg)=>{ if(!cond) throw new Error(msg); };
const done=[];

// --- vertical slice R05 → R06 → R04 ---
{const r=validateAssessments(fx("R05").rows),w=ex("R05");eq(r.valid.length,w.valid,"R05 valid");eq(r.issues.map(i=>i.code),w.invalid.map(i=>i.code),"R05 issue codes");done.push("R05");}
{const r=progressReport(validateAssessments(fx("R06").rows).valid),w=ex("R06");eq(r.deltas[0].deltaPercentagePoints,w.deltas[0].deltaPercentagePoints,"R06 delta pp");eq(r.deltas[0].n,w.deltas[0].n,"R06 n");done.push("R06");}
{const r=parentDrafts(fx("R04").observations,fx("R04").locale),w=ex("R04");eq(r.drafts.length,w.drafts,"R04 drafts");eq(r.excluded.length,w.excludedUnapproved,"R04 excluded");ok(r.drafts[0].status.includes("NOT SENT"),"R04 must be draft-only");done.push("R04");}

// --- R01 Resource organiser ---
{const r=organiseResources(fx("R01")),w=ex("R01");eq(r.dryRun,w.dryRun,"R01 dryRun");eq(r.moves.length,w.moves,"R01 moves");eq(r.moves.map(m=>m.to),w.to,"R01 destinations");eq(r.duplicates.length,w.duplicates,"R01 duplicates");eq(r.skipped.length,w.skipped,"R01 skipped");eq(r.undoManifest.length,w.undoMoves,"R01 undo");done.push("R01");}

// --- R02 Lesson preparation ---
{const r=prepareLessons(fx("R02")),w=ex("R02");eq(r.folders.length,w.folders,"R02 folders");eq(r.summary.files,w.files,"R02 files");eq(r.missing.length,w.missing,"R02 missing");eq(r.missing[0].reason,w.missingReason,"R02 missing reason");eq(r.copyOnly,w.copyOnly,"R02 copyOnly");done.push("R02");}

// --- R03 Weekly digest ---
{const r=weeklyDigest(fx("R03")),w=ex("R03");eq(r.status,w.status,"R03 status");eq(r.summary.lessons,w.lessons,"R03 lessons");eq(r.summary.classes,w.classes,"R03 classes");eq(r.summary.followUps,w.followUps,"R03 followUps");ok(r.draft.startsWith(w.draftStartsWith),"R03 draft heading");ok(r.draft.includes("DRAFT"),"R03 draft must be marked DRAFT");done.push("R03");}

// --- R07 Substitute pack ---
{const r=substitutePack(fx("R07")),w=ex("R07");eq(r.summary.files,w.files,"R07 files");eq(r.missing.length,w.missing,"R07 missing");eq(r.summary.excludedSensitiveNotes,w.excludedSensitiveNotes,"R07 excluded sensitive");eq(r.sensitiveIncluded,w.sensitiveIncluded,"R07 sensitiveIncluded");ok(!JSON.stringify(r).includes(w.mustNotContain),"R07 leaked sensitive text");eq(r.copyOnly,w.copyOnly,"R07 copyOnly");done.push("R07");}

// --- R12 Weekly preparation ---
{const w=ex("R12");const r=weeklyChecklist(fx("R12"),{now:new Date(w.asOf)});eq(r.items.length,w.items,"R12 items");eq(r.duplicates.length,w.duplicates,"R12 duplicates");eq(r.summary.withinWindow,w.withinWindow,"R12 withinWindow");eq(r.summary.overdue,w.overdue,"R12 overdue");eq(r.items.map(i=>i.id),w.order,"R12 dependency order");const l=r.items.find(i=>i.id==="lesson:7A:2026-03-30T09:00");eq(l.dueUtc,w.lessonDueUtc,"R12 DST dueUtc");eq(l.dueLocal,w.lessonDueLocal,"R12 dueLocal");done.push("R12");}

console.log(`✓ smoke: ${done.length} workflows match expected semantically — ${done.join(" ")}`);
