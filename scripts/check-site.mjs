// Guards GitHub Pages project-site hosting (https://<user>.github.io/Passmark/).
// Fails if any local href/src/import is root-absolute ("/x") or points at a missing file.
import {readFileSync,readdirSync,existsSync} from "node:fs"; import {join,dirname,resolve,relative} from "node:path";
const root="public"; let fail=0; const bad=m=>{console.error("FAIL",m);fail++};
const files=readdirSync(root).filter(f=>/\.(html|js|mjs|css)$/.test(f));
for(const f of files){
  const src=readFileSync(join(root,f),"utf8");
  const refs=[];
  if(f.endsWith(".html")||f.endsWith(".css")){
    for(const m of src.matchAll(/(?:href|src)\s*=\s*["']([^"']+)["']/g)) refs.push(m[1]);
    for(const m of src.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) refs.push(m[1]);
  }
  if(/\.(js|mjs)$/.test(f)) for(const m of src.matchAll(/(?:from|import)\s*["']([^"']+)["']/g)) refs.push(m[1]);
  for(const r of refs){
    if(/^(https?:|mailto:|tel:|data:|#)/.test(r)||r==="") continue;
    if(r.startsWith("/")){ bad(`${f}: root-absolute reference "${r}" breaks on /Passmark/ subpath — use a relative path`); continue; }
    const target=resolve(root,dirname(f),r.split(/[?#]/)[0]);
    if(!existsSync(target)) bad(`${f}: missing reference "${r}"`);
  }
}
// The site imports copies of the shared logic; they must be byte-identical to the tested source.
for(const f of ["core.mjs","workflows.mjs","ops.mjs"]){
  if(!existsSync(join(root,f))) bad(`public/${f} missing (copy of shared/code/${f})`);
  else if(readFileSync(`shared/code/${f}`,"utf8")!==readFileSync(join(root,f),"utf8")) bad(`public/${f} is out of sync with shared/code/${f} — re-copy it`);
}
console.log(fail?`${fail} site reference problem(s)`:`✓ check-site: ${files.length} files, all references relative and present — Pages /Passmark/ subpath safe`);
process.exit(fail?1:0);
