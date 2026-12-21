// Structural gate: every workflow parses, has all 7 files, manifest sane,
// export inactive (active:false), no credentials/secrets, schemas have $schema,
// Code nodes are generated (not stubs), approval gate matches the manifest,
// and the deploy assets (compose pins, migration SQL, mock receiver) are in place.
import {readFileSync,readdirSync,existsSync} from "node:fs";
let fail=0; const bad=m=>{console.error("FAIL",m);fail++};
const dirs=readdirSync("workflows").filter(d=>/^R\d\d$/.test(d)).sort();
if(dirs.length!==15)bad(`expected 15 workflows, found ${dirs.length}`);
const WAIT="n8n-nodes-base.wait";
for(const id of dirs){
  for(const f of ["export.json","README.md","input.schema.json","output.schema.json","fixture.json","expected.json","manifest.json"])
    if(!existsSync(`workflows/${id}/${f}`))bad(`${id} missing ${f}`);
  const exp=JSON.parse(readFileSync(`workflows/${id}/export.json`,"utf8"));
  if(exp.active!==false)bad(`${id} export must import inactive`);
  if(!exp.nodes?.length)bad(`${id} export has no nodes`);
  const man=JSON.parse(readFileSync(`workflows/${id}/manifest.json`,"utf8"));
  if(man.id!==id||man.maxRetries>3||man.httpTimeoutSeconds>30)bad(`${id} manifest bounds`);
  if(!/^\d+\.\d+\.\d+$/.test(man.minimumN8nVersion||""))bad(`${id} minimumN8nVersion must be a pinned version`);
  if(man.n8nCodeInlined!==true)bad(`${id} manifest n8nCodeInlined must be true`);
  if(man.g2FixtureTested!==true||!/^shared\/code\/(core|workflows|ops)\.mjs#[A-Za-z]+$/.test(man.logic||""))bad(`${id} manifest logic/g2FixtureTested`);
  const raw=readFileSync(`workflows/${id}/export.json`,"utf8")+readFileSync(`workflows/${id}/manifest.json`,"utf8");
  // Embedded-credential scan: a credential-like name assigned a literal value. (Inlined logic legitimately
  // contains identifiers such as signFeedback(secret, body) and the NO_SIGNING_SECRET code name.)
  if(/(?:api[_-]?key|passw(?:or)?d|client[_-]?secret|auth[_-]?token|access[_-]?token|bearer|secret)\s*["']?\s*[:=]\s*["'`][^"'`]{1,}/i.test(raw))bad(`${id} possible credential in export`);
  if(/PASSMARK_R13_WEBHOOK_SIGNATURE\s*[:=]\s*["'][A-Za-z0-9]/.test(raw))bad(`${id} R13 signing key must never be embedded`);
  // generated Code nodes: real inlined logic, no ESM syntax, expected node topology
  const code=exp.nodes.filter(n=>n.type==="n8n-nodes-base.code");
  if(code.length<2)bad(`${id} expected generated Code nodes`);
  for(const n of code){
    if(!n.parameters?.jsCode||n.parameters.jsCode.length<200)bad(`${id}/${n.name} Code node is a stub`);
    if(n.parameters.jsCode.split("\n").some(l=>/^\s*(import|export)\s/.test(l)))bad(`${id}/${n.name} contains ESM import/export`);
  }
  if(!code.some(n=>n.name==="Deterministic draft (inline logic)"&&n.parameters.jsCode.includes(`function ${man.logic.split("#")[1]}(`)))bad(`${id} draft node does not inline ${man.logic}`);
  const hasWait=exp.nodes.some(n=>n.type===WAIT);
  if(hasWait!==(man.approvalGate===true))bad(`${id} Wait node presence does not match manifest.approvalGate`);
  if(exp.nodes.some(n=>n.type==="n8n-nodes-base.wait"&&n.parameters?.resume!=="webhook"))bad(`${id} Wait node must resume via webhook`);
  const names=new Set(exp.nodes.map(n=>n.name));
  for(const [from,c] of Object.entries(exp.connections||{})){
    if(!names.has(from))bad(`${id} connection from unknown node ${from}`);
    for(const t of (c.main||[]).flat())if(!names.has(t.node))bad(`${id} connection to unknown node ${t.node}`);
  }
  for(const s of ["input.schema.json","output.schema.json"]) if(!JSON.parse(readFileSync(`workflows/${id}/${s}`,"utf8")).$schema)bad(`${id}/${s} no $schema`);
}
for(const f of ["shared/schemas/run-envelope.json","shared/error-workflow.json","deploy/compose.yaml","deploy/env.example","deploy/migrations/001_passmark_runs.sql","deploy/mock-receiver/mock_receiver.py","deploy/mock-receiver/Dockerfile","deploy/README.md","docs/en/n8n-runbook.md","docs/zh-CN/n8n-runbook.md"])
  if(!existsSync(f))bad(`missing ${f}`);
// deploy assets: every image pinned by digest, no :latest, default credentials absent from .env.example
const compose=readFileSync("deploy/compose.yaml","utf8");
const images=[...compose.matchAll(/^\s*(?:image|FROM)\s*:?\s*([^\s#]+)/gm)].map(m=>m[1]).concat([...readFileSync("deploy/mock-receiver/Dockerfile","utf8").matchAll(/^FROM\s+([^\s#]+)/gm)].map(m=>m[1]));
if(images.length<3)bad("compose/Dockerfile images not found");
for(const img of images){
  if(/:latest\b/i.test(img))bad(`image uses :latest: ${img}`);
  if(!/@sha256:[0-9a-f]{64}$/.test(img))bad(`image not digest-pinned: ${img}`);
}
if(/N8N_BLOCK_ENV_ACCESS_IN_NODE:\s*"false"/.test(compose)&&!/R13/.test(compose))bad("env access flag without R13 note");
if(!/127\.0\.0\.1:\d+:\d+/.test(compose))bad("compose ports must be loopback-bound");
const sql=readFileSync("deploy/migrations/001_passmark_runs.sql","utf8");
if(!/UNIQUE\s*\(tenant_id,\s*workflow_id,\s*idempotency_key\)/.test(sql))bad("migration lacks the idempotency unique key");
if(!/CREATE TABLE IF NOT EXISTS passmark\.runs/.test(sql))bad("migration lacks passmark.runs");
if(!existsSync("tests/unit/n8n-code.test.js"))bad("missing tests/unit/n8n-code.test.js");
console.log(fail?`${fail} validation problem(s)`:`✓ validate: 15 workflows (generated Code nodes, approval gates, no credentials), deploy assets digest-pinned, migration + tests present`);
process.exit(fail?1:0);
