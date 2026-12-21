// Pure, dependency-free Passmark core — used by the browser lab, Node tests, and
// (copied into a Code node) your n8n instance. Deterministic; no AI by default.
export const STATES=["queued","validating","running","awaiting_approval","approved","committing","succeeded","rejected","expired","failed","uncertain"];
export function validateRun(env){
  const e=[];
  if(!env||env.schemaVersion!==1)e.push("schemaVersion must be 1");
  if(!env?.runId)e.push("runId required");
  if(!/^R(0[1-9]|1[0-5])$/.test(env?.workflowId||""))e.push("workflowId must be R01–R15");
  if(!env?.idempotencyKey||!String(env.idempotencyKey).includes(":"))e.push("idempotencyKey must be source-revision:operation");
  if(!["en-GB","zh-CN"].includes(env?.locale))e.push("locale must be en-GB or zh-CN");
  return {ok:e.length===0,errors:e};
}
// R05 — Assessment validator. Source rows are never mutated.
export function validateAssessments(rows){
  const valid=[],issues=[],seen=new Set();
  (rows||[]).forEach((r,i)=>{
    const bad=[];
    if(!r.student_id?.trim?.())bad.push({row:i,code:"BLANK_ID",field:"student_id"});
    if(!r.assessment_id?.trim?.())bad.push({row:i,code:"BLANK_ID",field:"assessment_id"});
    const score=Number(r.score),max=Number(r.max_score);
    if(!Number.isFinite(score))bad.push({row:i,code:"NONFINITE_SCORE"});
    if(!Number.isFinite(max)||max<=0)bad.push({row:i,code:"NONPOSITIVE_MAX"});
    else if(Number.isFinite(score)&&(score<0||score>max))bad.push({row:i,code:"SCORE_OUT_OF_RANGE"});
    if(r.assessed_at&&Number.isNaN(Date.parse(r.assessed_at)))bad.push({row:i,code:"BAD_TIMESTAMP"});
    const key=`${r.student_id}|${r.assessment_id}|${r.assessed_at}`;
    if(seen.has(key))bad.push({row:i,code:"DUPLICATE_KEY"});
    seen.add(key);
    if(bad.length)issues.push(...bad); else valid.push({...r,score,max_score:max,pct:+(score/max*100).toFixed(2)});
  });
  return {valid,issues,summary:{input:rows?.length||0,valid:valid.length,invalidRows:new Set(issues.map(x=>x.row)).size}};
}
// R06 — Progress reporter. Only same-assessment (same metric/scale) pairs compare;
// different assessments compare only when caller flags normalised=true.
export function progressReport(validRows,{normalised=false}={}){
  const by=new Map();
  for(const r of validRows||[]){
    const k=`${r.student_id}|${r.assessment_id}`;
    if(!by.has(k))by.set(k,[]);
    by.get(k).push(r);
  }
  const deltas=[],skipped=[];
  for(const [k,rs] of by){
    const sorted=[...rs].sort((a,b)=>Date.parse(a.assessed_at)-Date.parse(b.assessed_at));
    if(sorted.length<2){skipped.push({key:k,reason:"single observation"});continue;}
    const first=sorted[0],last=sorted[sorted.length-1];
    if(first.assessment_id!==last.assessment_id&&!normalised){skipped.push({key:k,reason:"different assessments — not comparable"});continue;}
    deltas.push({student_id:first.student_id,assessment_id:first.assessment_id,
      fromPct:first.pct,toPct:last.pct,deltaPercentagePoints:+(last.pct-first.pct).toFixed(2),
      method:"(score/max)*100 difference, same assessment"+(normalised?"; explicitly normalised":""),
      n:sorted.length,missing:0,period:`${first.assessed_at} → ${last.assessed_at}`});
  }
  return {deltas,skipped,note:"Percentage points, not relative % growth. No ranking by default."};
}
// R04 — drafts from APPROVED observations only; never sends.
const T={
 "en-GB":{hi:"Dear parent/carer,",body:(a,o)=>`Regarding ${a}: ${o} School log: quiz progress is reported separately in percentage points. Please contact school office with questions.`,sign:"Kind regards,\nClass teacher"},
 "zh-CN":{hi:"尊敬的家长：",body:(a,o)=>`关于 ${a}：${o} 测验进步以百分点单独报告。如有疑问，请联系学校办公室。`,sign:"此致\n班主任"},
};
export function parentDrafts(observations,locale="en-GB"){
  const t=T[locale]||T["en-GB"],drafts=[],excluded=[];
  for(const o of observations||[]){
    if(o.approved!==true){excluded.push({alias:o.student_alias,reason:"not approved — excluded"});continue;}
    drafts.push({alias:o.student_alias,locale,text:`${t.hi}\n\n${t.body(o.student_alias,o.observation)}\n\n${t.sign}`,status:"draft — NOT SENT"});
  }
  return {drafts,excluded,note:"No send connector is enabled. Teacher reviews and sends from school systems."};
}
// CSV helpers with formula-injection guard (leading = + - @ tab CR neutralised on export).
export function parseCsv(text){
  const lines=String(text).trim().split(/\r?\n/).filter(Boolean);
  if(lines.length<2)return{headers:[],rows:[]};
  const h=lines[0].split(",").map(s=>s.trim());
  return {headers:h,rows:lines.slice(1).map(l=>Object.fromEntries(h.map((k,i)=>[k,(l.split(",")[i]||"").trim()])) )};
}
export const csvSafe=(v)=>/^[\s=+\-@\t\r]/.test(String(v??""))?`'${v}`:String(v??"");
export function sanitizeFilename(name){
  const base=String(name).replace(/[\\/]+/g,"_").replace(/\.\./g,"_").replace(/[^\w.\- ]/g,"_").trim();
  return base||"unnamed";
}
export function isPathInside(root,target){ // lexical only; rejects ".." segments and NUL bytes; n8n side must also resolve symlinks
  const clean=(p)=>String(p??"").replace(/\\/g,"/");
  const r=clean(root).replace(/\/+$/,""),t=clean(target).replace(/\/+$/,"");
  if(!r||r.includes("\0")||t.includes("\0"))return false;
  if(r.split("/").includes("..")||t.split("/").includes(".."))return false;
  return t===r||t.startsWith(r+"/");
}
