import { limitedJson, parseBranchToken, sha256Hex, validateTouch365Report } from "./touch365-contract";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
// A token is scoped to one branch, and the source identity is separately checked.
// This endpoint deliberately has no read/list capability and no ERP write access.
export async function receiveTouch365Report(req:Request,db:D1Database,enabled:boolean){
  if(req.method!=="POST")return reply({error:"Method not allowed."},405);
  if(!enabled)return reply({error:"Touch365 intake is not enabled."},503);
  if(new URL(req.url).protocol!=="https:")return reply({error:"HTTPS required."},400);
  const credentials=parseBranchToken(req.headers.get("Authorization"));
  if(!credentials)return reply({error:"Invalid connector credential."},401);
  try{
    const hash=await sha256Hex(credentials.token);
    const connection=await db.prepare("SELECT c.source_id FROM bi_touch365_connections c JOIN workspaces w ON w.id=c.branch_id WHERE c.branch_id=? AND c.token_hash=? AND c.enabled=1 AND w.active=1 AND w.type='Store'").bind(credentials.branchId,hash).first<{source_id:string}>();
    if(!connection)return reply({error:"Invalid connector credential."},401);
    let report;
    try{report=validateTouch365Report(await limitedJson(req));}catch{return reply({error:"Invalid daily report or request body."},400);}
    if(report.source_id!==connection.source_id)return reply({error:"Source identity does not match this branch."},403);
    const digest=await sha256Hex(JSON.stringify(report)),received=new Date().toISOString();
    // Recheck the enabled credential and active workspace inside the atomic insert.
    // Replay of the same version is safe; conflicting content cannot overwrite history.
    const saved=await db.prepare(`INSERT INTO bi_touch365_daily_stage(branch_id,trading_date,source_as_of,turnover_ex_vat_cents,cost_of_sales_cents,invoice_count,payload_hash,received_at)
      SELECT c.branch_id,?,?,?,?,?,?,? FROM bi_touch365_connections c JOIN workspaces w ON w.id=c.branch_id
      WHERE c.branch_id=? AND c.token_hash=? AND c.source_id=? COLLATE BINARY AND c.enabled=1 AND w.active=1 AND w.type='Store'
      ON CONFLICT(branch_id,trading_date,source_as_of) DO NOTHING`).bind(report.trading_date,report.source_as_of,report.turnover_ex_vat_cents,report.cost_of_sales_cents,report.invoice_count,digest,received,credentials.branchId,hash,report.source_id).run();
    if(saved.meta.changes===1)return reply({ok:true,staged:true,reconciled:false},201);
    const existing=await db.prepare(`SELECT s.payload_hash FROM bi_touch365_daily_stage s JOIN bi_touch365_connections c ON c.branch_id=s.branch_id JOIN workspaces w ON w.id=c.branch_id
      WHERE s.branch_id=? AND s.trading_date=? AND s.source_as_of=? AND c.token_hash=? AND c.enabled=1 AND w.active=1 AND w.type='Store'`).bind(credentials.branchId,report.trading_date,report.source_as_of,hash).first<{payload_hash:string}>();
    if(existing?.payload_hash===digest)return reply({ok:true,staged:true,duplicate:true,reconciled:false});
    return reply({error:"Report version conflict or connector revoked."},409);
  }catch{return reply({error:"Touch365 report could not be staged. Retry safely."},503);}
}
