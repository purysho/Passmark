import {test} from "node:test"; import assert from "node:assert/strict";
import {sha256Hex,hmacSha256Hex,canonicalJson,assignmentTracker,planBackup,curriculumTracker,stageDistribution,signFeedback,collectFeedback,calendarPreview,workloadReport} from "../../shared/code/ops.mjs";

/* ---------- primitives ---------- */
test("SHA-256 and HMAC-SHA256 match published vectors (UTF-8)",()=>{
  assert.equal(sha256Hex("abc"),"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(sha256Hex(""),"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  assert.match(sha256Hex("三年级 分数"),/^[0-9a-f]{64}$/);
  assert.equal(hmacSha256Hex("Jefe","what do ya want for nothing?"),"5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
  assert.equal(canonicalJson({b:1,a:{d:[2,{z:1,y:2}],c:3}}),'{"a":{"c":3,"d":[2,{"y":2,"z":1}]},"b":1}');
});

/* ---------- R08 ---------- */
const roster=[{student_id:"SYN-001",alias:"Pupil A"},{student_id:"SYN-002",alias:"Pupil B"}];
const assignments=[{id:"HW1",title:"Fractions homework",due:"2026-10-12"}];
test("R08 normal: joins by stable ID, flags outstanding, never by alias",()=>{
  const r=assignmentTracker({roster,assignments,submissions:[{student_id:"SYN-001",assignment_id:"HW1",submitted_at:"2026-10-10T08:00:00Z"},{student_id:"Pupil B",assignment_id:"HW1"}]});
  assert.equal(r.summary.submitted,1);assert.deepEqual(r.outstanding.map(o=>o.student_id),["SYN-002"]);
  assert.equal(r.unmatchedSubmissions.length,1);assert.equal(r.unmatchedSubmissions[0].student_id,"Pupil B");assert.match(r.note,/No automatic penalties/);
});
test("R08 duplicates + malformed + empty",()=>{
  const r=assignmentTracker({roster:[...roster,{student_id:"SYN-001",alias:"dup"},{alias:"no id"}],assignments,submissions:[{student_id:"SYN-001",assignment_id:"HW1",submission_id:"S1"},{student_id:"SYN-001",assignment_id:"HW1",submission_id:"S1"},{student_id:"SYN-001"}]});
  assert.equal(r.summary.roster,2);assert.equal(r.duplicates.length,2);assert.ok(r.warnings.some(w=>w.startsWith("ROSTER_ROW_WITHOUT_STABLE_ID")));
  const e=assignmentTracker({});assert.ok(e.warnings.includes("EMPTY_ROSTER")&&e.warnings.includes("EMPTY_ASSIGNMENTS"));assert.equal(e.outstanding.length,0);
});

/* ---------- R09 ---------- */
const sha=(c)=>String(c).repeat(64);
test("R09 normal: versioned copies, checksums, even restore sample, no source deletion",()=>{
  const files=[1,2,3,4,5].map(i=>({path:`/src/maths/f${i}.pdf`,size:i*10,sha256:sha(i)}));
  const r=planBackup({sourceRoot:"/src",destinationRoot:"/backup",version:"2026-10-12",folders:["/src/maths"],files},{restoreSampleSize:2});
  assert.equal(r.copies.length,5);assert.equal(r.copies[0].to,"/backup/2026-10-12/maths/f1.pdf");
  assert.deepEqual(r.restoreSample.map(s=>s.path),["/backup/2026-10-12/maths/f1.pdf","/backup/2026-10-12/maths/f3.pdf"]);
  assert.equal(r.noSourceDeletion,true);assert.equal(r.sourceDeleted,0);assert.equal(r.summary.bytes,150);
});
test("R09 failure cases: traversal, bad checksum, destination conflict; empty tolerated",()=>{
  const r=planBackup({sourceRoot:"/src",destinationRoot:"/b",version:"v1",folders:["/src"],files:[{path:"/src/../etc/passwd",sha256:sha("a")},{path:"/src/ok.pdf",sha256:"nothex"},{path:"/src/a:b.pdf",sha256:sha("b")},{path:"/src/a?b.pdf",sha256:sha("c")}]});
  assert.deepEqual(r.skipped.map(s=>s.reason).sort(),["MISSING_OR_INVALID_SHA256","PATH_TRAVERSAL"]);assert.equal(r.conflicts[0].reason,"SAME_DESTINATION_DIFFERENT_CHECKSUM");
  const e=planBackup({});assert.ok(e.warnings.includes("NO_VERSION")&&e.warnings.includes("EMPTY_FILE_LIST"));assert.equal(e.restoreSample.length,0);
});

/* ---------- R10 ---------- */
test("R10 normal: explicit objective mapping and coverage percentage",()=>{
  const r=curriculumTracker({objectives:[{id:"OBJ-1",title:"Fractions"},{id:"OBJ-2",title:"Decimals"}],lessons:[{id:"L1",title:"Adding fractions",objectiveIds:["obj-1"]},{id:"L2",title:"Adding fractions 2",objectiveIds:["OBJ-1"]}]});
  assert.equal(r.summary.covered,1);assert.equal(r.summary.percentCovered,50);assert.deepEqual(r.uncovered,["OBJ-2"]);assert.equal(r.coverage[0].lessonCount,2);
});
test("R10 unmatched items go to review; duplicates and empty handled",()=>{
  const r=curriculumTracker({objectives:[{id:"OBJ-1",title:"A"},{id:"OBJ-1",title:"dup"},{title:"no id"}],lessons:[{id:"L1",title:"x",objectiveIds:["OBJ-9"]},{id:"L2",title:"y"},{id:"L2",title:"dup"}]});
  assert.deepEqual(r.reviewQueue.map(x=>x.issue).sort(),["NO_OBJECTIVE_MAPPED","UNKNOWN_OBJECTIVE"]);assert.ok(r.warnings.some(w=>w.startsWith("DUPLICATE_OBJECTIVE"))&&r.warnings.some(w=>w.startsWith("DUPLICATE_LESSON")));
  const e=curriculumTracker({});assert.ok(e.warnings.includes("NO_OBJECTIVES"));assert.equal(e.summary.percentCovered,0);
});

/* ---------- R11 ---------- */
const distFiles=[{id:"f1",title:"Reading",path:"r/f1.pdf"},{id:"f2",title:"Quiz",path:"r/f2.pdf"}];
test("R11 stages packages with payload hash; nothing delivered; hash binds audience+files",()=>{
  const a=stageDistribution({groups:[{group_id:"G1",audience:["alias-2","alias-1"],resources:["f1","f2"]},{group_id:"G2",audience:["alias-3"],resources:["f1"]}],files:distFiles});
  assert.equal(a.packages.length,2);assert.equal(a.packages[0].delivered,false);assert.equal(a.packages[0].requiresApproval,true);assert.match(a.packages[0].payloadHash,/^[0-9a-f]{64}$/);
  const b=stageDistribution({groups:[{group_id:"G1",audience:["alias-1","alias-2"],resources:["f2","f1"]}],files:distFiles});
  assert.equal(a.packages[0].payloadHash,b.packages[0].payloadHash,"order of audience/files must not change the hash");
  const c=stageDistribution({groups:[{group_id:"G1",audience:["alias-1","alias-3"],resources:["f1","f2"]}],files:distFiles});
  assert.notEqual(a.packages[0].payloadHash,c.packages[0].payloadHash);
});
test("R11 blocks empty audience and missing resources; empty input rejected",()=>{
  const r=stageDistribution({groups:[{group_id:"G1",audience:[],resources:["f1"]},{group_id:"G2",audience:["a"],resources:["nope"]}],files:distFiles});
  assert.equal(r.status,"rejected");assert.equal(r.packages.length,0);assert.deepEqual(r.blocked.map(b=>b.reasons),[["EMPTY_AUDIENCE"],["MISSING_RESOURCES"]]);
  assert.equal(stageDistribution({}).status,"rejected");
});

/* ---------- R13 ---------- */
const SECRET="synthetic-webhook-secret";
const NOW=new Date("2026-10-12T10:00:00Z");
const req=(id,body,{at="2026-10-12T09:59:30Z",secret=SECRET,signature,amend}={})=>({id,receivedAt:at,body,signature:signature??signFeedback(secret,amend||body)});
test("R13 accepted requests are redacted and aggregated only — no raw message text in output",()=>{
  const msg="Contact me at parent@example.org or 07700 900123 about homework";
  const r=collectFeedback({secret:SECRET,requests:[req("q1",{topic:"Homework",message:msg}),req("q2",{topic:"homework",message:"too much writing",sentiment:"negative"})]},{now:NOW});
  assert.equal(r.accepted,2);assert.equal(r.rejected.length,0);assert.equal(r.aggregate.byTopic.homework.count,2);
  assert.equal(r.aggregate.byTopic.homework.redactions,2);assert.equal(JSON.stringify(r).includes("parent@example.org"),false);assert.equal(JSON.stringify(r).includes("900123"),false);
  assert.equal(r.containsRawMessages,false);
});
test("R13 rejects tampered body, wrong secret, missing signature and unexpected fields",()=>{
  const body={topic:"Homework",message:"hello"};
  const r=collectFeedback({secret:SECRET,requests:[req("a",body,{amend:{topic:"Homework",message:"hello!"}}),req("b",body,{secret:"wrong"}),{id:"c",receivedAt:"2026-10-12T09:59:30Z",body},{id:"d",receivedAt:"2026-10-12T09:59:30Z",body:{...body,student_name:"Pupil A"},signature:signFeedback(SECRET,{...body,student_name:"Pupil A"})}]},{now:NOW});
  assert.deepEqual(r.rejected.map(x=>x.code),["UNAUTHENTICATED","UNAUTHENTICATED","UNAUTHENTICATED","UNEXPECTED_DATA"]);assert.equal(r.accepted,0);
});
test("R13 replay window, duplicate request, rate limit, oversized payload, malformed body",()=>{
  const body={topic:"x",message:"short"};
  const r=collectFeedback({secret:SECRET,requests:[req("old",body,{at:"2026-10-12T09:00:00Z"}),req("d1",body),req("d1",body,{at:"2026-10-12T09:59:31Z"}),req("big",{topic:"x",message:"x".repeat(3000)}),{id:"bad",receivedAt:"2026-10-12T09:59:30Z",body:"a string",signature:"x"},req("ok1",body,{at:"2026-10-12T09:59:32Z"})],limits:{maxPerWindow:1,windowSeconds:60}},{now:NOW});
  assert.deepEqual(r.rejected.map(x=>x.code),["REPLAY_OUTSIDE_WINDOW","DUPLICATE_REQUEST","PAYLOAD_TOO_LARGE","UNEXPECTED_DATA","RATE_LIMITED"]);assert.equal(r.accepted,1);
  assert.equal(collectFeedback({requests:[]}).errorCode,"NO_SIGNING_SECRET");
  assert.equal(collectFeedback({secret:SECRET,requests:[]},{now:"nope"}).errorCode,"INVALID_NOW");
});

/* ---------- R14 ---------- */
const remote=[{eventId:"ev1",title:"Fractions quiz",start:"2026-10-14T09:00",end:"2026-10-14T10:00",revision:3},{eventId:"ev2",title:"Staff meeting",start:"2026-10-15T15:30",end:"2026-10-15T16:30",revision:1}];
test("R14 preview: creates, updates, unchanged, conflicts — no writes, deletion needs explicit opt-in",()=>{
  const remote2=[...remote,{eventId:"ev3",title:"Trip",start:"2026-10-20T09:00",end:"2026-10-20T15:00",revision:5},{eventId:"ev5",title:"Assembly",start:"2026-10-21T09:00",end:"2026-10-21T09:30",revision:1}];
  const r=calendarPreview({remote:remote2,desired:[{title:"New club",start:"2026-10-16T12:00",end:"2026-10-16T13:00"},{eventId:"ev1",title:"Fractions quiz (moved)",start:"2026-10-14T11:00",end:"2026-10-14T12:00",revision:4},{eventId:"ev2",title:"Staff meeting",start:"2026-10-15T15:30",end:"2026-10-15T16:30",revision:1},{eventId:"ev3",title:"Trip (stale copy)",start:"x",end:"y",revision:2},{eventId:"ev1",title:"dup",start:"x",end:"y",revision:9},{eventId:"ghost",title:"g",start:"x",end:"y",revision:1},{eventId:"ev5",title:"no rev",start:"x",end:"y"}],deletions:[{eventId:"ev2"}]});
  assert.equal(r.status,"awaiting_approval");assert.equal(r.summary.creates,1);assert.equal(r.summary.updates,1);assert.equal(r.summary.unchanged,1);
  assert.deepEqual(r.conflicts.map(c=>c.reason).sort(),["DUPLICATE_EVENT_ID_IN_REQUEST","MISSING_REVISION","REMOTE_NEWER_REVISION","UNKNOWN_EVENT_ID"]);
  assert.equal(r.deletesAllowed,false);assert.equal(r.deletions.length,0);assert.ok(r.warnings.includes("DELETION_IGNORED:ev2"));assert.equal(r.writesPerformed,0);
  assert.equal(r.updates[0].expectedRemoteRevision,3);
});
test("R14 same revision but different content conflicts; payloadHash changes with payload",()=>{
  const a=calendarPreview({remote,desired:[{eventId:"ev2",title:"Changed title",start:"2026-10-15T15:30",end:"2026-10-15T16:30",revision:1}]});
  assert.equal(a.conflicts[0].reason,"SAME_REVISION_DIFFERENT_CONTENT");
  const b=calendarPreview({remote,desired:[]});const c=calendarPreview({remote,desired:[{title:"Create me",start:"2026-10-20T09:00",end:"2026-10-20T10:00"}]});
  assert.notEqual(b.payloadHash,c.payloadHash);assert.equal(b.status,"succeeded");
});
test("R14 deletion allowed only with opt-in AND confirmation AND matching revision",()=>{
  const r=calendarPreview({remote,deletions:[{eventId:"ev2",confirmDelete:true,expectedRevision:1},{eventId:"ev1",confirmDelete:true,expectedRevision:99}]},{allowDeletes:true});
  assert.equal(r.deletions.length,1);assert.equal(r.deletions[0].eventId,"ev2");assert.equal(r.conflicts[0].reason,"DELETE_REVISION_MISMATCH");
  assert.equal(calendarPreview({remote,deletions:[{eventId:"ev2",expectedRevision:1}]},{allowDeletes:true}).deletions.length,0);
});

/* ---------- R15 ---------- */
test("R15 aggregates by week/category and estimates repeatable work; no individual identity leaks",()=>{
  const r=workloadReport({tasks:[
    {task_id:"1",owner_ref:"staff-123",name:"Ms Example",week:"2026-10-05",title:"Marking",category:"marking",minutes:60,repeatable:true},
    {task_id:"2",owner_ref:"staff-123",week:"2026-10-12",title:"Marking",category:"marking",minutes:90},
    {task_id:"3",owner_ref:"staff-456",week:"2026-10-12",title:"Planning",category:"planning",minutes:30}
  ]});
  assert.equal(r.weeks.length,2);assert.equal(r.weeks[0].totalMinutes,60);assert.equal(r.weeks[1].byCategory.marking,90);
  assert.equal(r.repeatable.items[0].title,"Marking");assert.equal(r.repeatable.items[0].estimatedRecurringMinutes,75);
  assert.equal(r.privacy.individualRanking,false);assert.equal(JSON.stringify(r).includes("staff-123"),false);assert.equal(JSON.stringify(r).includes("Ms Example"),false);
});
test("R15 malformed/negative/duplicate tasks skipped and warned; empty tolerated",()=>{
  const r=workloadReport({tasks:[{task_id:"1",week:"2026-10-05",title:"A",minutes:10},{task_id:"1",week:"2026-10-05",title:"A",minutes:10},{task_id:"2",week:"2026-10-05",title:"B",minutes:-5},{task_id:"3",title:"no week",minutes:5},{task_id:"4",week:"2026-10-05",title:"C",minutes:"abc"}]});
  assert.equal(r.summary.tasks,1);assert.equal(r.skipped,4);assert.ok(r.warnings.includes("DUPLICATE_TASK:1"));
  const e=workloadReport({});assert.ok(e.warnings.includes("NO_TASKS"));assert.equal(e.summary.totalMinutes,0);
});
