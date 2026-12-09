import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { transpileModule, ModuleKind, ScriptTarget } from "typescript";
import { workspaceIdentity } from "../app/lib/workspace-identity.ts";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const code=transpileModule(read("app/lib/readiness.ts").replace('from "./workspace-identity"','from "./workspace-identity.ts"'),{compilerOptions:{module:ModuleKind.ESNext,target:ScriptTarget.ES2022}}).outputText;
// Resolve the real TypeScript identity helper in a temporary self-contained module.
const identity=transpileModule(read("app/lib/workspace-identity.ts"),{compilerOptions:{module:ModuleKind.ESNext,target:ScriptTarget.ES2022}}).outputText;
const uri="data:text/javascript;base64,"+Buffer.from(identity).toString("base64");
const {expectedPoBranches,inspectPoScope,snapshotState,duplicatesOfActiveBranches}=await import("data:text/javascript;base64,"+Buffer.from(code.replace("./workspace-identity.ts",uri)).toString("base64"));

test("PO configuration distinguishes aliases from actual registered and authorized names",()=>{
  const rows=expectedPoBranches.map(name=>({name,active:1,type:"Store"}));
  const config=[...expectedPoBranches];
  assert.equal(inspectPoScope(rows,config).authorizedCount,19);
  config[0]="Power Build Carltonville";
  const result=inspectPoScope(rows,config);
  assert.equal(result.authorizedCount,18);
  assert.deepEqual(result.unauthorized,["Active Build Carletonville"]);
  assert.equal(workspaceIdentity(config[0]),workspaceIdentity(rows[0].name));
  assert.equal(inspectPoScope([...rows,{name:"Power Build Roodeport",type:"Store",active:1}],config).duplicates.length,1);
  assert.equal(duplicatesOfActiveBranches([...rows,{name:"Power Build Roodeport",type:"Store",active:1}]).length,1);
});
test("PO configuration rejects inactive stores and out-of-scope branches",()=>{
  const rows=expectedPoBranches.map((name,i)=>({name,active:i?1:0,type:"Store"}));
  const result=inspectPoScope(rows,[...expectedPoBranches,"Power Build Kya Sands"]);
  assert.equal(result.authorizedCount,18);
  assert.deepEqual(result.missing,["Active Build Carletonville"]);
  assert.ok(result.extraConfigured.includes("Power Build Kya Sands"));
});
test("snapshot verification never claims successful recovery",()=>{
  assert.equal(snapshotState(100,{size:100}).status,"pass");
  assert.match(snapshotState(100,{size:100}).detail,/restoration are NOT verified/);
  assert.equal(snapshotState(100,null).status,"attention");
  assert.equal(snapshotState(100,{size:99}).status,"attention");
});
test("readiness route is protected, no-store, and explicitly requires live sign-off",()=>{
  const api=read("app/api/system-control-centre/readiness/route.ts");
  assert.match(api,/!member \|\| !canManageAccess\(member\) \|\| !canWrite\(member\)/);
  assert.match(api,/private, no-store/);
  assert.match(api,/approved:false/);
  assert.match(api,/Live spreadsheet reconciliation","unverified"/);
  assert.match(api,/Disaster recovery","unverified"/);
  assert.doesNotMatch(api,/\.run\(\)|INSERT INTO|UPDATE purchase_order_register|DELETE FROM/);
});
test("archiving safeguards: same branch and order identity; uncertain branch prevents deletion",()=>{
  const source=read("GOOGLE-SHEETS-SETUP/PO_V7.gs");
  const context={norm_:value=>String(value||"").trim().toLowerCase().replace(/\s+/g," ")};
  runInNewContext(source,context);
  assert.equal(context.poV7Branch_("Power Build Jackel Creek"),context.poV7Branch_("Power Build Ext 3 / Jackal Creek"));
  assert.equal(context.poV7Key_({branch:"Power Build Carltonville",po_number:"SPO-1"}),context.poV7Key_({branch:"Active Build Carletonville",po_number:"spo-1"}));
  assert.notEqual(context.poV7Key_({branch:"Power Build Chamdor",po_number:"SPO-1"}),context.poV7Key_({branch:"Power Build Mohlakeng",po_number:"SPO-1"}));
  const h={branch:"Power Build Chamdor",po_number:"SPO-1"};
  assert.equal(context.poV72Absent_({keys:new Set([context.poV7Key_(h)]),uncertain:new Set()},h),false);
  assert.equal(context.poV72Absent_({keys:new Set(),uncertain:new Set(["spo-1"])},h),false);
  assert.equal(context.poV72Absent_({keys:new Set(),uncertain:new Set()},h),true);
  assert.match(source,/now-base.missingSince<60000/);
  assert.match(source,/c.absent.length===0&&!!c.data.archive_supported/);
});
test("system snapshot UI does not confuse a recorded snapshot with recovery",()=>{
  const ui=read("app/system-control-centre.tsx");
  assert.match(ui,/data.health.backup.ok \? "Object verified" : "Unverified"/);
  assert.match(ui,/2027 Readiness/);
  assert.match(read("app/api/system-control-centre/route.ts"),/crypto.subtle.digest\("SHA-256", bytes\)/);
});
