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
for(const f of ["shared/schemas/run-envelope.json","shared/error-workflow.json","deploy/compose.yaml","deploy/env.example","deploy/migrations/001_passmark_runs.sql","deploy/mock-receiver/mock_receiver.py","deploy/mock-receiver/Dockerfile","deploy/README.md","docs/en/n8n-runbook.md","docs/zh-CN/n8n-runbook.md","docs/en/threat-model.md","docs/en/recovery.md","docs/zh-CN/recovery.md","docs/dependency-inventory.md","scripts/secret-scan.mjs","scripts/deps-inventory.mjs","tests/unit/security.test.js"])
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
// v0.0.6 — G0: zero npm dependencies (inventory is built-ins + pinned images only).
const pkg=JSON.parse(readFileSync("package.json","utf8"));
for(const k of ["dependencies","devDependencies","optionalDependencies","peerDependencies"])
  if(Object.keys(pkg[k]||{}).length)bad(`package.json must have no ${k} (G0 inventory: Node.js built-ins only)`);
// v0.0.6 — retention defaults: prune on, age bounded 1..720 hours (never -1), bounded execution count.
const prune=/EXECUTIONS_DATA_PRUNE:\s*"\$\{EXECUTIONS_DATA_PRUNE:-(\w+)\}"/.exec(compose);
if(!prune||prune[1]!=="true")bad("compose must default EXECUTIONS_DATA_PRUNE to true");
const age=/EXECUTIONS_DATA_MAX_AGE:\s*"\$\{EXECUTIONS_DATA_MAX_AGE:-(-?\d+)\}"/.exec(compose);
const ageHours=age?Number(age[1]):NaN;
if(!(ageHours>=1&&ageHours<=720))bad("compose must default EXECUTIONS_DATA_MAX_AGE to a bounded value between 1 and 720 hours");
const kept=/EXECUTIONS_DATA_PRUNE_MAX_COUNT:\s*"\$\{EXECUTIONS_DATA_PRUNE_MAX_COUNT:-(\d+)\}"/.exec(compose);
if(!kept||Number(kept[1])<1||Number(kept[1])>1000000)bad("compose must default EXECUTIONS_DATA_PRUNE_MAX_COUNT to a bounded count");
const envExample=readFileSync("deploy/env.example","utf8");
for(const v of ["EXECUTIONS_DATA_PRUNE","EXECUTIONS_DATA_MAX_AGE","EXECUTIONS_DATA_PRUNE_MAX_COUNT"])
  if(!new RegExp("^"+v+"=","m").test(envExample))bad(`deploy/env.example does not document ${v}`);
// v0.0.6 — shared error workflow: sanitised metadata only (runId / workflowId / errorCode).
const errWf=JSON.parse(readFileSync("shared/error-workflow.json","utf8"));
const errCode=errWf.nodes?.find(n=>n.type==="n8n-nodes-base.code")?.parameters?.jsCode||"";
try{
  const out=new Function("items",errCode)([{json:{runId:"r1",workflowId:"R05",errorCode:"X",student_name:"Pupil A",message:"secret body",password:"hunter2",token:"abc"}}]);
  const keys=Object.keys(out?.[0]?.json||{}).sort().join(",");
  if(keys!=="errorCode,runId,workflowId")bad(`shared/error-workflow.json output keys must be errorCode,runId,workflowId (got ${keys})`);
}catch(e){bad(`shared/error-workflow.json Code node failed to run: ${e.message}`);}
// v0.0.7 — Playwright e2e harness (test-only, pinned), teacher walkthroughs, real README screenshots.
for(const f of ["tests/e2e/run.mjs","tests/e2e/harness.json","docs/en/walkthrough.md","docs/zh-CN/walkthrough.md","docs/assets/site-home.png","docs/assets/site-lab.png","docs/assets/site-workflows-lab.png","docs/assets/site-mobile.png"])
  if(!existsSync(f))bad(`missing ${f}`);
try{
  const h=JSON.parse(readFileSync("tests/e2e/harness.json","utf8"));
  if(!/^\d+\.\d+\.\d+$/.test(h.playwright||""))bad("tests/e2e/harness.json must pin an exact playwright version (x.y.z)");
  if(h.licence!=="Apache-2.0")bad("tests/e2e/harness.json must record the Playwright licence (Apache-2.0)");
}catch(e){bad(`tests/e2e/harness.json unreadable: ${e.message}`);}
if(!/tests\/e2e\/run\.mjs/.test(pkg.scripts?.["test:e2e"]||""))bad("package.json test:e2e must run tests/e2e/run.mjs");
if(!/tests\/e2e\/run\.mjs/.test(pkg.scripts?.typecheck||""))bad("package.json typecheck must syntax-check tests/e2e/run.mjs");
for(const f of ["site-home.png","site-lab.png","site-workflows-lab.png","site-mobile.png"]){
  try{
    const b=readFileSync(`docs/assets/${f}`);
    if(b.length<5000||b[0]!==0x89||b[1]!==0x50||b[2]!==0x4e||b[3]!==0x47)bad(`docs/assets/${f} is not a real PNG screenshot (refreshed by npm run test:e2e -- --shots docs/assets)`);
  }catch{bad(`docs/assets/${f} unreadable`);}
}
const readme=readFileSync("README.md","utf8");
if(!readme.includes("docs/assets/site-home.png"))bad("README.md should embed docs/assets/site-home.png");
if(!/actions\/workflows\/ci\.yml\/badge\.svg/.test(readme))bad("README.md should show the CI status badge");
if(!readme.includes(`v${pkg.version}`))bad(`README.md should mention the current version v${pkg.version}`);
for(const w of ["docs/en/walkthrough.md","docs/zh-CN/walkthrough.md"]){
  const t=readFileSync(w,"utf8");
  for(const f of ["site-home.png","site-lab.png","site-workflows-lab.png","site-mobile.png"])
    if(!t.includes(`../assets/${f}`))bad(`${w} should embed the current README screenshot ../assets/${f}`);
}
// v0.0.7 — owner licence sign-off: MIT + non-commercial clause (MIT-NC), not "proposed" any more.
const licenceText=readFileSync("LICENSE","utf8");
if(!/non-commercial/i.test(licenceText)||/proposed pending/i.test(licenceText))bad("LICENSE should be the signed-off MIT + non-commercial (MIT-NC) text");
if(!readme.includes("MIT-NC"))bad("README.md should state the MIT-NC licence");
if(/MIT%20\(proposed\)|proposed MIT/i.test(readme))bad("README.md still carries the old 'proposed MIT' wording");
const siteCopy=readFileSync("public/content.js","utf8");
if(/proposed MIT/i.test(siteCopy))bad("public/content.js still carries the old 'proposed MIT' wording");
if(!siteCopy.includes(`Passmark-v${pkg.version}.zip`))bad(`public/content.js should name Passmark-v${pkg.version}.zip as the release artefact`);
if(!siteCopy.includes(`v${pkg.version}`))bad(`public/content.js should show the current version v${pkg.version}`);
if(!siteCopy.includes(`Release build v${pkg.version}`))bad(`public/content.js should show Release build v${pkg.version}`);
// v1.0.0 — one-click OS bundles: launchers present, package:os wired, README + site carry the download buttons.
for(const f of ["deploy/launchers/windows/Start-Passmark.cmd","deploy/launchers/windows/init-env.ps1","deploy/launchers/macos/Start-Passmark.command","deploy/launchers/linux/start-passmark.sh","deploy/launchers/init-env.sh","deploy/launchers/START-HERE.txt","scripts/package-os.mjs"])
  if(!existsSync(f))bad(`missing ${f}`);
if(!/package-os\.mjs/.test(pkg.scripts?.["package:os"]||""))bad("package.json package:os must run scripts/package-os.mjs");
if(!/package-os\.mjs/.test(pkg.scripts?.typecheck||""))bad("package.json typecheck must syntax-check scripts/package-os.mjs");
if(!readFileSync("deploy/launchers/START-HERE.txt","utf8").includes("{{VERSION}}"))bad("deploy/launchers/START-HERE.txt should carry the {{VERSION}} placeholder (replaced by package-os.mjs)");
for(const [os,asset] of [["Windows","Passmark-Windows.zip"],["macOS","Passmark-macOS.tar.gz"],["Linux","Passmark-Linux.tar.gz"]]){
  if(!readme.includes(`Download%20for%20${os}`))bad(`README.md should carry the one-click ${os} download badge`);
  if(!readme.includes(`https://github.com/purysho/Passmark/releases/latest/download/${asset}`))bad(`README.md ${os} download button should point at releases/latest/download/${asset}`);
  if(!siteCopy.includes(`https://github.com/purysho/Passmark/releases/latest/download/${asset}`))bad(`public/content.js should link the ${os} download (${asset})`);
}
if(!/return 404 until/i.test(readme))bad("README.md should state that download links return 404 until the tag publishes the Release");
if(!readme.includes("SHA256SUMS.txt"))bad("README.md should mention SHA256SUMS.txt");
const relYml=readFileSync(".github/workflows/release.yml","utf8");
if(!relYml.includes("package:os")||!relYml.includes("Passmark-Windows.zip")||!relYml.includes("Passmark-Linux.tar.gz")||!relYml.includes("SHA256SUMS.txt"))bad("release.yml should build and publish the OS bundles + SHA256SUMS.txt");
console.log(fail?`${fail} validation problem(s)`:`✓ validate: 15 workflows (generated Code nodes, approval gates, no credentials), deploy assets digest-pinned, retention defaults bounded, error workflow sanitised, zero npm dependencies, migration + recovery docs present, e2e harness pinned, walkthroughs + screenshots present, OS launchers + download buttons present`);
process.exit(fail?1:0);
