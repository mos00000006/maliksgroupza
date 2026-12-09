import { env } from "cloudflare:workers";
import { getHubMember, canAccessWorkspace } from "../access";
import { canViewBranchIntelligence, isPeriod, reportingWindow, southAfricaDate } from "../../lib/branch-intelligence-policy";

const headers={"Cache-Control":"private, no-store"};
type Branch={id:number;name:string;region:string};
type CountRow={branch:string;total:number;secondary?:number};
type PnlRow={branch:string;turnover:number;gross_profit:number;budget:number};
const fail=(error:string,status:number)=>Response.json({error},{status,headers});

async function counts<T>(sql:string, names:string[], start:string,end:string) {
  try {
    if(!names.length) return {ok:true,rows:[] as T[]};
    const {results}=await env.DB.prepare(sql).bind(JSON.stringify(names),start,end).all<T>();
    return {ok:true,rows:results};
  } catch { return {ok:false,rows:[] as T[]}; }
}
export async function GET(req:Request) {
  const member=await getHubMember();
  if(!member||!canViewBranchIntelligence(member.role,member.access_scope))return fail("Full company access is required for Branch Intelligence.",403);
  const url=new URL(req.url), period=url.searchParams.get("period")||"Monthly", today=southAfricaDate();
  if(!isPeriod(period))return fail("Invalid reporting period.",400);
  let range;
  try{range=reportingWindow(period,url.searchParams.get("date")||today,today);}catch{return fail("Select a valid reporting date, no later than today.",400);}
  let all:Branch[];
  try{
    const {results}=await env.DB.prepare("SELECT id,name,region FROM workspaces WHERE active=1 AND type='Store' ORDER BY name").all<Branch>();
    all=results.filter(row=>canAccessWorkspace(member,row.name));
  }catch{return fail("The branch register could not be loaded.",503);}
  const selected=url.searchParams.get("branch")||"all";
  if(selected!=="all"&&!all.some(row=>String(row.id)===selected))return fail("Branch is not available to this account.",403);
  const rows=selected==="all"?all:all.filter(row=>String(row.id)===selected);
  const names=rows.map(row=>row.name);
  if(new Set(names.map(name=>name.trim().toLowerCase())).size!==names.length)return fail("Duplicate branch names require administrator review before reporting.",409);
  // Source queries are scoped server-side to approved branch names. No live ERP credentials or writes.
  const [tasks,checklists,audits,orders,pnl]=await Promise.all([
    counts<CountRow>("SELECT project AS branch,count(*) AS total,sum(CASE WHEN status='Complete' THEN 1 ELSE 0 END) AS secondary FROM tasks WHERE project IN (SELECT value FROM json_each(?)) AND date(created_at,'+2 hours') BETWEEN ? AND ? GROUP BY project",names,range.start,range.end),
    counts<CountRow>("SELECT workspace AS branch,count(*) AS total,coalesce(sum(issues_count),0) AS secondary FROM daily_manager_checklists WHERE workspace IN (SELECT value FROM json_each(?)) AND checklist_date BETWEEN ? AND ? AND trim(coalesce(manager_signoff,''))<>'' GROUP BY workspace",names,range.start,range.end),
    counts<CountRow>("SELECT workspace AS branch,count(*) AS total FROM store_audits WHERE workspace IN (SELECT value FROM json_each(?)) AND audit_date BETWEEN ? AND ? GROUP BY workspace",names,range.start,range.end),
    counts<CountRow>("SELECT branch,count(*) AS total,sum(CASE WHEN archived_at<>'' THEN 1 ELSE 0 END) AS secondary FROM purchase_order_register WHERE branch IN (SELECT value FROM json_each(?)) AND sent_date BETWEEN ? AND ? GROUP BY branch",names,range.start,range.end),
    period==="Monthly"?counts<PnlRow>("SELECT workspace AS branch,turnover,gross_profit,budget_turnover AS budget FROM pnl_reports WHERE workspace IN (SELECT value FROM json_each(?)) AND period BETWEEN ? AND ?",names,range.start.slice(0,7),range.start.slice(0,7)):Promise.resolve({ok:false,rows:[] as PnlRow[]}),
  ]);
  const metric=(source:{ok:boolean;rows:CountRow[]},name:string,secondary=false)=>source.ok?Number(source.rows.find(row=>row.branch===name)?.[secondary?"secondary":"total"]||0):null;
  const data=rows.map(branch=>{
    const report=pnl.rows.find(row=>row.branch===branch.name);
    return {...branch,connection:"not_configured" as const,erp:null, last_sync:null,
      tasks:metric(tasks,branch.name),completed:metric(tasks,branch.name,true),
      checklists:metric(checklists,branch.name),issues:metric(checklists,branch.name,true),audits:metric(audits,branch.name),orders:metric(orders,branch.name),archived:metric(orders,branch.name,true),
      captured_pnl:report&&[report.turnover,report.gross_profit,report.budget].every(x=>typeof x==="number"&&Number.isFinite(x))?{turnover:report.turnover,gross_profit:report.gross_profit,budget:report.budget}:null};
  });
  return Response.json({period,range,branches:all,rows:data,checked_at:new Date().toISOString(),sources:{tasks:tasks.ok,checklists:checklists.ok,audits:audits.ok,orders:orders.ok,pnl:period==="Monthly"?pnl.ok:null},trading:{connected:0,turnover:null,gross_profit:null,margin:null,target:null}},{headers});
}
