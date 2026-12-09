import { env } from "cloudflare:workers";
import { getHubMember, canManageAccess, canWrite } from "../../access";
import { canViewBranchIntelligence } from "../../../lib/branch-intelligence-policy";
import { limitedJson, newBranchToken, sha256Hex, validSourceId } from "../../../lib/touch365-contract";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const intakeEnabled=()=> (env as unknown as {TOUCH365_SYNC_ENABLED?:string}).TOUCH365_SYNC_ENABLED==="true";
export async function GET(){
 const member=await getHubMember();
 if(!member||!canViewBranchIntelligence(member.role,member.access_scope))return reply({error:"Full company access required."},403);
 try{
  const {results}=await env.DB.prepare(`SELECT w.id,w.name,c.source_id,c.enabled,c.updated_at,
   (SELECT max(s.received_at) FROM bi_touch365_daily_stage s WHERE s.branch_id=w.id) AS last_received,
   (SELECT count(DISTINCT s.trading_date) FROM bi_touch365_daily_stage s WHERE s.branch_id=w.id) AS staged_days
   FROM workspaces w LEFT JOIN bi_touch365_connections c ON c.branch_id=w.id WHERE w.active=1 AND w.type='Store' ORDER BY w.name`).all();
  return reply({branches:results,intake_enabled:intakeEnabled(),can_manage:canManageAccess(member)&&canWrite(member)});
 }catch{return reply({error:"Connection register unavailable. Confirm the Touch365 staging migration."},503);}
}
export async function POST(req:Request){
 const member=await getHubMember();
 if(!member||!canViewBranchIntelligence(member.role,member.access_scope)||!canManageAccess(member)||!canWrite(member))return reply({error:"Full company administrator access required."},403);
 if(req.headers.get("Origin")!==new URL(req.url).origin)return reply({error:"Invalid request origin."},403);
 let input:Record<string,unknown>;
 try{const raw=await limitedJson(req,4096);if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("Invalid");input=raw as Record<string,unknown>;}catch{return reply({error:"Invalid connection request."},400);}
 const id=input.branch_id,action=input.action;
 if(typeof id!=="number"||!Number.isSafeInteger(id)||id<1||!["register","rotate","revoke"].includes(String(action)))return reply({error:"Invalid branch or action."},400);
 try{
  const branch=await env.DB.prepare("SELECT id FROM workspaces WHERE id=? AND active=1 AND type='Store'").bind(id).first();
  if(!branch)return reply({error:"Active retail store required."},404);
  const current=await env.DB.prepare("SELECT source_id,enabled,token_hash FROM bi_touch365_connections WHERE branch_id=?").bind(id).first<{source_id:string;enabled:number;token_hash:string}>();
  const now=new Date().toISOString();
  if(action==="register"){
   if(current)return reply({error:"Branch already registered. Rotate or revoke its credential."},409);
   if(!validSourceId(input.source_id))return reply({error:"Enter the confirmed Touch365 source ID."},400);
   const token=newBranchToken(),hash=await sha256Hex(token);
   // Audit is atomic with credential creation.
   await env.DB.batch([
    env.DB.prepare("INSERT INTO bi_touch365_connections(branch_id,source_id,token_hash,enabled,updated_by,updated_at) VALUES (?,?,?,1,?,?)").bind(id,input.source_id,hash,member.email,now),
    env.DB.prepare("INSERT INTO bi_touch365_connection_audit(branch_id,action,actor,changed_at) VALUES (?,'register',?,?)").bind(id,member.email,now),
   ]);
   return reply({ok:true,credential:id+"."+token},201);
  }
  if(!current)return reply({error:"Connection is not registered."},404);
  const token=action==="rotate"?newBranchToken():null;
  // A revoked credential remains invalid, even if rotation follows.
  const hash=token?await sha256Hex(token):await sha256Hex(newBranchToken());
  const results=await env.DB.batch([
   env.DB.prepare("UPDATE bi_touch365_connections SET token_hash=?,enabled=?,updated_by=?,updated_at=? WHERE branch_id=? AND token_hash=?").bind(hash,token?1:0,member.email,now,id,current.token_hash),
   env.DB.prepare("INSERT INTO bi_touch365_connection_audit(branch_id,action,actor,changed_at) SELECT ?,?,?,? WHERE EXISTS (SELECT 1 FROM bi_touch365_connections WHERE branch_id=? AND token_hash=?)").bind(id,action,member.email,now,id,hash),
  ]);
  if(results[0].meta.changes!==1)return reply({error:"Another administrator changed this connection. Refresh."},409);
  return reply(token?{ok:true,credential:id+"."+token}:{ok:true});
 }catch(e){if(/unique constraint/i.test(String(e)))return reply({error:"Source ID or branch is already registered."},409);return reply({error:"Connection change failed. Refresh before retrying."},503);}
}
