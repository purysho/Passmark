// Gate G2 (fixture level): run every implemented workflow on its synthetic fixture and
// assert the semantic expectations in fixtures/expected/<id>.json. Exit 1 on any mismatch.
import {readFileSync} from "node:fs";
import {validateAssessments,progressReport,parentDrafts} from "../shared/code/core.mjs";
import {organiseResources,prepareLessons,weeklyDigest,substitutePack,weeklyChecklist} from "../shared/code/workflows.mjs";
import {assignmentTracker,planBackup,curriculumTracker,stageDistribution,collectFeedback,calendarPreview,workloadReport} from "../shared/code/ops.mjs";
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

// --- R08 Assignment tracker ---
{const r=assignmentTracker(fx("R08")),w=ex("R08");eq(r.summary.submitted,w.submitted,"R08 submitted");eq(r.summary.outstanding,w.outstanding,"R08 outstanding");eq(r.outstanding.map(o=>o.student_id),w.outstandingIds,"R08 outstanding ids");eq(r.unmatchedSubmissions.length,w.unmatched,"R08 unmatched");done.push("R08");}

// --- R09 Resource backup ---
{const r=planBackup(fx("R09")),w=ex("R09");eq(r.copies.length,w.copies,"R09 copies");eq(r.restoreSample.length,w.restoreSample,"R09 restore sample");eq(r.skipped.length,w.skipped,"R09 skipped");eq(r.sourceDeleted,w.sourceDeleted,"R09 source deleted");eq(r.copies[0].to,w.firstTo,"R09 first destination");eq(r.destinationRoot,w.destination,"R09 versioned destination");ok(r.noSourceDeletion===true,"R09 must never delete source");done.push("R09");}

// --- R10 Curriculum tracker ---
{const r=curriculumTracker(fx("R10")),w=ex("R10");eq(r.summary.covered,w.covered,"R10 covered");eq(r.uncovered,w.uncovered,"R10 uncovered");eq(r.summary.percentCovered,w.percentCovered,"R10 percent");eq(r.reviewQueue.length,w.reviewItems,"R10 review items");done.push("R10");}

// --- R11 Resource distributor ---
{const r=stageDistribution(fx("R11")),w=ex("R11");eq(r.summary.staged,w.staged,"R11 staged");eq(r.summary.blocked,w.blocked,"R11 blocked");eq(r.blocked[0].reasons[0],w.blockReason,"R11 block reason");eq(r.packages[0].files.length,w.files,"R11 files");eq(r.packages[0].delivered,w.delivered,"R11 delivered");eq(r.packages[0].requiresApproval,w.requiresApproval,"R11 requiresApproval");ok(/^[0-9a-f]{64}$/.test(r.packages[0].payloadHash),"R11 payloadHash must be sha256 hex");done.push("R11");}

// --- R13 Feedback collector ---
{const w=ex("R13");const f=fx("R13");const r=collectFeedback(f,{now:new Date(w.asOf)});eq(r.accepted,w.accepted,"R13 accepted");eq(r.rejected.map(x=>x.code),w.rejectedCodes,"R13 rejected codes");eq(r.aggregate.redactions,w.redactions,"R13 redactions");eq(r.aggregate.byTopic[w.byTopic]?.count,w.accepted,"R13 topic aggregate");eq(r.containsRawMessages,w.containsRawMessages,"R13 raw messages flag");for(const s of w.mustNotContain)ok(!JSON.stringify(r).includes(s),`R13 leaked ${s}`);done.push("R13");}

// --- R14 Calendar sync ---
{const r=calendarPreview(fx("R14")),w=ex("R14");eq(r.status,w.status,"R14 status");eq(r.creates.length,w.creates,"R14 creates");eq(r.updates.length,w.updates,"R14 updates");eq(r.unchanged.length,w.unchanged,"R14 unchanged");eq(r.conflicts.length,w.conflicts,"R14 conflicts");eq(r.conflicts.map(c=>c.reason),w.conflictReasons,"R14 conflict reasons");eq(r.deletions.length,w.deletions,"R14 deletions");eq(r.writesPerformed,w.writes,"R14 writes");eq(r.warnings.filter(x=>x.startsWith("DELETION_IGNORED")).length,w.ignoredDeletions,"R14 ignored deletions");ok(/^[0-9a-f]{64}$/.test(r.payloadHash),"R14 payloadHash must be sha256 hex");done.push("R14");}

// --- R15 Workload reporter ---
{const r=workloadReport(fx("R15")),w=ex("R15");eq(r.weeks.length,w.weeks,"R15 weeks");eq(r.summary.totalMinutes,w.totalMinutes,"R15 minutes");eq(r.summary.tasks,w.tasks,"R15 tasks");eq(r.repeatable.totalEstimatedRecurringMinutes,w.recurring,"R15 recurring estimate");eq(r.privacy.individualRanking,w.individualRanking,"R15 ranking flag");for(const s of w.mustNotContain)ok(!JSON.stringify(r).includes(s),`R15 leaked individual identity ${s}`);done.push("R15");}

console.log(`✓ smoke: ${done.length} workflows match expected semantically — ${done.join(" ")}`);
