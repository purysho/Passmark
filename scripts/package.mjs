// Builds Passmark-<version>.zip by allowlist + SHA256SUMS (playbook §9). No node_modules/dist.
import {readFileSync,writeFileSync,readdirSync,statSync,mkdtempSync,cpSync,rmSync,existsSync} from "node:fs";
import {execSync} from "node:child_process"; import {createHash} from "node:crypto"; import {join} from "node:path"; import {tmpdir} from "node:os";
const pkg=JSON.parse(readFileSync("package.json","utf8")); const ver=pkg.version;
const stage=mkdtempSync(join(tmpdir(),"passmark-")); const dest=join(stage,`Passmark-v${ver}`);
const allow=["workflows","shared","fixtures","tests","scripts","deploy","docs",".github"];
for(const d of allow) if(existsSync(d)) cpSync(d,join(dest,d),{recursive:true});
for(const f of [".gitignore","CHANGELOG.md","HANDOFF.md","LICENSE","README.md","ROADMAP.md","SECURITY.md","THIRD_PARTY_NOTICES.md","package.json","package-lock.json"]) if(existsSync(f)) cpSync(f,join(dest,f));
// public/ is included so the release archive contains the Pages site as well as the toolkit.
if(existsSync("public")) cpSync("public",join(dest,"public"),{recursive:true});
const files=[]; (function walk(d){for(const n of readdirSync(d)){const p=join(d,n);statSync(p).isDirectory()?walk(p):files.push(p);}})(dest);
const sums=files.sort().map(p=>`${createHash("sha256").update(readFileSync(p)).digest("hex")}  ${p.replace(dest+"/","")}`).join("\n");
writeFileSync(join(dest,"SHA256SUMS.txt"),sums+"\n");
try{execSync(`zip -qr ${join(process.cwd(),`Passmark-v${ver}.zip`)} .`,{cwd:dest});}
catch{execSync(`python3 -c "import shutil; shutil.make_archive('${join(process.cwd(),`Passmark-v${ver}`)}','zip','${stage}','${`Passmark-v${ver}`}')"`);}
console.log(`built Passmark-v${ver}.zip (${files.length} files + SHA256SUMS.txt)`); rmSync(stage,{recursive:true,force:true});
