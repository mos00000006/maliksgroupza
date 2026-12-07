"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import "./purchase-order-register.css";

const statuses = ["Awaiting HO response", "Response received", "Awaiting stock", "Backordered", "Part received", "Received in full", "Rejected", "Cancelled"] as const;
type Status = typeof statuses[number];
const receipts = ["Not received","Partial","Complete"] as const;
const outstandingStatuses = ["No outstanding items","Outstanding","Backordered","Resolved"] as const;
type Order = {id:string;revision:number;branch:string;po_number:string;supplier:string;description:string;sent_date:string;sent_by:string;ho_email:string;response_date:string;response_notes:string;expected_date:string;receipt_status:string;received_date:string;receipt_reference:string;followup_date:string;notes:string;outstanding_items:string;outstanding_status:string;workflow_status:Status;cancelled:number;updated_by?:string;updated_at?:string};
type Data = {orders:Order[];branches:string[];canWrite:boolean;memberName?:string};
type Audit = {revision:number;actor:string;changed_at:string;snapshot:string};
type Tab = "Dashboard" | "PO Register" | "Outstanding Items";
const endpoint = "/api/purchase-order-register";
const blank = (branch="",sent_by=""):Order => ({id:"",revision:0,branch,po_number:"",supplier:"",description:"",sent_date:"",sent_by,ho_email:"",response_date:"",response_notes:"",expected_date:"",receipt_status:"Not received",received_date:"",receipt_reference:"",followup_date:"",notes:"",outstanding_items:"",outstanding_status:"No outstanding items",workflow_status:"Awaiting HO response",cancelled:0});
const closed = (o:Order) => ["Received in full","Rejected","Cancelled"].includes(o.workflow_status);
const outstanding = (o:Order) => closed(o)?[]:o.outstanding_items.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
const cols: [keyof Order,string][] = [["po_number","PO / Request No."],["branch","Branch"],["sent_date","Date sent to HO"],["sent_by","Sent by"],["ho_email","HO Email"],["received_date","RECEIVED DATE"],["response_notes","HO response"],["response_date","Response date"],["expected_date","Expected delivery / ETA"],["workflow_status","Order status"],["receipt_status","Receipt status"],["description","Order details"],["outstanding_items","Outstanding items"],["outstanding_status","Outstanding status"],["receipt_reference","GRV / delivery reference"],["followup_date","Follow-up date"],["notes","Notes"]];
const compactKeys: (keyof Order)[] = ["po_number","branch","sent_date","expected_date","workflow_status","receipt_status","outstanding_items"];
const statusTone=(value:string)=>["Received in full","Complete","Resolved","No outstanding items"].includes(value)?"good":["Rejected","Cancelled"].includes(value)?"muted":["Awaiting HO response","Part received","Partial","Backordered","Outstanding"].includes(value)?"attention":value==="Not received"?"muted":"info";
const statusHelp: Record<Status,string> = {
 "Awaiting HO response":"Head Office has not responded yet.",
 "Response received":"Head Office has responded to the request.",
 "Awaiting stock":"Waiting for the stock to arrive.",
 "Backordered":"Stock is not currently available.",
 "Part received":"Some items have arrived; others are outstanding.",
 "Received in full":"All items have arrived.",
 "Rejected":"Head Office has declined the order.",
 "Cancelled":"The order is no longer required."
};
const dateKeys = ["sent_date","received_date","response_date","expected_date","followup_date"];
const display = (value:unknown,key:string) => value && dateKeys.includes(key) ? new Date(`${value}T12:00:00Z`).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric",timeZone:"UTC"}) : String(value??"");
const csvCell = (value:unknown) => {const s=String(value??"");return '"'+(/^[\s]*[=+@-]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';};
function download(rows:unknown[][],name:string) {const text=rows.map(r=>r.map(csvCell).join(",")).join("\r\n");const url=URL.createObjectURL(new Blob(["\uFEFF",text],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=name; a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function request(url:string,options?:RequestInit) {const res=await fetch(url,{cache:"no-store",...options});const body=await res.json();if(!res.ok)throw new Error(body.error||`Request failed (${res.status})`);return body;}
const outstandingHeaders=["PO / Request No.","Branch","Date sent to HO","Sent by","Outstanding item","Order status","Outstanding status"];
export default function PurchaseOrderRegister() {
 const [data,setData]=useState<Data>({orders:[],branches:[],canWrite:false});
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [lastRefresh,setLastRefresh]=useState<number|null>(null);
 const [refreshError,setRefreshError]=useState(false);
 const [showAll,setShowAll]=useState(false);
 const editorRef=useRef<HTMLDivElement>(null);
 const [draft,setDraft]=useState<Order|null>(null),[query,setQuery]=useState(""),[branch,setBranch]=useState(""),[filter,setFilter]=useState("");
 const [tab,setTab]=useState<Tab>("Dashboard"),[history,setHistory]=useState<Audit[]|null>(null),[historyTitle,setHistoryTitle]=useState("");
 const load=useCallback(async()=>{setLoading(true);try{setData(await request(endpoint));setLastRefresh(Date.now());setRefreshError(false);}catch(e){setRefreshError(true);setMessage(String(e));}finally{setLoading(false);}},[]);
 useEffect(()=>{void load();},[load]);
 const editorOpen=!!draft;
 
// Automatically refresh the register without interrupting edits.
useEffect(() => {
  if (editorOpen || busy || loading) return;

  let active = true;
  let pending = false;
  const controller = new AbortController();

  const refresh = async () => {
    if (!active || pending || document.hidden) return;

    pending = true;

    try {
      const latest = await request(endpoint, {
        signal: controller.signal
      });

      if (active) {setData(latest);setLastRefresh(Date.now());setRefreshError(false);}
    } catch {
      if (active) setRefreshError(true);
    } finally {
      pending = false;
    }
  };

  const timer = window.setInterval(refresh, 10000);

  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", refresh);

  return () => {
    active = false;
    controller.abort();
    window.clearInterval(timer);
    window.removeEventListener("focus", refresh);
    document.removeEventListener("visibilitychange", refresh);
  };
}, [editorOpen, busy, loading]);

 useEffect(()=>{if(editorOpen)editorRef.current?.scrollIntoView({block:"start",behavior:"smooth"});},[editorOpen]);
 const base=useMemo(()=>data.orders.filter(o=>(!branch||o.branch===branch)&&(!query||[o.po_number,o.description,o.ho_email,o.sent_by,o.response_notes,o.outstanding_items,o.branch].some(s=>s.toLowerCase().includes(query.toLowerCase())))),[data.orders,query,branch]);
 const rows=base.filter(o=>!filter||o.workflow_status===filter);
 const items=rows.flatMap(o=>outstanding(o).map((item,i)=>({o,item,i})));
 const visibleCols=showAll?cols:compactKeys.map(key=>cols.find(c=>c[0]===key)!);
 const summaryCounts=useMemo(()=>Object.fromEntries(statuses.map(s=>[s,base.filter(o=>o.workflow_status===s).length])),[base]);
 const navigate=(next:Tab,status="")=>{setTab(next);setFilter(status);setQuery("");setDraft(null);setHistory(null);};
 const pill=(value:string)=><span className={`poPill poTone-${statusTone(value)}`}>{value||"—"}</span>;
 const emptyState=(text:string)=><div className="poEmpty" role="status"><strong>{loading?"Loading purchase orders…":refreshError?"Unable to refresh orders":text}</strong><span>{loading?"Retrieving the latest Hub data.":refreshError?"Use Refresh now to try again.":"Try changing the branch or status filters."}</span></div>;
 const update=(key:keyof Order,value:string|number)=>setDraft(old=>old?{...old,[key]:value,...(key==="outstanding_items"?{outstanding_status:String(value).trim()?(old.outstanding_status==="Backordered"?"Backordered":"Outstanding"):(old.outstanding_items.trim()?"Resolved":"No outstanding items")}: {})}:old);
 const chooseStatus=(value:Status)=>setDraft(old=>old?{...old,workflow_status:value,receipt_status:value==="Received in full"?"Complete":value==="Part received"?"Partial":"Not received",cancelled:value==="Cancelled"?1:0,outstanding_status:value==="Backordered"&&old.outstanding_items.trim()?"Backordered":old.outstanding_status}:old);
 const chooseReceipt=(value:string)=>setDraft(old=>old?{...old,receipt_status:value,workflow_status:value==="Complete"?"Received in full":value==="Partial"?"Part received":(["Received in full","Part received"].includes(old.workflow_status)?"Awaiting stock":old.workflow_status),cancelled:value!=="Not received"?0:old.cancelled}:old);
 const quickStatus=(o:Order,kind:"receipt"|"outstanding",value:string)=>{const next={...o};if(kind==="receipt"){next.receipt_status=value;next.workflow_status=value==="Complete"?"Received in full":value==="Partial"?"Part received":(["Received in full","Part received"].includes(o.workflow_status)?"Awaiting stock":o.workflow_status);if(value!=="Not received")next.cancelled=0;}else next.outstanding_status=value;edit(next);};
 const edit=(o:Order)=>{setDraft({...o});setHistory(null);setMessage("");};
 const save=async(e:FormEvent)=>{e.preventDefault();if(!draft||busy)return;setBusy(true);setMessage("");try{await request(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(draft)});setDraft(null);setMessage("Purchase order saved.");await load();}catch(e){setMessage(String(e));}finally{setBusy(false);}};
 const showHistory=async(o:Order)=>{setDraft(null);setMessage("");setHistory(null);try{const result=await request(`${endpoint}?history=${encodeURIComponent(o.id)}`);setHistoryTitle(o.po_number);setHistory(result.history);}catch(e){setMessage(String(e));}};
 const input=(key:keyof Order,label:string,type="text",required=false)=><label>{label}<input type={type} required={required} value={String(draft?.[key]??"")} onChange={e=>update(key,e.target.value)}/></label>;
 const area=(key:keyof Order,label:string)=><label className="poWide">{label}<textarea rows={3} value={String(draft?.[key]??"")} onChange={e=>update(key,e.target.value)}/></label>;
 const exportView=()=>{if(tab==="Dashboard")download([["ORDER SUMMARY","Count"],...statuses.map(s=>[s,base.filter(o=>o.workflow_status===s).length]),["Total purchase orders",base.length],["Open purchase orders",base.filter(o=>!closed(o)).length]],"PO_Dashboard.csv");else if(tab==="Outstanding Items")download([outstandingHeaders,...items.map(({o,item})=>[o.po_number,o.branch,o.sent_date,o.sent_by,item,o.workflow_status,o.outstanding_status])],"Outstanding_Items.csv");else download([cols.map(c=>c[1]),...rows.map(o=>cols.map(([key])=>o[key]))],"PO_Register.csv");};
 return <section className="buyerWorkspace poRegister poProfessional">
 <div className="poToolbar"><div><small>POWERBUILD · PROCUREMENT CONTROL</small><h2>Purchase Order Register</h2><p>Track orders sent to Head Office, deliveries and missing items.</p></div><div className="poActions"><button className="poButton" disabled={loading||busy} onClick={()=>void load()}>Refresh now</button><button className="poButton" disabled={loading} onClick={exportView}>Export CSV</button>{data.canWrite&&<button className="poSave poNew" disabled={loading||!data.branches.length} onClick={()=>{setTab("PO Register");setDraft(blank(branch||(data.branches.length===1?data.branches[0]:""),data.memberName||""));setHistory(null);setMessage("");}}>+ New purchase order</button>}</div></div>
 <p role="status" className={`poLive ${refreshError?"poLiveError":editorOpen||busy?"poLivePaused":""}`}><span className="poLiveDot" aria-hidden="true"/>{refreshError?"Hub refresh failed · retrying automatically":loading?"Refreshing Hub…":editorOpen||busy?"Auto-refresh paused during editing":"Auto-refresh every 10 seconds"}{lastRefresh!==null?` · Last Hub refresh: ${new Date(lastRefresh).toLocaleTimeString("en-ZA",{timeZone:"Africa/Johannesburg"})} SAST`:""}</p>
 {message&&<div className="buyerNotice" role="status"><span>{message}</span><button onClick={()=>setMessage("")}>×</button></div>}
 <nav className="poSheetTabs" aria-label="Purchase order sections">{(["Dashboard","PO Register","Outstanding Items"] as Tab[]).map((v,i)=><button key={v} disabled={busy} aria-pressed={tab===v} className={tab===v?"active":""} onClick={()=>navigate(v)}><span className="poTabNumber" aria-hidden="true">0{i+1}</span>{v}</button>)}</nav>
 <div className="poFilters poSheetFilters"><label>Branch<select value={branch} onChange={e=>setBranch(e.target.value)}><option value="">All authorised branches</option>{[...new Set([...data.branches,...data.orders.map(o=>o.branch)])].sort().map(b=><option key={b}>{b}</option>)}</select></label>{tab!=="Dashboard"&&<><label>Search<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search PO number, branch or item…"/></label><label>Order status<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></label></>}{(branch||query||filter)&&<button className="poButton poClear" onClick={()=>{setBranch("");setQuery("");setFilter("");}}>Clear filters</button>}</div>
 {loading&&<p role="status">Loading register…</p>}
 <div className="poSheet">
 {tab==="Dashboard"&&<>
   <div className="poSectionHead"><h3 className="poSheetTitle">HEAD OFFICE PURCHASE ORDER CONTROL</h3><p>Overview for the selected branch. Select a status to view matching purchase orders.</p></div>
   <div className="poMetrics">
     <button className="poMetric" disabled={busy} onClick={()=>navigate("PO Register")}><span>Total purchase orders</span><strong>{loading?"—":base.length}</strong><small>View all orders ↗</small></button>
     <button className="poMetric poMetricAttention" disabled={busy} onClick={()=>navigate("PO Register","Awaiting HO response")}><span>Awaiting response</span><strong>{loading?"—":summaryCounts["Awaiting HO response"]}</strong><small>Follow up with Head Office ↗</small></button>
     <button className="poMetric poMetricAttention" disabled={busy} onClick={()=>navigate("PO Register","Part received")}><span>Part received</span><strong>{loading?"—":summaryCounts["Part received"]}</strong><small>Some stock still due ↗</small></button>
     <button className="poMetric poMetricGood" disabled={busy} onClick={()=>navigate("PO Register","Received in full")}><span>Received in full</span><strong>{loading?"—":summaryCounts["Received in full"]}</strong><small>Completed deliveries ↗</small></button>
   </div>
   <div className="poSummaryWrap"><div className="poOverviewHead"><h4>Order status breakdown</h4><span>{loading?"—":base.filter(o=>!closed(o)).length} open orders</span></div>
   <div className="poStatusRows">{statuses.map(status=><button key={status} disabled={busy} className="poStatusRow" onClick={()=>navigate("PO Register",status)}><span className="poStatusDescription">{pill(status)}<small>{statusHelp[status]}</small></span><span className="poStatusCount">{loading?"—":summaryCounts[status]} <span aria-hidden="true">›</span></span></button>)}</div></div>
 </>}
 {tab==="PO Register"&&<>
   <div className="poSectionHead"><h3 className="poSheetTitle">HEAD OFFICE PURCHASE ORDER TRACKER</h3><p>Open an order to update its details or confirm a delivery. Changes are saved when you click Save purchase order.</p></div>
   <div className="poTableTools"><span><strong>{loading?"—":rows.length}</strong> orders shown</span><button className="poButton" aria-pressed={showAll} onClick={()=>setShowAll(v=>!v)}>{showAll?"Show essential columns":"Show all columns"}</button></div>
   {!rows.length?emptyState("No matching purchase orders"):<div className="poTableScroll" tabIndex={0} aria-label="Purchase order table, scroll horizontally for more columns"><table className={`poGrid ${showAll?"poExpanded":"poCompact"}`}><thead><tr>{visibleCols.map(([key,label])=><th key={key} scope="col">{label}</th>)}<th scope="col">Actions</th></tr></thead><tbody>{rows.map(o=><tr key={o.id}>{visibleCols.map(([key])=><td key={key}>{key==="po_number"?<button className="poLink" disabled={busy} onClick={()=>edit(o)}>{o.po_number}</button>:key==="workflow_status"?pill(o.workflow_status):key==="receipt_status"&&data.canWrite?<select className={`poStatusSelect poTone-${statusTone(o.receipt_status)}`} disabled={busy} aria-label={`Receipt status ${o.po_number}`} value={o.receipt_status} onChange={e=>quickStatus(o,"receipt",e.target.value)}>{receipts.map(r=><option key={r}>{r}</option>)}</select>:key==="outstanding_status"&&data.canWrite?<select className={`poStatusSelect poTone-${statusTone(o.outstanding_status)}`} disabled={busy} aria-label={`Outstanding status ${o.po_number}`} value={o.outstanding_status} onChange={e=>quickStatus(o,"outstanding",e.target.value)}>{outstandingStatuses.map(r=><option key={r}>{r}</option>)}</select>:key==="receipt_status"||key==="outstanding_status"?pill(String(o[key])):display(o[key],key)||"—"}</td>)}<td><div className="poRowActions"><button className="poButton" disabled={busy} onClick={()=>edit(o)}>{data.canWrite?"Edit":"View"}</button><button className="poButton" disabled={busy} onClick={()=>void showHistory(o)}>History</button></div></td></tr>)}</tbody></table></div>}
 </>}
 {tab==="Outstanding Items"&&<>
   <div className="poSectionHead"><h3 className="poSheetTitle">OUTSTANDING ITEMS</h3><p>Items still due on open purchase orders. Open an order to update the list after receiving stock.</p></div>
   <div className="poTableTools"><span><strong>{loading?"—":items.length}</strong> items shown</span></div>
   {!items.length?emptyState("No outstanding items match your filters"):<div className="poTableScroll" tabIndex={0} aria-label="Outstanding items table"><table className="poGrid poOutstanding"><thead><tr>{outstandingHeaders.map(s=><th key={s} scope="col">{s}</th>)}</tr></thead><tbody>{items.map(({o,item,i})=><tr key={`${o.id}-${i}`}><td><button className="poLink" disabled={busy} onClick={()=>edit(o)}>{o.po_number}</button></td><td>{o.branch}</td><td>{display(o.sent_date,"sent_date")||"—"}</td><td>{o.sent_by||"—"}</td><td>{item}</td><td>{pill(o.workflow_status)}</td><td>{data.canWrite?<select className={`poStatusSelect poTone-${statusTone(o.outstanding_status)}`} disabled={busy} aria-label={`Outstanding status ${o.po_number}`} value={o.outstanding_status} onChange={e=>quickStatus(o,"outstanding",e.target.value)}>{outstandingStatuses.map(r=><option key={r}>{r}</option>)}</select>:pill(o.outstanding_status)}</td></tr>)}</tbody></table></div>}
 </>}

 </div>
 {draft&&<div ref={editorRef} className="poPanel poEditor"><div className="poHeading"><h3>{draft.id?`Purchase order · ${draft.po_number}`:"New purchase order"}</h3><button className="poButton" disabled={busy} onClick={()=>setDraft(null)}>Close</button></div><form onSubmit={save}><fieldset disabled={!data.canWrite||busy}><p className="poEditorHint">{data.canWrite?"Complete the relevant fields, then save. Receipt status and order status must agree.":"Read-only purchase order details."}</p><div className="poForm"><h4 className="poFormSection">01 · Order information</h4><label>Branch<select required disabled={!!draft.id} value={draft.branch} onChange={e=>update("branch",e.target.value)}><option value="">Select branch</option>{[...new Set([...data.branches,draft.branch].filter(Boolean))].map(b=><option key={b}>{b}</option>)}</select></label>{input("po_number","PO / Request No.","text",true)}{input("sent_date","Date sent to HO","date")}{input("sent_by","Sent by")}{input("ho_email","Head Office email","email")}{area("description","Order details")}{input("supplier","Supplier / HO contact")}{/* Response and delivery fields remain unchanged. */}<h4 className="poFormSection">02 · Head Office response</h4>{area("response_notes","Head Office response")}{input("response_date","Response date","date")}{input("expected_date","Expected delivery date","date")}{input("followup_date","Follow-up date","date")}<h4 className="poFormSection">03 · Receipt & outstanding stock</h4>{input("received_date","Date stock received","date")}<label>Order status<select value={draft.workflow_status} onChange={e=>chooseStatus(e.target.value as Status)}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label><label>Receipt status<select value={draft.receipt_status} onChange={e=>chooseReceipt(e.target.value)}>{receipts.map(r=><option key={r}>{r}</option>)}</select></label><label>Outstanding status<select value={draft.outstanding_status} onChange={e=>update("outstanding_status",e.target.value)}>{outstandingStatuses.map(r=><option key={r}>{r}</option>)}</select></label>{area("outstanding_items","Outstanding items (one item per line; remove received items)")}{input("receipt_reference","GRV / delivery reference")}<h4 className="poFormSection">04 · Additional notes</h4>{area("notes","Comments / notes")}</div>{data.canWrite&&<div className="poEditorActions"><button className="poButton" type="button" disabled={busy} onClick={()=>setDraft(null)}>Close without saving</button><button className="poSave" type="submit" disabled={busy}>{busy?"Saving…":"Save purchase order"}</button></div>}</fieldset></form></div>}
 {history&&<div className="poPanel"><div className="poHeading"><h3>Audit history · {historyTitle}</h3><button className="poButton" onClick={()=>setHistory(null)}>Close</button></div>{history.map(a=><details key={a.revision}><summary>Revision {a.revision} · {a.actor} · {new Date(a.changed_at).toLocaleString("en-ZA",{timeZone:"Africa/Johannesburg"})}</summary><dl>{Object.entries(JSON.parse(a.snapshot) as Record<string,unknown>).map(([k,v])=><div key={k}><dt>{k.replaceAll("_"," ")}</dt><dd>{String(v??"")||"—"}</dd></div>)}</dl></details>)}</div>}
 </section>;
}
