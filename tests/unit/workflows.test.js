import {test} from "node:test"; import assert from "node:assert/strict";
import {organiseResources,safeName,prepareLessons,weeklyDigest,substitutePack,weeklyChecklist,zonedToUtc,tzOffsetMinutes,isValidTimeZone} from "../../shared/code/workflows.mjs";

/* ---------- R01 Resource organiser ---------- */
const tax={categories:{documents:["pdf","docx"],slides:["pptx"],sheets:["xlsx"]},fallback:"unsorted"};
test("R01 normal: sanitises, categorises, dry-run by default, undo manifest reverses",()=>{
  const r=organiseResources({inventory:[{name:"Fractions Worksheet!.PDF",path:"in/f.pdf",size:10},{name:"Plan: week 3.pptx",path:"in/p.pptx",size:20},{name:"notes.blob",path:"in/n.blob",size:30}],taxonomy:tax});
  assert.equal(r.dryRun,true);
  assert.deepEqual(r.moves.map(m=>m.to),["/documents/Fractions Worksheet!.PDF","/slides/Plan_ week 3.pptx","/unsorted/notes.blob"]);
  assert.deepEqual(r.undoManifest.map(m=>m.to),r.moves.map(m=>m.from).reverse());
});
test("R01 non-ASCII names are kept (zh unit names)",()=>{assert.equal(safeName("三年级 分数 练习.pdf"),"三年级 分数 练习.pdf")});
test("R01 duplicates by sha256 and by name+size, left in place",()=>{
  const r=organiseResources({inventory:[{name:"a.pdf",path:"a.pdf",sha256:"AA"},{name:"b.pdf",path:"b.pdf",sha256:"aa"},{name:"c.pdf",size:5},{name:"C.PDF",size:5}],taxonomy:tax});
  assert.equal(r.moves.length,2);assert.equal(r.duplicates.length,2);assert.equal(r.duplicates[0].duplicateOf,"a.pdf");
});
test("R01 name collisions get a counter; traversal skipped; empty + malformed tolerated",()=>{
  const r=organiseResources({inventory:[{name:"x y.pdf",size:1},{name:"x  y.pdf",size:2},{name:"../../etc/passwd",size:3},{name:"",size:4},null],taxonomy:tax});
  assert.equal(r.moves[1].to,"/documents/x y (2).pdf");assert.equal(r.skipped.filter(s=>s.reason==="PATH_TRAVERSAL").length,1);
  const e=organiseResources({});assert.equal(e.moves.length,0);assert.ok(e.warnings.includes("EMPTY_INVENTORY"));
  assert.doesNotThrow(()=>organiseResources({inventory:"nope",taxonomy:null}));
});

/* ---------- R02 Lesson preparation ---------- */
const idx=[{id:"ws1",title:"Fractions worksheet",grade:"7",unit:"fractions",type:"worksheet",path:"res/ws1.pdf"},{id:"sl1",title:"Fractions slides",grade:"8",unit:"fractions",type:"slides",path:"res/sl1.pptx"}];
test("R02 normal: matches grade/unit, copy-only, missing listed not fabricated",()=>{
  const r=prepareLessons({timetable:[{class_id:"7A",grade:"7",unit:"fractions",required:["ws1","does-not-exist"]}],resourceIndex:idx});
  assert.equal(r.copyOnly,true);assert.equal(r.folders[0].items.length,1);assert.deepEqual(r.missing.map(m=>[m.item,m.reason]),[["does-not-exist","NOT_IN_INDEX"]]);
});
test("R02 grade/unit mismatch is missing, auto-match when no required list",()=>{
  const r=prepareLessons({timetable:[{class_id:"7A",grade:"7",unit:"fractions",required:["sl1"]},{class_id:"8B",grade:"8",unit:"fractions"}],resourceIndex:idx});
  assert.equal(r.missing[0].reason,"GRADE_UNIT_MISMATCH");assert.equal(r.folders[1].items.length,1);
});
test("R02 empty / no resources for unit / malformed",()=>{
  const e=prepareLessons({});assert.ok(e.warnings.includes("EMPTY_TIMETABLE"));
  const n=prepareLessons({timetable:[{class_id:"9C",grade:"9",unit:"algebra"}],resourceIndex:idx});
  assert.equal(n.missing[0].reason,"NO_RESOURCES_FOR_UNIT");assert.equal(n.folders[0].items.length,0);
  assert.doesNotThrow(()=>prepareLessons({timetable:[null,{}],resourceIndex:[null,{}]}));
});

/* ---------- R03 Weekly digest ---------- */
const logs=[{class_id:"7A",date:"2026-10-06",topic:"Fractions",notes:"Add unlike denominators.\nSecond line",completed:true,followUp:"Re-teach 3 pupils"},{class_id:"7A",date:"2026-10-08",topic:"Decimals",notes:"Intro",completed:false},{class_id:"7B",date:"2026-10-07",topic:"Perimeter",notes:"Walked the field"}];
test("R03 normal: factual Markdown draft, grouped, sorted, follow-ups counted",()=>{
  const r=weeklyDigest({logs,weekStart:"2026-10-05"});
  assert.equal(r.status,"draft");assert.match(r.draft,/^# Weekly digest — DRAFT/);assert.match(r.draft,/## Class 7A/);assert.match(r.draft,/## Class 7B/);
  assert.ok(r.draft.indexOf("Fractions")<r.draft.indexOf("Decimals"));assert.equal(r.summary.lessons,3);assert.equal(r.summary.followUps,1);
  assert.doesNotThrow(()=>JSON.stringify(r));
});
test("R03 period filter, empty period, malformed rows, bad weekStart",()=>{
  const r=weeklyDigest({logs,weekStart:"2026-10-19"});assert.equal(r.summary.lessons,0);assert.match(r.draft,/No lessons logged/);
  const m=weeklyDigest({logs:[...logs,{class_id:"7A",date:"not-a-date",topic:"x"},{topic:"no date"},null]});assert.equal(m.summary.lessons,3);assert.equal(m.warnings.length,3);
  assert.equal(weeklyDigest({logs,weekStart:"bogus"}).errorCode,"INVALID_WEEK_START");
});

/* ---------- R07 Substitute pack ---------- */
const plan={class_id:"7A",date:"2026-10-12",lessons:[{period:"P1",title:"Fractions",resources:["ws1","missing-res"],notes:"Starter on board",sensitiveNotes:["SEN: pupil X reads with support"]}],routines:["Register at door"],checklist:["Print worksheet"]};
test("R07 excludes sensitive notes by default and reports count only",()=>{
  const r=substitutePack({plan,resourceIndex:idx});
  assert.equal(r.sensitiveIncluded,false);assert.equal(r.sensitiveNotes.length,0);assert.deepEqual(r.excludedSensitive,[{period:"P1",count:1}]);
  assert.equal(JSON.stringify(r).includes("pupil X"),false);assert.equal(r.copyOnly,true);
  assert.deepEqual(r.missing.map(m=>m.item),["missing-res"]);assert.equal(r.summary.files,1);
});
test("R07 includes sensitive notes only when explicitly authorised",()=>{
  const r=substitutePack({plan,resourceIndex:idx},{authoriseSensitive:true});
  assert.equal(r.sensitiveIncluded,true);assert.equal(r.sensitiveNotes[0].period,"P1");assert.equal(r.excludedSensitive.length,0);
});
test("R07 empty / malformed plan tolerated",()=>{
  const e=substitutePack({});assert.equal(e.files.length,0);assert.ok(e.warnings.includes("EMPTY_PLAN"));
  assert.doesNotThrow(()=>substitutePack({plan:{lessons:[null,{resources:"x",sensitiveNotes:"y"}]},resourceIndex:[null]}));
});

/* ---------- R12 Weekly preparation ---------- */
test("timezone: London DST — 09:00 local is 09:00Z in winter and 08:00Z in summer",()=>{
  assert.equal(zonedToUtc("2026-03-28T09:00","Europe/London").toISOString(),"2026-03-28T09:00:00.000Z");
  assert.equal(zonedToUtc("2026-03-30T09:00","Europe/London").toISOString(),"2026-03-30T08:00:00.000Z");
  assert.equal(tzOffsetMinutes(new Date("2026-10-25T00:30:00Z"),"Europe/London"),60); // still BST
  assert.equal(tzOffsetMinutes(new Date("2026-10-25T02:00:00Z"),"Europe/London"),0);  // clocks went back at 01:00Z
  assert.equal(isValidTimeZone("Europe/London"),true);assert.equal(isValidTimeZone("Mars/Olympus"),false);
});
test("R12: DST-aware deadlines, local formatting, window/overdue flags, dependency order",()=>{
  const r=weeklyChecklist({timetable:[{class_id:"7A",title:"Fractions quiz",startsAt:"2026-03-30T09:00",dependsOn:["print"]}],tasks:[{id:"print",title:"Print worksheets",due:"2026-03-29T15:00"},{id:"mark",title:"Mark books",due:"2026-03-27T12:00"}]},{timeZone:"Europe/London",now:new Date("2026-03-27T13:00:00Z")});
  assert.equal(r.status,"draft");
  const order=r.items.map(i=>i.id);
  assert.ok(order.indexOf("print")<order.indexOf("lesson:7A:2026-03-30T09:00"),"dependency must come before the lesson");
  assert.equal(r.items.find(i=>i.id==="lesson:7A:2026-03-30T09:00").dueUtc,"2026-03-30T08:00:00.000Z"); // BST
  assert.equal(r.items.find(i=>i.id==="lesson:7A:2026-03-30T09:00").dueLocal,"2026-03-30 09:00");
  assert.equal(r.items.find(i=>i.id==="mark").overdue,true);assert.equal(r.items.find(i=>i.id==="print").withinWindow,true);
});
test("R12 duplicate prevention across tasks and timetable; explicit UTC offsets honoured",()=>{
  const r=weeklyChecklist({tasks:[{id:"t1",title:"Print",due:"2026-10-06T09:00"},{id:"T1",title:"Print again",due:"2026-10-06T09:00"},{id:"t2",title:"Email",due:"2026-10-06T10:00:00+02:00"}]},{timeZone:"Europe/London",now:new Date("2026-10-05T09:00:00Z")});
  assert.equal(r.summary.items,2);assert.equal(r.duplicates.length,1);assert.equal(r.items.find(i=>i.id==="t2").dueUtc,"2026-10-06T08:00:00.000Z");
});
test("R12 unknown dependency + cycle reported, invalid timezone/now/due handled",()=>{
  const c=weeklyChecklist({tasks:[{id:"a",title:"A",due:"2026-10-06T09:00",dependsOn:["b"]},{id:"b",title:"B",due:"2026-10-06T10:00",dependsOn:["a","ghost"]}]},{timeZone:"Europe/London",now:new Date("2026-10-05T09:00:00Z")});
  assert.ok(c.warnings.some(w=>w.startsWith("DEPENDENCY_CYCLE")));assert.ok(c.warnings.some(w=>w.startsWith("UNKNOWN_DEPENDENCY")));assert.equal(c.items.length,2);
  assert.equal(weeklyChecklist({timeZone:"Not/AZone"}).errorCode,"INVALID_TIMEZONE");
  assert.equal(weeklyChecklist({},{now:"nonsense"}).errorCode,"INVALID_NOW");
  const bad=weeklyChecklist({tasks:[{id:"x",title:"X",due:"tomorrow"}]},{timeZone:"Europe/London"});assert.ok(bad.warnings.includes("INVALID_DUE:x"));assert.equal(bad.items.length,0);
});
