// Structural gate G1/G2: every workflow parses, has all 7 files, manifest sane,
// export inactive-ish (active:false), no credentials/secrets, schemas have $schema.
import {readFileSync,readdirSync,existsSync} from "node:fs";
let fail=0; const bad=m=>{console.error("FAIL",m);fail++};
const dirs=readdirSync("workflows").filter(d=>/^R\d\d$/.test(d)).sort();
if(dirs.length!==15)bad(`expected 15 workflows, found ${dirs.length}`);
for(const id of dirs){
  for(const f of ["export.json","README.md","input.schema.json","output.schema.json","fixture.json","expected.json","manifest.json"])
    if(!existsSync(`workflows/${id}/${f}`))bad(`${id} missing ${f}`);
  const exp=JSON.parse(readFileSync(`workflows/${id}/export.json`,"utf8"));
  if(exp.active!==false)bad(`${id} export must import inactive`);
  if(!exp.nodes?.length)bad(`${id} export has no nodes`);
  const man=JSON.parse(readFileSync(`workflows/${id}/manifest.json`,"utf8"));
  if(man.id!==id||man.maxRetries>3||man.httpTimeoutSeconds>30)bad(`${id} manifest bounds`);
  const raw=readFileSync(`workflows/${id}/export.json`,"utf8")+readFileSync(`workflows/${id}/manifest.json`,"utf8");
  if(/api[_-]?key|password|secret|token\s*[:=]/i.test(raw))bad(`${id} possible credential in export`);
  for(const s of ["input.schema.json","output.schema.json"]) if(!JSON.parse(readFileSync(`workflows/${id}/${s}`,"utf8")).$schema)bad(`${id}/${s} no $schema`);
}
if(!existsSync("shared/error-workflow.json"))bad("missing shared/error-workflow.json");
if(!existsSync("shared/schemas/run-envelope.json"))bad("missing run-envelope schema");
console.log(fail?`${fail} validation problem(s)`:`✓ validate: 15 workflows, all files/schemas/manifests OK, imports inactive, no credentials`);
process.exit(fail?1:0);
