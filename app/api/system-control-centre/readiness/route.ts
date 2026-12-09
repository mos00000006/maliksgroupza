import { env } from "cloudflare:workers";
import { canManageAccess, canWrite, getHubMember } from "../../access";
import { duplicatesOfActiveBranches, inspectPoScope, snapshotState, type BranchRow, type ReadinessCheck } from "../../../lib/readiness";
import { workspaceIdentity } from "../../../lib/workspace-identity";

const status = (name:string, result:ReadinessCheck["status"], detail:string):ReadinessCheck => ({name,status:result,detail});
async function safe(name:string, probe:()=>Promise<ReadinessCheck>):Promise<ReadinessCheck> {
  try { return await probe(); }
  catch { return status(name,"unverified","Source could not be checked. Do not treat this as a pass."); }
}
const headers = {"Cache-Control":"private, no-store"};
export async function GET() {
  const member = await getHubMember();
  if (!member || !canManageAccess(member) || !canWrite(member)) return Response.json({error:"Administrator access required."},{status:403,headers});
  const config = env as unknown as {PO_SHEETS_SYNC_TOKEN?:string;PO_SHEETS_BRANCHES?:string};
  const configured = [...new Set((config.PO_SHEETS_BRANCHES || "").split(",").map(value=>value.trim()).filter(Boolean))];
  const tokenConfigured = (config.PO_SHEETS_SYNC_TOKEN || "").length >= 32;
  const branches = async () => (await env.DB.prepare("SELECT name,type,active FROM workspaces ORDER BY name").all<BranchRow>()).results;
  const checks = await Promise.all([
    safe("Database", async () => {
      const row = await env.DB.prepare("SELECT 1 AS ok").first<{ok:number}>();
      return status("Database",row?.ok===1?"pass":"attention",row?.ok===1?"D1 read succeeded.":"D1 read failed.");
    }),
    safe("File storage",async () => { await env.BUCKET.list({limit:1}); return status("File storage","pass","R2 listing succeeded; individual files have not all been checked."); }),
    safe("Branch master",async () => {
      const rows=await branches(), active=rows.filter(row=>Number(row.active)===1&&row.type==="Store"), duplicates=duplicatesOfActiveBranches(rows);
      const missing=inspectPoScope(rows,configured).missing;
      return status("Branch master",duplicates.length||missing.length?"attention":"pass",active.length+" active store records; "+(duplicates.length?"Duplicate identities: "+duplicates.map(names=>names.join(" / ")).join("; ")+". ":"No duplicate active store identities. ")+(missing.length?"Expected PO branches missing: "+missing.join(", "):"All 19 expected PO identities are registered.")+" This is not verification of the full physical store estate.");
    }),
    safe("PO sync configuration",async () => {
      const s=inspectPoScope(await branches(),configured);
      return status("PO sync configuration",tokenConfigured&&s.authorizedCount===19&&!s.extraConfigured.length?"pass":"attention",s.authorizedCount+"/19 expected branches match the configured actual names. "+(!tokenConfigured?"Sync credential not configured. ":"")+(s.missing.length?"Missing: "+s.missing.join(", ")+". ":"")+(s.duplicates.length?"Ambiguous: "+s.duplicates.join(", ")+". ":"")+(s.unauthorized.length?"Outside scope: "+s.unauthorized.join(", ")+". ":"")+(s.extraConfigured.length?"Unexpected configured names: "+s.extraConfigured.join(", ")+". ":"")+"This checks configuration, not live spreadsheet synchronization.");
    }),
    safe("PO register",async () => {
      const result=await env.DB.prepare("SELECT count(*) AS total, COALESCE(sum(CASE WHEN archived_at='' THEN 1 ELSE 0 END),0) AS active, COALESCE(sum(CASE WHEN archived_at<>'' THEN 1 ELSE 0 END),0) AS archived FROM purchase_order_register").first<{total:number;active:number;archived:number}>();
      if(!result)throw Error("No result");
      const audit=await env.DB.prepare("SELECT max(changed_at) AS last_write FROM purchase_order_register_audit WHERE actor=?").bind("po-sheets-sync@service.invalid").first<{last_write:string|null}>();
      return status("PO register","pass",result.active+" active / "+result.archived+" archived orders. Last recorded Sheets service change: "+(audit?.last_write||"none recorded")+". No-change sync runs are not observable here.");
    }),
    safe("PO order branch integrity",async () => {
      const rows=await branches(), registered=new Set(rows.filter(row=>Number(row.active)===1&&row.type==="Store").map(row=>row.name.trim().toLowerCase()));
      const {results}=await env.DB.prepare("SELECT branch,count(*) AS total FROM purchase_order_register WHERE archived_at='' GROUP BY branch").all<{branch:string;total:number}>();
      const bad=results.filter(row=>!registered.has(row.branch.trim().toLowerCase())||workspaceIdentity(row.branch)==="power build kya sands");
      return status("PO order branch integrity",bad.length?"attention":"pass",bad.length?"Review active orders under retired or unregistered branch names: "+bad.map(row=>row.branch+" ("+row.total+")").join(", ")+". No records changed.":"Active PO records match registered active stores (excluding Kya Sands).");
    }),
    safe("Access assignments",async () => {
      const names=new Set((await branches()).filter(row=>Number(row.active)===1).map(row=>row.name));
      const {results}=await env.DB.prepare("SELECT role,department,access_scope,workspace_access FROM team_members WHERE active=1").all<{role:string;department:string;access_scope:string;workspace_access:string}>();
      let invalid=0,unapprovedFull=0;
      for(const row of results){
        if(["Owner / Admin","Developer / Technical Admin"].includes(row.role)||(row.role==="Executive / EXCO"&&row.access_scope==="Full company"))continue;
        if(row.access_scope==="Full company")unapprovedFull++;
        if(row.role==="Buyer")continue;
        let selected:string[]=[];
        try{const v=JSON.parse(row.workspace_access||"[]");if(!Array.isArray(v)||v.some(x=>typeof x!=="string"))throw Error("Invalid");selected=v;}catch{invalid++;continue;}
        const effective=selected.length?selected:[row.department].filter(Boolean);
        if(!effective.length||effective.some(name=>!names.has(name))||(row.access_scope==="Assigned workspace"&&effective.length!==1))invalid++;
      }
      return status("Access assignments",invalid||unapprovedFull?"attention":"pass",invalid+" active accounts have invalid/ambiguous workspace assignments; "+unapprovedFull+" have unexpected full-company scope. Review User Access. This is a static policy check, not an impersonation test.");
    }),
    safe("Recorded system errors",async () => {
      const row=await env.DB.prepare("SELECT count(*) AS total FROM system_error_log WHERE resolved_at='' OR resolved_at IS NULL").first<{total:number}>();
      if(!row)throw Error("No result");
      return status("Recorded system errors",row.total?"attention":"pass",row.total+" unresolved recorded errors. Logs are not comprehensive proof that every module works.");
    }),
    safe("Latest snapshot object",async () => {
      const row=await env.DB.prepare("SELECT object_key,size_bytes FROM system_backup_snapshots ORDER BY id DESC LIMIT 1").first<{object_key:string;size_bytes:number}>();
      if(!row)return status("Latest snapshot object","attention","No in-Hub snapshot registered. Create a restricted snapshot and arrange full disaster recovery.");
      return snapshotState(Number(row.size_bytes),await env.BUCKET.head(row.object_key));
    }),
  ]);
  checks.push(status("Live spreadsheet reconciliation","unverified","Compare all 19 branches, additions, changes, partial receipts, deletions and re-entry against the current Apps Script and Google Sheet."));
  checks.push(status("Disaster recovery","unverified","Full encrypted D1 export, uploaded-file copy and isolated recovery drill must be completed and signed off."));
  checks.push(status("Operational acceptance","unverified","Verify branch-specific users, real reports, printing, mobile devices, receiving, dispatch, and POS/financial reconciliation before 2027 sign-off."));
  return Response.json({checked_at:new Date().toISOString(),checks,approved:false},{headers});
}
