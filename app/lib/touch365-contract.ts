// Hub intake contract, not a vendor API. No credentials or vendor SDK in this module.
export type Touch365Report={
  version:1;source_id:string;trading_date:string;source_as_of:string;
  turnover_ex_vat_cents:number;cost_of_sales_cents:number;invoice_count:number;
};
export const validSourceId=(value:unknown):value is string=>typeof value==="string"&&/^[A-Za-z0-9][A-Za-z0-9._:/ -]{0,99}$/.test(value)&&value===value.trim();
const dateOK=(value:unknown):value is string=>typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value+"T00:00:00Z").toISOString().slice(0,10)===value;
const saDate=(value:number)=>new Date(value+7200000).toISOString().slice(0,10);
const cents=(value:unknown):value is number=>typeof value==="number"&&Number.isSafeInteger(value)&&Math.abs(value)<=1_000_000_000_000;
export function parseBranchToken(value:string|null){
  const match=/^Bearer ([1-9]\d{0,9})\.([a-f0-9]{64})$/.exec(value||"");
  return match?{branchId:Number(match[1]),token:match[2]}:null;
}
export function validateTouch365Report(value:unknown,now=Date.now()):Touch365Report{
  if(!value||typeof value!=="object"||Array.isArray(value))throw Error("Expected a daily summary object.");
  const o=value as Record<string,unknown>;
  const keys=["version","source_id","trading_date","source_as_of","turnover_ex_vat_cents","cost_of_sales_cents","invoice_count"];
  if(Object.keys(o).length!==keys.length||keys.some(key=>!Object.hasOwn(o,key)))throw Error("Invalid daily summary fields.");
  if(o.version!==1||!validSourceId(o.source_id))throw Error("Unsupported report version or source identity.");
  if(!dateOK(o.trading_date)||o.trading_date<"2000-01-01"||o.trading_date>saDate(now))throw Error("Invalid trading date.");
  if(typeof o.source_as_of!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(o.source_as_of)||!Number.isFinite(Date.parse(o.source_as_of))||new Date(o.source_as_of).toISOString()!==o.source_as_of||Date.parse(o.source_as_of)>now+300000||saDate(Date.parse(o.source_as_of))<o.trading_date)throw Error("Invalid source timestamp.");
  if(!cents(o.turnover_ex_vat_cents)||!cents(o.cost_of_sales_cents)||typeof o.invoice_count!=="number"||!Number.isSafeInteger(o.invoice_count)||o.invoice_count<0||o.invoice_count>10000000)throw Error("Invalid amounts or invoice count. Use integer cents.");
  return {version:1,source_id:o.source_id,trading_date:o.trading_date,source_as_of:o.source_as_of,turnover_ex_vat_cents:o.turnover_ex_vat_cents,cost_of_sales_cents:o.cost_of_sales_cents,invoice_count:o.invoice_count};
}
export async function sha256Hex(value:string){
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,"0")).join("");
}
export function newBranchToken(){
  return Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
}
export async function limitedJson(req:Request,limit=8192):Promise<unknown>{
  if((req.headers.get("content-type")||"").split(";")[0].trim().toLowerCase()!=="application/json")throw Error("Use application/json.");
  const declared=Number(req.headers.get("content-length")||0);
  if(declared>limit||!req.body)throw Error("Invalid body size.");
  const reader=req.body.getReader(),decoder=new TextDecoder("utf-8",{fatal:true});
  let length=0,text="";
  try{
    while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>limit){await reader.cancel();throw Error("Request too large.");}text+=decoder.decode(value,{stream:true});}
    text+=decoder.decode();return JSON.parse(text);
  }finally{reader.releaseLock();}
}
