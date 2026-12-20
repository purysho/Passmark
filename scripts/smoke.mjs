// Smoke: validate + unit logic against fixture files. Exit 1 on any mismatch.
import {readFileSync} from "node:fs"; import {validateAssessments,progressReport,parentDrafts} from "../shared/code/core.mjs";
const fx=id=>JSON.parse(readFileSync(`fixtures/synthetic/${id}.json`,"utf8"));
const ex=id=>JSON.parse(readFileSync(`fixtures/expected/${id}.json`,"utf8"));
const r05=validateAssessments(fx("R05").rows); const want=ex("R05");
if(r05.valid.length!==want.valid) throw new Error(`R05 valid ${r05.valid.length}!=${want.valid}`);
const r06=progressReport(validateAssessments(fx("R06").rows).valid);
if(r06.deltas[0]?.deltaPercentagePoints!==ex("R06").deltas[0].deltaPercentagePoints) throw new Error("R06 delta mismatch");
const r04=parentDrafts(fx("R04").observations,fx("R04").locale);
if(r04.drafts.length!==ex("R04").drafts) throw new Error("R04 draft count mismatch");
console.log("✓ smoke: R05→R06→R04 fixtures match expected semantically");
