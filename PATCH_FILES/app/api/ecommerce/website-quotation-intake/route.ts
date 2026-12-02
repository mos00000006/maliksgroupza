import { env } from "cloudflare:workers";
import { allowedOrigins, cleanInput, readLimitedJson, saveQuotation, noCache } from "../website-quotation-shared";
function headers(req:Request) { const origin=req.headers.get("origin")||""; return {...noCache,"Vary":"Origin",...(allowedOrigins.has(origin)?{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type"}:{})}; }
const reply=(req:Request,data:unknown,status=200)=>Response.json(data,{status,headers:headers(req)});
export function OPTIONS(req:Request) { return new Response(null,{status:allowedOrigins.has(req.headers.get("origin")||"")?204:403,headers:headers(req)}); }
export async function POST(req:Request) {
  const origin=req.headers.get("origin")||""; if (!allowedOrigins.has(origin)) return reply(req,{error:"Invalid origin."},403);
  const secret=(env as unknown as { WEBSITE_QUOTE_TURNSTILE_SECRET?:string }).WEBSITE_QUOTE_TURNSTILE_SECRET;
  if (!secret) return reply(req,{error:"Online submission is not enabled. Use email instead."},503);
  let raw:unknown; let input; try {raw=await readLimitedJson(req);input=cleanInput(raw);} catch(e){return reply(req,{error:e instanceof Error?e.message:"Invalid request."},400);}
  const token=(raw as Record<string,unknown>).turnstile_token;
  if (typeof token!=="string"||!token||token.length>2048) return reply(req,{error:"Complete the security check."},400);
  try {
    const verification=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:new URLSearchParams({secret,response:token}),signal:AbortSignal.timeout(10000)});
    if (!verification.ok) return reply(req,{error:"Security verification unavailable. Retry."},503);
    const result=await verification.json() as {success?:boolean;hostname?:string;action?:string};
    if (!result.success||result.hostname!==new URL(origin).hostname||result.action!=="website_quote") return reply(req,{error:"Security check failed. Please retry."},400);
    const saved=await saveQuotation(input,"Website");
    return saved.conflict?reply(req,{error:"Reference conflict. Prepare a new request."},409):reply(req,{ok:true,reference:saved.reference},201);
  } catch {return reply(req,{error:"Receipt could not be confirmed. Retry the same request or use email."},503);}
}
