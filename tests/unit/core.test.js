import {test} from "node:test"; import assert from "node:assert/strict";
import {validateAssessments,progressReport,parentDrafts,validateRun,parseCsv,csvSafe,sanitizeFilename,isPathInside} from "../../shared/code/core.mjs";
const row=(o={})=>({student_id:"SYN-001",assessment_id:"QUIZ-1",score:8,max_score:10,assessed_at:"2026-10-05T09:00:00Z",...o});
test("R05 happy path",()=>{const r=validateAssessments([row()]);assert.equal(r.valid.length,1);assert.equal(r.valid[0].pct,80)});
test("R05 rejects out-of-range, blank, nonpositive, duplicate, nonfinite",()=>{
  const r=validateAssessments([row({score:12}),row({student_id:""}),row({max_score:0}),row(),row(),row({score:"NaN"})]);
  const codes=r.issues.map(i=>i.code); assert.ok(codes.includes("SCORE_OUT_OF_RANGE"));assert.ok(codes.includes("BLANK_ID"));assert.ok(codes.includes("NONPOSITIVE_MAX"));assert.ok(codes.includes("DUPLICATE_KEY"));assert.ok(codes.includes("NONFINITE_SCORE"));});
test("R06: 8/10 -> 9/10 is +10 percentage points, not relative",()=>{
  const v=validateAssessments([row(),row({score:9,assessed_at:"2026-11-02T09:00:00Z"})]).valid;
  const d=progressReport(v).deltas[0];assert.equal(d.deltaPercentagePoints,10);assert.equal(d.n,2);});
test("R06 does not compare unrelated assessments / single obs",()=>{
  const v=validateAssessments([row(),row({assessment_id:"QUIZ-2",max_score:20,score:18})]).valid;
  const r=progressReport(v);assert.equal(r.deltas.length,0);assert.equal(r.skipped.length,2);});
test("R06 mixed max same assessment compares by pct",()=>{
  const v=validateAssessments([row(),row({score:18,max_score:20,assessed_at:"2026-11-02T09:00:00Z"})]).valid;
  assert.equal(progressReport(v).deltas[0].deltaPercentagePoints,10);});
test("R04 drafts approved only, zh-CN, never sends",()=>{
  const r=parentDrafts([{student_alias:"SYN-001",observation:"Good work.",approved:true},{student_alias:"X",observation:"guess",approved:false}],"zh-CN");
  assert.equal(r.drafts.length,1);assert.match(r.drafts[0].text,/家长/);assert.equal(r.excluded.length,1);assert.equal(r.drafts[0].status,"draft — NOT SENT");});
test("envelope validation",()=>{assert.equal(validateRun({schemaVersion:1,runId:"u",workflowId:"R05",idempotencyKey:"a:b",locale:"en-GB"}).ok,true);
 assert.equal(validateRun({schemaVersion:2}).ok,false);});
test("csv: parse + formula-injection guard + filename + path traversal",()=>{
  assert.equal(parseCsv("a,b\n1,2").rows[0].b,"2");assert.equal(csvSafe("=2+2"),"'=2+2");
  assert.equal(sanitizeFilename("../../etc/passwd").includes(".."),false);
  assert.equal(isPathInside("/data/allowed","/data/allowed/x.txt"),true);
  assert.equal(isPathInside("/data/allowed","/data/allowed-evil/x"),false);});
test("empty/malformed inputs do not throw",()=>{assert.deepEqual(validateAssessments([]).valid,[]);assert.deepEqual(progressReport([]).deltas,[]);assert.doesNotThrow(()=>parseCsv(""));});
