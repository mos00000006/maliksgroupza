import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {validateTouch365Report,parseBranchToken,newBranchToken,sha256Hex,limitedJson} from "../app/lib/touch365-contract.ts";
const now=Date.parse("2026-12-09T12:00:00.000Z");
const report={version:1,source_id:"PILOT-01",trading_date:"2026-12-09",source_as_of:"2026-12-09T11:00:00.000Z",turnover_ex_vat_cents:100000,cost_of_sales_cents:80000,invoice_count:10};
test("Touch365 daily summary validates exact fields and integer cents",()=>{
 assert.deepEqual(validateTouch365Report(report,now),report);
 for(const patch of [{branch_id:1},{turnover_ex_vat_cents:1.25},{cost_of_sales_cents:"100"},{invoice_count:-1},{trading_date:"2026-12-10"},{trading_date:"2026-02-30"},{source_as_of:"2026-12-09T13:00:00.000Z"},{source_id:""},{version:2}])assert.throws(()=>validateTouch365Report({...report,...patch},now));
});
test("branch credentials are unique 256-bit values and strictly parsed",async()=>{
 const a=newBranchToken(),b=newBranchToken();assert.notEqual(a,b);assert.equal(a.length,64);assert.equal((await sha256Hex(a)).length,64);
 assert.deepEqual(parseBranchToken("Bearer 12."+a),{branchId:12,token:a});assert.equal(parseBranchToken("Bearer "+a),null);assert.equal(parseBranchToken("Bearer 0."+a),null);
});
test("intake bounds streaming JSON bodies",async()=>{
 const request=body=>new Request("https://example.invalid",{method:"POST",headers:{"Content-Type":"application/json"},body});
 assert.deepEqual(await limitedJson(request('{"ok":true}')),{ok:true});await assert.rejects(()=>limitedJson(request(JSON.stringify({x:"a".repeat(100)})),30));
});
test("staging schema and guarded insert preserve branch isolation, replay history and revocation",()=>{
 const db=new DatabaseSync(":memory:");
 db.exec("CREATE TABLE workspaces(id INTEGER PRIMARY KEY,name TEXT,active INTEGER,type TEXT); INSERT INTO workspaces VALUES(1,'A',1,'Store'),(2,'B',1,'Store');");
 db.exec(readFileSync(new URL("../drizzle/0082_touch365_reporting_stage.sql",import.meta.url),"utf8"));
 const token="a".repeat(64),digest="b".repeat(64);
 db.prepare("INSERT INTO bi_touch365_connections VALUES(?,?,?,1,'owner','now')").run(1,"PILOT-01",token);
 const source=readFileSync(new URL("../app/lib/touch365-intake.ts",import.meta.url),"utf8");
 const sql=source.match(/`INSERT INTO bi_touch365_daily_stage[\s\S]*?DO NOTHING`/)[0].slice(1,-1);
 const insert=db.prepare(sql);const args=[report.trading_date,report.source_as_of,100000,80000,10,digest,"now",1,token,"PILOT-01"];
 assert.equal(Number(insert.run(...args).changes),1);assert.equal(Number(insert.run(...args).changes),0);
 const wrong=[...args];wrong[7]=2;assert.equal(Number(insert.run(...wrong).changes),0);
 const altered=[...args];altered[2]=99;assert.equal(Number(insert.run(...altered).changes),0);assert.equal(db.prepare("SELECT turnover_ex_vat_cents FROM bi_touch365_daily_stage").get().turnover_ex_vat_cents,100000);
 db.exec("UPDATE bi_touch365_connections SET enabled=0");const later=[...args];later[1]="2026-12-09T11:30:00.000Z";assert.equal(Number(insert.run(...later).changes),0);db.close();
});
test("intake is narrowly routed and disabled by default; management operations remain Full company admin only",()=>{
 const worker=readFileSync(new URL("../worker/index.ts",import.meta.url),"utf8"),route=readFileSync(new URL("../app/api/branch-intelligence/connections/route.ts",import.meta.url),"utf8"),intake=readFileSync(new URL("../app/lib/touch365-intake.ts",import.meta.url),"utf8");
 assert.match(worker,/url.pathname === "\/api\/branch-intelligence\/touch365\/intake"/);assert.match(worker,/env.TOUCH365_SYNC_ENABLED === "true"/);
 assert.match(intake,/if\(!enabled\)/);assert.match(intake,/req.method!=="POST"/);assert.match(intake,/protocol!=="https:"/);
 assert.match(route,/!canViewBranchIntelligence\(member.role,member.access_scope\)\|\|!canManageAccess\(member\)\|\|!canWrite\(member\)/);assert.match(route,/req.headers.get\("Origin"\)!==new URL\(req.url\).origin/);
 assert.match(route,/private, no-store/);assert.doesNotMatch(route,/SELECT w.id,w.name,c.source_id,c.enabled,c.token_hash/);
});
