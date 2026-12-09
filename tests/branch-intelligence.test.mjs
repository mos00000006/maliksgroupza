import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {canViewBranchIntelligence,reportingWindow,southAfricaDate,safeCsvCell,validDate} from "../app/lib/branch-intelligence-policy.ts";
test("Branch Intelligence requires explicit Full company access and a permitted role",()=>{
 for(const role of ["Owner / Admin","Developer / Technical Admin","Executive / EXCO"]){
  assert.equal(canViewBranchIntelligence(role,"Full company"),true);
  for(const scope of ["Assigned workspace","Selected workspaces","Read only",""]) assert.equal(canViewBranchIntelligence(role,scope),false,role+" "+scope);
 }
 for(const role of ["Operations Manager","Regional Manager","Store Manager","Buyer","Sales / Tills","Human Resource (HR)","Branch Stock Orders","Viewer","Read only","Member / Contributor","Department Manager",""]) for(const scope of ["Full company","Assigned workspace","Selected workspaces","Read only",""]) assert.equal(canViewBranchIntelligence(role,scope),false,role+" "+scope);
});
test("reporting windows use SAST, Monday weeks and never extend past today",()=>{
 assert.equal(southAfricaDate(new Date("2026-12-08T22:30:00Z")),"2026-12-09");
 assert.deepEqual(reportingWindow("Weekly","2026-12-09","2026-12-09"),{start:"2026-12-07",end:"2026-12-09",periodEnd:"2026-12-13",today:"2026-12-09"});
 assert.equal(reportingWindow("Monthly","2024-02-10","2026-12-09").end,"2024-02-29");
 assert.equal(reportingWindow("Yearly","2026-03-04","2026-12-09").end,"2026-12-09");
 assert.equal(validDate("2026-02-30"),false);
 assert.throws(()=>reportingWindow("Daily","2026-12-10","2026-12-09"));
});
test("branch CSV prevents spreadsheet formula injection",()=>{
 assert.equal(safeCsvCell("=1+1"),"\"'=1+1\"");
 assert.equal(safeCsvCell("a,b"),"\"a,b\"");
});
test("branch API is authenticated, branch-scoped and cannot write transactions",()=>{
 const code=readFileSync(new URL("../app/api/branch-intelligence/route.ts",import.meta.url),"utf8");
 assert.match(code,/getHubMember\(\)/);assert.match(code,/canViewBranchIntelligence\(member.role,member.access_scope\)/);assert.match(code,/Full company access is required for Branch Intelligence/);assert.match(code,/canAccessWorkspace\(member,row.name\)/);assert.match(code,/Branch is not available to this account/);assert.match(code,/active=1 AND type='Store'/);
 assert.match(code,/private, no-store/);assert.match(code,/trading:\{connected:0,turnover:null/);
 assert.doesNotMatch(code,/export async function (POST|PATCH|PUT|DELETE)|INSERT INTO|UPDATE purchase_order_register|DELETE FROM/);
});
test("navigation is installed without reviving hidden legacy buttons",()=>{
 const page=readFileSync(new URL("../app/page.tsx",import.meta.url),"utf8");
 assert.match(page,/case "Branch Intelligence"/);assert.match(page,/<BranchIntelligence \/>/);
 assert.match(page,/canViewBranchIntelligence\(user.role \|\| "", user.access_scope \|\| ""\)/);
 assert.equal((page.match(/canViewBranchIntelligence\(currentUser.role \|\| "", currentUser.access_scope \|\| ""\)/g)||[]).length,2);
 const preview=readFileSync(new URL("../app/api/system-control-centre/route.ts",import.meta.url),"utf8");assert.match(preview,/canViewBranchIntelligence\(member.role, member.access_scope\)/);
 assert.match(page,/Stock Orders" && !branchStockOnlyAccess/);assert.match(page,/Buyer Workspace" && !buyerOnlyAccess/);
});
