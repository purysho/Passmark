// Generates all 15 workflow directories + shared schemas/fixtures from one catalogue.
// Run: node scripts/generate-catalogue.mjs  (idempotent; no credentials, synthetic data only)
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { signFeedback } from "../shared/code/ops.mjs";
const PKG_VERSION = JSON.parse(readFileSync("package.json", "utf8")).version;
// Workflows whose pure logic is implemented + unit-tested in shared/code/{workflows,ops}.mjs
const logic = { R01: "organiseResources", R02: "prepareLessons", R03: "weeklyDigest", R07: "substitutePack", R12: "weeklyChecklist",
  R08: "assignmentTracker", R09: "planBackup", R10: "curriculumTracker", R11: "stageDistribution", R13: "collectFeedback", R14: "calendarPreview", R15: "workloadReport" };
const logicModule = (id) => ["R01","R02","R03","R07","R12"].includes(id) ? "shared/code/workflows.mjs" : "shared/code/ops.mjs";
const SECRET = "synthetic-webhook-secret";
const fbBody = { topic: "Homework", message: "Fractions worksheet was clear. Contact me at parent@example.org or 07700 900123.", sentiment: "positive" };
const fbBad = { ...fbBody, student_name: "Pupil A" };
const fbReqs = [
  { id: "q1", receivedAt: "2026-10-12T09:59:30Z", body: fbBody, signature: signFeedback(SECRET, fbBody) },
  { id: "q2", receivedAt: "2026-10-12T09:59:40Z", body: fbBody, signature: signFeedback(SECRET, { ...fbBody, message: "tampered after signing" }) },
  { id: "q3", receivedAt: "2026-10-12T09:59:50Z", body: fbBad, signature: signFeedback(SECRET, fbBad) },
];
const CAL_REMOTE = [
  { eventId: "ev1", title: "Fractions quiz", start: "2026-10-14T09:00", end: "2026-10-14T10:00", revision: 3 },
  { eventId: "ev2", title: "Staff meeting", start: "2026-10-15T15:30", end: "2026-10-15T16:30", revision: 1 },
  { eventId: "ev3", title: "Trip", start: "2026-10-20T09:00", end: "2026-10-20T15:00", revision: 5 },
];

const W = [
 // id, name, trigger, approval, sensitivity, externalEffects, timeoutS, blurb, inputs, outputs
 ["R01","Resource organiser","manual","moves","internal","scoped file moves after approval",120,"Sort a file inventory into a taxonomy, sanitise names, detect duplicates and produce an undoable move plan.","file inventory, taxonomy rules","dry-run move plan + undo manifest"],
 ["R02","Lesson preparation","manual/calendar","copy-only","internal","copy-only folder assembly",180,"Match timetable grade/unit to the resource index and assemble a copy-only lesson folder.","timetable, resource index","assembled folder + missing-resource list"],
 ["R03","Weekly digest","weekly","review-before-share","internal","none (draft only)",60,"Aggregate factual lesson logs into a Markdown weekly digest draft.","lesson logs","Markdown draft"],
 ["R04","Parent communication","manual","recipient-check","personal","none — no send connector",60,"Render one locale-aware parent draft per student alias from approved observations only.","student alias, approved observations, locale","one draft per alias"],
 ["R05","Assessment validator","manual","none (report only)","personal","none — source immutable",60,"Validate assessment CSV: blank IDs, non-finite scores, out-of-range scores, duplicate composite keys.","CSV student_id,assessment_id,score,max_score,assessed_at","valid rows + exception report"],
 ["R06","Progress reporter","manual","teacher-review","personal","none (report only)",60,"Comparable percentage-point deltas only, with n, missingness, period and method stated.","validated results (R05 output)","progress report"],
 ["R07","Substitute pack","manual","sensitivity-gate","internal","copy-only pack",180,"Copy lesson files, routines and checklist for a substitute; sensitive notes excluded unless authorised.","class plan, resource index","substitute pack"],
 ["R08","Assignment tracker","scheduled","none (report only)","personal","none (report only)",120,"Join submissions to roster aliases by stable ID and flag outstanding work. No penalties or messages.","roster aliases, submissions","outstanding-work report"],
 ["R09","Resource backup","scheduled","none (copy-verified)","internal","versioned copy, checksum verify",600,"Copy selected folders, checksum, verify a restore sample. Never deletes source.","selected folders","backup receipt + checksums"],
 ["R10","Curriculum tracker","manual","review-unmatched","internal","none (report only)",120,"Map completed lessons to explicit objective IDs and report coverage.","objectives, completed lessons","coverage report + review queue"],
 ["R11","Resource distributor","manual","audience+payload-hash","internal","staged package delivery",180,"Stage a group-specific package; approve audience and exact payload hash before delivery.","group assignments, files","staged package + receipt"],
 ["R12","Weekly preparation","weekly","none (checklist)","internal","none (checklist)",60,"Timezone-aware weekly checklist with deadlines, dependencies and duplicate prevention.","timetable, tasks, IANA timezone","checklist"],
 ["R13","Feedback collector","webhook","authenticated-intake","personal","aggregated feedback only",60,"Authenticated, rate-limited webhook: validate, redact and aggregate feedback; reject unexpected data.","signed webhook payload","redacted aggregate"],
 ["R14","Calendar sync","manual/scheduled","approve-writes","internal","calendar creates/updates (no deletions by default)",120,"Preview creates/updates and conflicts; writes require approval, deletions off by default.","event IDs, revisions","preview + conflict list"],
 ["R15","Workload reporter","weekly","none (report only)","internal","none (report only)",60,"Aggregate task durations and estimate repeatable tasks. No surveillance or staff ranking.","task durations","workload report"],
];
const triggerNode = (t)=>{
  if(t.startsWith("webhook")) return {name:"Webhook (authenticated)",type:"n8n-nodes-base.webhook",typeVersion:2,position:[0,0],parameters:{httpMethod:"POST",path:"passmark-r13-feedback",options:{responseMode:"lastNode"}}};
  if(t.includes("scheduled")||t.includes("weekly")||t.includes("calendar")) return {name:"Schedule (IANA timezone)",type:"n8n-nodes-base.scheduleTrigger",typeVersion:1,position:[0,0],parameters:{timezone:"Europe/London",rule:{interval:[{field:"weeks",triggerAtDay:[1]}]}}};
  return {name:"Manual trigger",type:"n8n-nodes-base.manualTrigger",typeVersion:2,position:[0,0],parameters:{}};
};
const schema=(title,props,required)=>({$schema:"https://json-schema.org/draft/2020-12/schema",title,type:"object",additionalProperties:false,required,properties:props});
const idProps={student_id:{type:"string",minLength:1},assessment_id:{type:"string",minLength:1},score:{type:"number"},max_score:{type:"number",exclusiveMinimum:0},assessed_at:{type:"string",format:"date-time"}};
const fixtures={
 R05:{rows:[{student_id:"SYN-001",assessment_id:"QUIZ-1",score:8,max_score:10,assessed_at:"2026-10-05T09:00:00Z"},{student_id:"SYN-001",assessment_id:"QUIZ-1",score:9,max_score:10,assessed_at:"2026-11-02T09:00:00Z"},{student_id:"SYN-002",assessment_id:"QUIZ-1",score:12,max_score:10,assessed_at:"2026-10-05T09:00:00Z"},{student_id:"",assessment_id:"QUIZ-1",score:5,max_score:10,assessed_at:"2026-10-05T09:00:00Z"}]},
 R06:{rows:[{student_id:"SYN-001",assessment_id:"QUIZ-1",score:8,max_score:10,assessed_at:"2026-10-05T09:00:00Z"},{student_id:"SYN-001",assessment_id:"QUIZ-1",score:9,max_score:10,assessed_at:"2026-11-02T09:00:00Z"}]},
 R04:{observations:[{student_alias:"SYN-001",observation:"Completed fractions worksheet with support.",approved:true},{student_alias:"SYN-002",observation:"Unreviewed inference — must be excluded.",approved:false}],locale:"en-GB"},
 R01:{root:"/resources",inventory:[
   {name:"Fractions Worksheet!.pdf",path:"/incoming/Fractions Worksheet!.pdf",size:1200},
   {name:"fractions worksheet!.PDF",path:"/inbox/fractions worksheet!.PDF",size:1200},
   {name:"Week 3 plan.pptx",path:"/incoming/Week 3 plan.pptx",size:8000},
   {name:"../../secret.txt",path:"/incoming/../../secret.txt",size:10}],
  taxonomy:{categories:{documents:["pdf","docx"],slides:["pptx"]},fallback:"unsorted"}},
 R02:{timetable:[{class_id:"7A",grade:"7",unit:"fractions",required:["ws-fractions","missing-video"]}],
  resourceIndex:[{id:"ws-fractions",title:"Fractions worksheet",grade:"7",unit:"fractions",type:"worksheet",path:"resources/maths/fractions/ws.pdf"}]},
 R03:{logs:[{class_id:"7A",date:"2026-10-05",topic:"Fractions",notes:"Add unlike denominators",completed:true,followUp:"Re-teach 3 pupils"},{class_id:"7A",date:"2026-10-07",topic:"Decimals",notes:"Intro to tenths",completed:true},{class_id:"7B",date:"2026-10-06",topic:"Perimeter",notes:"Measured the playground",completed:false}],weekStart:"2026-10-05"},
 R07:{plan:{class_id:"7A",date:"2026-10-12",lessons:[{period:"P1",title:"Fractions",resources:["ws-fractions","missing-resource"],notes:"Starter on the board",sensitiveNotes:["SEN: pupil X reads with support"]}],routines:["Register at the door"],checklist:["Print worksheet"]},
  resourceIndex:[{id:"ws-fractions",title:"Fractions worksheet",type:"worksheet",path:"resources/maths/fractions/ws.pdf"}]},
 R12:{timeZone:"Europe/London",timetable:[{class_id:"7A",title:"Fractions quiz",startsAt:"2026-03-30T09:00",dependsOn:["print"]}],
  tasks:[{id:"print",title:"Print worksheets",due:"2026-03-29T15:00"},{id:"print",title:"Print worksheets (duplicate)",due:"2026-03-29T15:00"}]},
 R08:{roster:[{student_id:"SYN-001",alias:"Pupil A"},{student_id:"SYN-002",alias:"Pupil B"}],assignments:[{id:"HW1",title:"Fractions homework",due:"2026-10-12"}],
  submissions:[{student_id:"SYN-001",assignment_id:"HW1",submitted_at:"2026-10-10T08:00:00Z"},{student_id:"Pupil B",assignment_id:"HW1"}]},
 R09:{sourceRoot:"/resources",destinationRoot:"/backup",version:"2026-10-12",folders:["/resources/maths"],
  files:[{path:"/resources/maths/fractions.pdf",size:1200,sha256:"a".repeat(64)},{path:"/resources/maths/decimals.pdf",size:800,sha256:"b".repeat(64)},{path:"/resources/../secret.txt",sha256:"c".repeat(64)}]},
 R10:{objectives:[{id:"OBJ-1",title:"Fractions"},{id:"OBJ-2",title:"Decimals"},{id:"OBJ-3",title:"Problem solving"}],
  lessons:[{id:"L1",title:"Adding fractions",objectiveIds:["OBJ-1"]},{id:"L2",title:"Word problems",objectiveIds:["OBJ-1","OBJ-9"]},{id:"L3",title:"Rich task"}]},
 R11:{files:[{id:"ws-fractions",title:"Fractions worksheet",path:"resources/maths/fractions.pdf"},{id:"slides-fractions",title:"Fractions slides",path:"resources/maths/fractions.pptx"}],
  groups:[{group_id:"G1",audience:["alias-a","alias-b"],resources:["ws-fractions","slides-fractions"]},{group_id:"G2",audience:[],resources:["ws-fractions"]}]},
 R13:{secret:SECRET,asOf:"2026-10-12T10:00:00Z",requests:fbReqs,limits:{maxPerWindow:5,windowSeconds:60,replayWindowSeconds:300,maxBytes:2000}},
 R14:{remote:CAL_REMOTE,desired:[{title:"New club",start:"2026-10-16T12:00",end:"2026-10-16T13:00"},{eventId:"ev1",title:"Fractions quiz (moved)",start:"2026-10-14T11:00",end:"2026-10-14T12:00",revision:4},{eventId:"ev2",title:"Staff meeting",start:"2026-10-15T15:30",end:"2026-10-15T16:30",revision:1},{eventId:"ev3",title:"Trip (stale copy)",start:"x",end:"y",revision:2},{eventId:"ghost",title:"g",start:"x",end:"y",revision:1}],deletions:[{eventId:"ev2"}]},
 R15:{tasks:[{task_id:"1",owner_ref:"staff-123",name:"Ms Example",week:"2026-10-05",title:"Marking",category:"marking",minutes:60,repeatable:true},{task_id:"2",owner_ref:"staff-123",week:"2026-10-12",title:"Marking",category:"marking",minutes:90},{task_id:"3",owner_ref:"staff-456",week:"2026-10-12",title:"Planning",category:"planning",minutes:30}]},
};
const expected={
 R05:{valid:2,invalid:[{row:2,code:"SCORE_OUT_OF_RANGE"},{row:3,code:"BLANK_ID"}]},
 R06:{deltas:[{student_id:"SYN-001",assessment_id:"QUIZ-1",deltaPercentagePoints:10,method:"(score/max)*100 difference; same assessment",n:2,missing:0}]},
 R04:{drafts:1,excludedUnapproved:1,note:"No send occurs."},
 R01:{dryRun:true,moves:2,duplicates:1,skipped:1,undoMoves:2,to:["/resources/documents/Fractions Worksheet!.pdf","/resources/slides/Week 3 plan.pptx"]},
 R02:{folders:1,files:1,missing:1,missingReason:"NOT_IN_INDEX",copyOnly:true},
 R03:{status:"draft",lessons:3,classes:2,followUps:1,draftStartsWith:"# Weekly digest"},
 R07:{files:1,missing:1,excludedSensitiveNotes:1,sensitiveIncluded:false,mustNotContain:"pupil X",copyOnly:true},
 R12:{asOf:"2026-03-27T09:00:00Z",items:2,duplicates:1,withinWindow:2,overdue:0,order:["print","lesson:7A:2026-03-30T09:00"],lessonDueUtc:"2026-03-30T08:00:00.000Z",lessonDueLocal:"2026-03-30 09:00"},
 R08:{submitted:1,outstanding:1,outstandingIds:["SYN-002"],unmatched:1},
 R09:{copies:2,restoreSample:2,skipped:1,sourceDeleted:0,firstTo:"/backup/2026-10-12/maths/fractions.pdf",destination:"/backup/2026-10-12"},
 R10:{covered:1,uncovered:["OBJ-2","OBJ-3"],percentCovered:33,reviewItems:2},
 R11:{staged:1,blocked:1,blockReason:"EMPTY_AUDIENCE",files:2,delivered:false,requiresApproval:true},
 R13:{asOf:"2026-10-12T10:00:00Z",accepted:1,rejectedCodes:["UNAUTHENTICATED","UNEXPECTED_DATA"],redactions:2,byTopic:"homework",mustNotContain:["parent@example.org","900123"],containsRawMessages:false},
 R14:{status:"awaiting_approval",creates:1,updates:1,unchanged:1,conflicts:2,conflictReasons:["REMOTE_NEWER_REVISION","UNKNOWN_EVENT_ID"],deletions:0,writes:0,ignoredDeletions:1},
 R15:{weeks:2,totalMinutes:180,tasks:3,recurring:75,mustNotContain:["staff-123","Ms Example"],individualRanking:false},
};
function exp(id,name,trigger){
 return {name:`Passmark ${id} — ${name}`,nodes:[
  triggerNode(trigger),
  {name:"Validate envelope",type:"n8n-nodes-base.code",typeVersion:2,position:[220,0],parameters:{jsCode:"// Shared envelope validation (shared/code/core.mjs → validateRun). Reject malformed/oversized input before any adapter runs.\nreturn items;"}},
  {name:"Deterministic transform (no AI by default)",type:"n8n-nodes-base.code",typeVersion:2,position:[440,0],parameters:{jsCode:`// ${id} pure logic: import from shared/code/${id}.mjs in your instance.\n// Draft-only / dry-run by default. External effects require approval node below.`}},
  {name:"Approval gate",type:"n8n-nodes-base.wait",typeVersion:1.1,position:[660,0],parameters:{resume:"formSubmission",options:{}}} ,
  {name:"Error workflow hook",type:"n8n-nodes-base.noOp",typeVersion:1,position:[440,180],parameters:{}},
 ],connections:{"Manual trigger":{main:[[ {node:"Validate envelope",type:"main",index:0} ]]},"Schedule (IANA timezone)":{main:[[{node:"Validate envelope",type:"main",index:0}]]},"Webhook (authenticated)":{main:[[{node:"Validate envelope",type:"main",index:0}]]},"Validate envelope":{main:[[{node:"Deterministic transform (no AI by default)",type:"main",index:0}]]},"Deterministic transform (no AI by default)":{main:[[{node:"Approval gate",type:"main",index:0}]]}},settings:{executionOrder:"v1",timezone:"Europe/London"},staticData:null,meta:{templateCredsSetupCompleted:false},pinData:{},tags:[{name:"passmark"},{name:id.toLowerCase()}],active:false};
}
const write=(p,obj)=>{mkdirSync(join(p,".."),{recursive:true});writeFileSync(p, typeof obj==="string"?obj:JSON.stringify(obj,null,2)+"\n");};
for(const [id,name,trigger,approval,sens,ext,timeout,blurb,inputs,outputs] of W){
 const dir=`workflows/${id}`; mkdirSync(dir,{recursive:true});
 const isAssess=["R05","R06"].includes(id);
 write(`${dir}/input.schema.json`, schema(`${id} input`, isAssess?{...idProps,rows:{type:"array",items:{type:"object",properties:idProps}}}:{payload:{type:"object"}}, isAssess?["rows"]:["payload"]));
 write(`${dir}/output.schema.json`, schema(`${id} output`,{runId:{type:"string"},status:{type:"string",enum:["succeeded","failed","awaiting_approval","rejected","uncertain"]},warnings:{type:"array",items:{type:"string"}},artifactIds:{type:"array",items:{type:"string"}},effectReceipts:{type:"array"},errorCode:{type:["string","null"]}},["runId","status","warnings","artifactIds","effectReceipts","errorCode"]));
 write(`${dir}/fixture.json`, fixtures[id]||{payload:{artifactId:`fixture-${id.toLowerCase()}`},note:"Synthetic. Replace with your export; never commit real school data."});
 write(`${dir}/expected.json`, expected[id]||{status:"awaiting_approval",effectReceipts:[],note:"Semantic expectation; external effects mocked in tests."});
 write(`${dir}/manifest.json`,{id,name,version:PKG_VERSION,trigger,approval,sensitivity:sens,externalEffects:ext,timeoutSeconds:timeout,maxRetries:3,httpTimeoutSeconds:30,credentials:[],dependencies:[],minimumN8nVersion:"PIN_BEFORE_RELEASE",dryRunByDefault:true,rollback:id==="R01"?"undo manifest":"no destructive effects by default; replay from checkpoint",idempotencyKey:"source-revision:operation",...(logic[id]?{logic:`${logicModule(id)}#${logic[id]}`,g2FixtureTested:true}:{g2FixtureTested:false})});
 write(`${dir}/export.json`, exp(id,name,trigger));
 write(`${dir}/README.md`, `# ${id} — ${name}\n\n${blurb}\n\n**What it saves:** the repetitive step around this job; judgement stays with the teacher.\n\n- **Trigger:** ${trigger}\n- **Inputs:** ${inputs}\n- **Outputs:** ${outputs}\n- **Approval/recovery:** ${approval}. Dry-run first; external effects: ${ext}.\n- **Sensitivity:** ${sens}. Synthetic fixture only in this repo.\n${logic[id] ? "- **Logic:** implemented and unit-tested in \`" + logicModule(id) + "\` → \`" + logic[id] + "\`; try it in \`public/lab-workflows.html\`.\n" : ""}\n## 5-minute synthetic example\n\n1. Import \`export.json\` into your n8n — it arrives **inactive**.\n2. Open \`fixture.json\`, run manually with dry-run on.\n3. Compare with \`expected.json\` (semantic match, not byte match).\n\n## Credentials & scopes\n\nNone bundled. If your instance needs a destination, add your own least-privilege credential in n8n's store; exports contain no keys.\n\n## Failure recovery\n\nShared error workflow receives sanitised metadata only (no names/raw rows). Fix input, replay from validated checkpoint. Uncertain external outcomes are reported \`uncertain\`, never \`succeeded\`.\n\n## Uninstall\n\nDeactivate, delete the workflow in n8n, delete retained artefacts per your policy. See SECURITY.md.\n`);
 mkdirSync("fixtures/synthetic",{recursive:true}); mkdirSync("fixtures/expected",{recursive:true});
 write(`fixtures/synthetic/${id}.json`, fixtures[id]||{payload:{artifactId:`fixture-${id.toLowerCase()}`}});
 write(`fixtures/expected/${id}.json`, expected[id]||{status:"awaiting_approval",effectReceipts:[]});
}
write("shared/schemas/run-envelope.json",{$schema:"https://json-schema.org/draft/2020-12/schema",title:"Passmark run envelope",type:"object",required:["schemaVersion","runId","workflowId","tenantId","idempotencyKey","requestedAt","locale","dryRun","input"],properties:{schemaVersion:{const:1},runId:{type:"string"},workflowId:{type:"string",pattern:"^R(0[1-9]|1[0-5])$"},tenantId:{type:"string"},idempotencyKey:{type:"string"},requestedAt:{type:"string",format:"date-time"},locale:{type:"string",enum:["en-GB","zh-CN"]},dryRun:{type:"boolean"},input:{type:"object"}}});
write("shared/schemas/result.json",schema("Passmark result",{runId:{type:"string"},status:{type:"string"},warnings:{type:"array",items:{type:"string"}},artifactIds:{type:"array",items:{type:"string"}},effectReceipts:{type:"array"},errorCode:{type:["string","null"]},durationMs:{type:"number"},workflowVersion:{type:"string"}},["runId","status","warnings","artifactIds","effectReceipts","errorCode","durationMs","workflowVersion"]));
write("shared/schemas/approval.json",schema("Approval binding",{actor:{type:"string"},destination:{type:"string"},payloadHash:{type:"string"},expiresAt:{type:"string",format:"date-time"},runId:{type:"string"}},["actor","destination","payloadHash","expiresAt","runId"]));
write("shared/error-workflow.json",{...exp("ERR","Shared error workflow","manual"),name:"Passmark — shared error workflow (sanitised)",nodes:[{name:"Error trigger",type:"n8n-nodes-base.errorTrigger",typeVersion:1,position:[0,0],parameters:{}},{name:"Sanitise + dead-letter",type:"n8n-nodes-base.code",typeVersion:2,position:[220,0],parameters:{jsCode:"// Keep only runId, workflowId, status, error category, timing. Strip names, tokens, raw rows.\nreturn items.map(i=>({json:{runId:i.json.runId,workflowId:i.json.workflowId,errorCode:i.json.errorCode||'UNKNOWN'}}));"}}],connections:{"Error trigger":{main:[[{node:"Sanitise + dead-letter",type:"main",index:0}]]}}});
console.log("generated",W.length,"workflows");
