import { env } from "cloudflare:workers";
import { getHubMember } from "../../access";
import { canManageCatalogue } from "../shared";
export async function GET(){
 const member=await getHubMember({allowBuyerAccess:true});
 const headers={"Cache-Control":"private, no-store"};
 if(!member||!canManageCatalogue(member.email))return Response.json({error:"Catalogue administrator access required."},{status:403,headers});
 try{
  const {results}=await env.DB.prepare("SELECT status,count(*) AS total FROM catalogue_import_20261209 GROUP BY status").all<{status:string;total:number}>();
  const count=(status:string)=>Number(results.find(row=>row.status===status)?.total||0);
  return Response.json({total:results.reduce((sum,row)=>sum+Number(row.total),0),added:count("added"),skipped:count("existing_code")+count("existing_name")+count("duplicate_source_name"),existing_code:count("existing_code"),existing_name:count("existing_name"),duplicate_source_name:count("duplicate_source_name"),non_product:count("non_product"),pending:count("pending")},{headers});
 }catch{return Response.json({error:"Import summary is not available yet."},{status:503,headers});}
}
