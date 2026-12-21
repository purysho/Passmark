// Builds the one-click OS bundles: Passmark-Windows.zip, Passmark-macOS.tar.gz, Passmark-Linux.tar.gz
// plus the release-level SHA256SUMS.txt that sits next to the downloads.
// Same allowlist as package.mjs; each bundle extracts to a single "Passmark/" folder with a launcher
// and START-HERE.txt at its root. Run after `npm run package` (the release zip is checksummed too).
import {readFileSync,writeFileSync,copyFileSync,rmSync,mkdtempSync,cpSync,existsSync} from "node:fs";
import {createHash} from "node:crypto"; import {join} from "node:path"; import {tmpdir} from "node:os";
import {execFileSync} from "node:child_process";
const pkg=JSON.parse(readFileSync("package.json","utf8")); const ver=pkg.version;
const stage=mkdtempSync(join(tmpdir(),"passmark-os-"));
const allow=["workflows","shared","fixtures","tests","scripts","deploy","docs",".github","public"];
const rootFiles=[".gitignore","CHANGELOG.md","HANDOFF.md","LICENSE","README.md","ROADMAP.md","SECURITY.md","THIRD_PARTY_NOTICES.md","package.json","package-lock.json"];
const targets=[
  {key:"win",launcher:"deploy/launchers/windows/Start-Passmark.cmd"},
  {key:"mac",launcher:"deploy/launchers/macos/Start-Passmark.command"},
  {key:"linux",launcher:"deploy/launchers/linux/start-passmark.sh"},
];
for(const t of targets){
  const dest=join(stage,t.key,"Passmark");
  for(const d of allow) if(existsSync(d)) cpSync(d,join(dest,d),{recursive:true});
  for(const f of rootFiles) if(existsSync(f)) copyFileSync(f,join(dest,f));
  copyFileSync(t.launcher,join(dest,t.launcher.split("/").pop()));
  writeFileSync(join(dest,"START-HERE.txt"),readFileSync("deploy/launchers/START-HERE.txt","utf8").replaceAll("{{VERSION}}",ver));
}
const PY = [
"import sys, os, io, zipfile, tarfile",
"ver, stage, out = sys.argv[1:4]",
"MTIME = 1766275200  # 2026-12-21T00:00:00Z, fixed for reproducible archives",
"EXEC = {'Start-Passmark.command', 'start-passmark.sh', 'init-env.sh'}",
"def files(root):",
"    for base, dirs, names in os.walk(root):",
"        dirs.sort(); names.sort()",
"        for n in names:",
"            p = os.path.join(base, n)",
"            yield p, os.path.relpath(p, root).replace(os.sep, '/')",
"with zipfile.ZipFile(os.path.join(out, 'Passmark-Windows.zip'), 'w', zipfile.ZIP_DEFLATED) as z:",
"    for p, rel in files(os.path.join(stage, 'win')):",
"        zi = zipfile.ZipInfo(rel, date_time=(2026, 12, 21, 0, 0, 0))",
"        zi.compress_type = zipfile.ZIP_DEFLATED",
"        zi.external_attr = (0o644 & 0xFFFF) << 16",
"        zi.flag_bits |= 0x800",
"        z.writestr(zi, open(p, 'rb').read())",
"for key, name in (('mac', 'Passmark-macOS.tar.gz'), ('linux', 'Passmark-Linux.tar.gz')):",
"    root = os.path.join(stage, key)",
"    rels = [rel for _, rel in files(root)]",
"    dirs = set()",
"    for rel in rels:",
"        d = os.path.dirname(rel)",
"        while d and d not in dirs:",
"            dirs.add(d); d = os.path.dirname(d)",
"    with tarfile.open(os.path.join(out, name), 'w:gz', format=tarfile.PAX_FORMAT) as t:",
"        for d in sorted(dirs):",
"            ti = tarfile.TarInfo(d); ti.type = tarfile.DIRTYPE; ti.mode = 0o755; ti.mtime = MTIME",
"            t.addfile(ti)",
"        for p, rel in files(root):",
"            data = open(p, 'rb').read()",
"            ti = tarfile.TarInfo(rel); ti.size = len(data); ti.mtime = MTIME",
"            ti.mode = 0o755 if os.path.basename(rel) in EXEC else 0o644",
"            t.addfile(ti, io.BytesIO(data))",
"print('archived', ver, sum(1 for _ in files(os.path.join(stage, 'win'))), 'files per bundle')",
].join("\n");
execFileSync("python3",["-c",PY,ver,stage,process.cwd()],{stdio:"inherit"});
const assets=[`Passmark-v${ver}.zip`,"Passmark-Windows.zip","Passmark-macOS.tar.gz","Passmark-Linux.tar.gz"];
for(const a of assets) if(!existsSync(a)) throw new Error(`missing ${a} — run npm run package first`);
writeFileSync("SHA256SUMS.txt",assets.map(a=>`${createHash("sha256").update(readFileSync(a)).digest("hex")}  ${a}`).join("\n")+"\n");
rmSync(stage,{recursive:true,force:true});
console.log(`built Passmark-Windows.zip, Passmark-macOS.tar.gz, Passmark-Linux.tar.gz + SHA256SUMS.txt (Passmark v${ver})`);
