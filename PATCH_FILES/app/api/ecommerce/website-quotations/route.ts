import { env } from "cloudflare:workers";
import { getHubMember } from "../../access";
import { canAccessEcommerceControl } from "../shared";
import { cleanInput, readLimitedJson, saveQuotation, noCache } from "../website-quotation-shared";
const reply = (data: unknown, status=200) => Response.json(data,{status,headers:noCache});
async function authorised() { const member=await getHubMember({allowBuyerAccess:true,allowStockOrdersAccess:true}); return canAccessEcommerceControl(member)?member:null; }
export async function GET(req: Request) {
  if (!await authorised()) return reply({error:"Access denied."},403);
  const url=new URL(req.url); const page=Math.min(10000,Math.max(1,parseInt(url.searchParams.get("page")||"1",10)||1));
  const q=(url.searchParams.get("q")||"").trim().slice(0,100); const term=`%${q}%`;
  try {
    const where=q?"WHERE reference LIKE ? OR prepared_reference LIKE ? OR customer_name LIKE ? OR requested_branch LIKE ?":"";
    const args=q?[term,term,term,term]:[];
    const count=await env.DB.prepare(`SELECT COUNT(*) AS total FROM website_quotations ${where}`).bind(...args).first<{total:number}>();
    const rows=await env.DB.prepare(`SELECT id,reference,prepared_reference,source,customer_name,customer_phone,requested_branch,fulfilment,delivery_address,required_date,materials,notes,status,created_at FROM website_quotations ${where} ORDER BY id DESC LIMIT 25 OFFSET ?`).bind(...args,(page-1)*25).all<Record<string,unknown>>();
    return reply({rows:rows.results,total:Number(count?.total||0),page});
  } catch { return reply({error:"Quotation inbox unavailable. Confirm that the Phase 21 migration is applied."},503); }
}
export async function POST(req: Request) {
  const member=await authorised(); if (!member) return reply({error:"Access denied."},403);
  if (req.headers.get("origin") !== new URL(req.url).origin) return reply({error:"Invalid origin."},403);
  let input; try { input=cleanInput(await readLimitedJson(req)); } catch(e) { return reply({error:e instanceof Error?e.message:"Invalid request."},400); }
  try { const result=await saveQuotation(input,"Manual",member.email); return result.conflict?reply({error:"This request key was already used for different details."},409):reply({ok:true,reference:result.reference},201); }
  catch { return reply({error:"Unable to save. Retry without changing the request."},503); }
}
