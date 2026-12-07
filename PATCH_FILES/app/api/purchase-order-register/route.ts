import { env } from "cloudflare:workers";
import { allowedWorkspaces, canWrite, getHubMember, type HubMember } from "../access";

const fields = ["branch", "po_number", "supplier", "description", "sent_date", "response_date", "response_notes", "expected_date", "receipt_status", "received_date", "receipt_reference", "followup_date", "notes", "sent_by", "ho_email", "workflow_status", "outstanding_items", "outstanding_status"] as const;
type Order = Record<(typeof fields)[number], string> & {id: string; revision: number; cancelled: number; archived_at: string};
type Branch = {name: string; type: string};
const managers = ["Regional Manager", "Store Manager", "Department Manager"];
const full = (m: HubMember) => ["Owner / Admin", "Developer / Technical Admin", "Buyer"].includes(m.role) || m.access_scope === "Full company";
const access = (m: HubMember | null): m is HubMember => !!m && (full(m) || managers.includes(m.role));
const error = (message: string, status: number) => Response.json({error: message}, {status});
const same = (a: string,b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const visible = (m: HubMember, branch: string) => full(m) || (allowedWorkspaces(m) || []).some(x => same(x,branch));
const date = (s: string) => !s || (/^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s);
async function branches(m: HubMember) {
  const {results} = await env.DB.prepare("SELECT name,type FROM workspaces WHERE active=1 ORDER BY name").all<Branch>();
  return results.filter(b => !/(head\s*office|wholesale|distribution\s*cent(?:re|er)|\bdc\b|developments?|buyer workspace)/i.test(`${b.name} ${b.type}`) && !/^power\s*build\s+kya\s+sands$/i.test(b.name.trim()) && visible(m,b.name));
}
// Only the dedicated machine endpoint uses this scoped identity. Browser requests still use Hub membership.
async function memberFor(req: Request): Promise<HubMember|null> {
  if (new URL(req.url).pathname !== "/api/purchase-order-register/sync") return getHubMember({allowBuyerAccess:true});
  const config = env as unknown as {PO_SHEETS_SYNC_TOKEN?:string;PO_SHEETS_BRANCHES?:string};
  const secret = config.PO_SHEETS_SYNC_TOKEN || "";
  const supplied = req.headers.get("authorization") || "";
  if (secret.length < 32 || supplied.length !== secret.length+7) return null;
  let diff=0; const expected="Bearer "+secret;
  for(let i=0;i<expected.length;i++) diff |= expected.charCodeAt(i)^supplied.charCodeAt(i);
  if(diff!==0) return null;
  const scope=(config.PO_SHEETS_BRANCHES||"").split(",").map(x=>x.trim()).filter(Boolean);
  if(!scope.length) return null;
  return {name:"Google Sheets sync",email:"po-sheets-sync@service.invalid",role:"Store Manager",department:"",access_scope:"Selected workspaces",workspace_access:JSON.stringify(scope)};
}
export async function GET(req: Request) {
  const member = await memberFor(req);
  if (!access(member)) return error("Purchase Order Register access required.",403);
  const id = new URL(req.url).searchParams.get("history");
  if (id && new URL(req.url).pathname.endsWith("/sync")) return error("History is not available to the sync service.",403);
  if (id) {
    const row = await env.DB.prepare("SELECT branch FROM purchase_order_register WHERE id=?").bind(id).first<{branch:string}>();
    if (!row || !visible(member,row.branch)) return error("Order not found.",404);
    const {results} = await env.DB.prepare("SELECT revision,actor,changed_at,snapshot FROM purchase_order_register_audit WHERE order_id=? ORDER BY revision DESC").bind(id).all();
    return Response.json({history:results});
  }
  const machine = new URL(req.url).pathname === "/api/purchase-order-register/sync";
  const allowed = allowedWorkspaces(member) || [];
  const query = full(member) ? env.DB.prepare("SELECT * FROM purchase_order_register ORDER BY updated_at DESC") : env.DB.prepare("SELECT * FROM purchase_order_register WHERE lower(branch) IN (SELECT lower(trim(value)) FROM json_each(?)) ORDER BY updated_at DESC").bind(JSON.stringify(allowed));
  const [rows, stores] = await Promise.all([query.all<Order>(),branches(member)]);
  const orders = rows.results.filter(o=>!o.archived_at);
  return Response.json({orders,branches:stores.map(b=>b.name),canWrite:canWrite(member),memberName:member.name,...(machine?{archive_supported:true,archived_orders:rows.results.filter(o=>!!o.archived_at)}:{})}, {headers:{"Cache-Control":"no-store"}});
}
export async function POST(req: Request) {
  const member = await memberFor(req);
  if (!access(member) || !canWrite(member)) return error("Write access required.",403);
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return error("Invalid request origin.",403);
  if (!req.headers.get("content-type")?.includes("application/json")) return error("JSON required.",415);
  let input: Record<string,unknown>;
  try { input = await req.json(); if (!input || typeof input !== "object" || Array.isArray(input)) return error("Invalid request.",400); } catch { return error("Invalid JSON.",400); }
  const id = typeof input.id === "string" ? input.id : "";
  const old = id ? await env.DB.prepare("SELECT * FROM purchase_order_register WHERE id=?").bind(id).first<Order>() : null;
  if (id && (!old || !visible(member,old.branch))) return error("Order not found.",404);
  if (old && (!Number.isInteger(input.revision) || input.revision !== old.revision)) return error("Another user updated this order. Refresh and try again.",409);
  const machine = new URL(req.url).pathname === "/api/purchase-order-register/sync";
  // Only the authenticated spreadsheet service can archive or restore an order.
  // An exact key and revision are required; branch scope still applies.
  if (input.action === "archive") {
    if (!machine) return error("Archive requires the spreadsheet sync service.",403);
    if (!old || typeof input.branch !== "string" || typeof input.po_number !== "string" || !same(input.branch,old.branch) || !same(input.po_number,old.po_number)) return error("Archive identity does not match.",409);
    if (!(await branches(member)).some(b=>same(b.name,old.branch))) return error("Archive branch is not active and authorised.",403);
    if (old.archived_at) return Response.json({ok:true,archived:true});
    const now = new Date().toISOString();
    const result = await env.DB.prepare("UPDATE purchase_order_register SET archived_at=?,updated_by=?,updated_at=?,revision=revision+1 WHERE id=? AND revision=? AND archived_at=''").bind(now,member.email,now,old.id,old.revision).run();
    if (!result.meta.changes) return error("Order changed before archive. Retry after review.",409);
    return Response.json({ok:true,archived:true});
  }
  if (input.restore_archived === true && (!machine || !old || !old.archived_at)) return error("Restore requires an archived order and authorised sync service.",403);
  if (old?.archived_at && input.restore_archived !== true) return error("Order is archived. Restore it through Google Sheets.",409);
  if (old?.archived_at && (typeof input.po_number !== "string" || !same(input.po_number,old.po_number) || !(await branches(member)).some(b=>same(b.name,old.branch)))) return error("Restore identity or active branch does not match.",409);
  const data = {} as Record<(typeof fields)[number],string>;
  for (const f of fields) {
    if (typeof input[f] !== "string") return error(`Invalid ${f}.`,400);
    data[f] = (input[f] as string).trim();
    if (data[f].length > (["description","response_notes","notes","outstanding_items"].includes(f)?4000:250)) return error(`${f} is too long.`,400);
  }
  if (old) {
    if (!same(data.branch,old.branch)) return error("Branch cannot be changed after creation.",400);
    data.branch = old.branch;
  } else {
    const branch = (await branches(member)).find(b=>same(b.name,data.branch));
    if (!branch) return error("Select an authorised branch.",400);
    data.branch = branch.name;
  }
  if (!data.po_number) return error("PO / Request No. is required.",400);
  const statuses = ["Awaiting HO response","Response received","Awaiting stock","Backordered","Part received","Received in full","Rejected","Cancelled"];
  if (!statuses.includes(data.workflow_status)) return error("Select a valid order status.",400);
  if (data.ho_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.ho_email)) return error("Enter a valid HO email address.",400);
  const requiredReceipt = data.workflow_status === "Received in full" ? "Complete" : data.workflow_status === "Part received" ? "Partial" : "Not received";
  if (data.receipt_status !== requiredReceipt) return error("Receipt status and order status do not agree.",400);
  if (!["No outstanding items","Outstanding","Backordered","Resolved"].includes(data.outstanding_status)) return error("Select a valid outstanding status.",400);
  const hasItems = !!data.outstanding_items.trim();
  if (["Part received","Backordered"].includes(data.workflow_status) && !hasItems) return error("List the outstanding items for a partial receipt or backorder.",400);
  if (hasItems !== ["Outstanding","Backordered"].includes(data.outstanding_status)) return error("Outstanding status must match the listed outstanding items. Clear received items before resolving.",400);
  if (["Received in full","Rejected","Cancelled"].includes(data.workflow_status) && data.outstanding_items) return error("Clear outstanding items before closing the order.",400);
  for (const f of ["sent_date","response_date","expected_date","received_date","followup_date"] as const) if (!date(data[f])) return error(`Invalid ${f}.`,400);
  if (!["Not received","Partial","Complete"].includes(data.receipt_status)) return error("Invalid receipt status.",400);
  if (data.response_date && (!data.sent_date || data.response_date < data.sent_date)) return error("Response date must be on or after sent date.",400);
  if (data.receipt_status !== "Not received" && (!data.sent_date || !data.received_date || data.received_date < data.sent_date)) return error("Enter a valid sent and receipt date for received orders.",400);
  if (data.receipt_status === "Not received" && data.received_date) return error("Remove received date or choose Part received / Received in full.",400);
  const cancelled = data.workflow_status === "Cancelled" ? 1 : 0;
  if (cancelled && data.receipt_status !== "Not received") return error("An order with receipts cannot be cancelled.",400);
  const values = fields.map(f=>data[f]);
  const now = new Date().toISOString();
  try {
    if (old) {
      const result = await env.DB.prepare(`UPDATE purchase_order_register SET ${fields.map(f=>`${f}=?`).join(",")},cancelled=?,archived_at=?,updated_by=?,updated_at=?,revision=revision+1 WHERE id=? AND revision=?`).bind(...values,cancelled,"",member.email,now,id,old.revision).run();
      if (!result.meta.changes) return error("Order changed. Refresh and try again.",409);
    } else {
      await env.DB.prepare(`INSERT INTO purchase_order_register(id,${fields.join(",")},cancelled,created_by,updated_by,created_at,updated_at) VALUES (${Array(fields.length+6).fill("?").join(",")})`).bind(crypto.randomUUID(),...values,cancelled,member.email,member.email,now,now).run();
    }
  } catch (e) { if (/unique constraint/i.test(String(e))) return error("This PO number already exists for this branch.",409); console.error("PO register write failed",e); return error("Could not save order.",500); }
  return Response.json({ok:true});
}
