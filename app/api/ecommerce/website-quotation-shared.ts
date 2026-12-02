import { env } from "cloudflare:workers";

export const allowedOrigins = new Set(["https://maliks.co.za", "https://www.maliks.co.za"]);
export const noCache = { "Cache-Control": "no-store" };
export function cleanInput(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid request.");
  const obj = raw as Record<string, unknown>;
  function field(key: string, max: number, required = false) {
    const rawValue = obj[key];
    if (rawValue != null && typeof rawValue !== "string") throw new Error(`Invalid ${key}.`);
    const value = String(rawValue ?? "").trim();
    if ((required && !value) || value.length > max) throw new Error(`Check ${key} (maximum ${max} characters).`);
    return value;
  }
  const prepared_reference = field("prepared_reference", 50);
  const customer_name = field("customer_name", 80, true);
  const customer_phone = field("customer_phone", 30, true);
  if (!/^[+\d().\s-]+$/.test(customer_phone) || customer_phone.replace(/\D/g, "").length < 7) throw new Error("Enter a valid contact number.");
  const requested_branch = field("requested_branch", 100, true);
  const fulfilment = field("fulfilment", 20, true);
  if (fulfilment !== "Collection" && fulfilment !== "Delivery") throw new Error("Choose collection or delivery.");
  const delivery_address = fulfilment === "Delivery" ? field("delivery_address", 180, true) : "";
  const required_date = field("required_date", 10);
  if (required_date && (!/^\d{4}-\d{2}-\d{2}$/.test(required_date) || !Number.isFinite(Date.parse(required_date)) || new Date(required_date).toISOString().slice(0,10) !== required_date)) throw new Error("Invalid required date.");
  const materials = field("materials", 8000, true);
  const notes = field("notes", 500);
  const request_key = field("request_key", 36, true);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(request_key)) throw new Error("Invalid request key.");
  return { request_key, prepared_reference, customer_name, customer_phone, requested_branch, fulfilment, delivery_address, required_date, materials, notes };
}
export async function readLimitedJson(req: Request): Promise<unknown> {
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) throw new Error("JSON required.");
  const reader = req.body?.getReader();
  if (!reader) throw new Error("Empty request.");
  const chunks: Uint8Array[] = []; let total = 0;
  try {
    for (;;) { const {done,value} = await reader.read(); if (done) break; total += value.byteLength; if (total > 65536) { await reader.cancel(); throw new Error("Request too large."); } chunks.push(value); }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total); let offset=0;
  for (const chunk of chunks) { bytes.set(chunk,offset); offset+=chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes));
}
export async function saveQuotation(input: ReturnType<typeof cleanInput>, source: "Website" | "Manual", actor = "") {
  const key = `${source}:${input.request_key}`;
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(input)))), b=>b.toString(16).padStart(2,"0")).join("");
  const now = new Date().toISOString();
  const reference = `PBQ-${now.slice(0,10).replaceAll("-","")}-${crypto.randomUUID().replaceAll("-","").toUpperCase()}`;
  await env.DB.prepare(`INSERT INTO website_quotations (reference,request_key,payload_hash,prepared_reference,source,customer_name,customer_phone,requested_branch,fulfilment,delivery_address,required_date,materials,notes,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(request_key) DO NOTHING`).bind(reference,key,hash,input.prepared_reference,source,input.customer_name,input.customer_phone,input.requested_branch,input.fulfilment,input.delivery_address,input.required_date,input.materials,input.notes,actor,now,now).run();
  const saved = await env.DB.prepare("SELECT reference,payload_hash FROM website_quotations WHERE request_key=?").bind(key).first<{reference:string;payload_hash:string}>();
  if (!saved) throw new Error("Unable to confirm receipt.");
  if (saved.payload_hash !== hash) return { conflict: true as const };
  return { conflict: false as const, reference: saved.reference };
}
