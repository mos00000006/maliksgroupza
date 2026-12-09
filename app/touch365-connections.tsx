"use client";
import { useEffect, useState } from "react";
import styles from "./branch-intelligence.module.css";
type Branch={id:number;name:string;source_id:string|null;enabled:number|null;updated_at:string|null;last_received:string|null;staged_days:number};
type Result={branches:Branch[];intake_enabled:boolean;can_manage:boolean};
export default function Touch365Connections(){
 const [data,setData]=useState<Result|null>(null),[error,setError]=useState(""),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[credential,setCredential]=useState(""),[selected,setSelected]=useState(""),[source,setSource]=useState("");
 useEffect(()=>{
  const controller=new AbortController();
  fetch("/api/branch-intelligence/connections",{signal:controller.signal,cache:"no-store"}).then(async r=>{const v=await r.json();if(!r.ok||!Array.isArray(v.branches))throw Error(v.error||"Connection register unavailable.");if(!controller.signal.aborted){setData(v);setError("");}}).catch(e=>{if(!controller.signal.aborted){setData(null);setError(e instanceof Error?e.message:"Connection register unavailable.");}});
  return()=>controller.abort();
 },[revision]);
 const action=async(type:"register"|"rotate"|"revoke",id:number)=>{
  if(!data?.can_manage||busy)return;
  if(type!=="register"&&!window.confirm(type==="rotate"?"Replace this branch credential? The existing connector will stop until updated.":"Revoke this branch credential? Incoming reports will stop."))return;
  if(credential&&!window.confirm("Discard the currently displayed credential? It cannot be retrieved later."))return;
  setCredential("");setError("");setBusy(true);
  try{
   const response=await fetch("/api/branch-intelligence/connections",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:type,branch_id:id,source_id:source})});
   const body=await response.json();if(!response.ok)throw Error(body.error||"Connection change failed.");
   setCredential(body.credential||"");setSource("");setSelected("");setRevision(n=>n+1);
  }catch(e){setError(e instanceof Error?e.message:"Connection change failed.");}
  finally{setBusy(false);}
 };
 return <section className={styles.panel}>
  <div className={styles.periodNote}><h3>Touch365 branch connections</h3><button type="button" disabled={busy} onClick={()=>setRevision(n=>n+1)}>Refresh connections</button></div>
  <p>Full company access only. All active stores are shown independently of the reporting period. Data receipts are staged for reconciliation, never posted to stock or accounts.</p>
  {error&&<p role="alert" className={styles.notice}>{error}</p>}
  {!data&&!error&&<p role="status">Loading connection register…</p>}
  {data&&<>
   <div className={styles.notice}><b>{data.intake_enabled?"Receiving endpoint enabled":"Receiving endpoint disabled"}</b> — {data.intake_enabled?"A successful receipt is not proof of complete or reconciled trading data.":"Provider approval, credentials and secure service access must be configured before enabling."}</div>
   {credential&&<div className={styles.notice} style={{marginTop:12}}><b>One-time branch credential</b><p>Copy to the approved secure connector host. Never share in email, chat, or public documents. This credential is not retrievable later.</p><input aria-label="One-time branch credential" readOnly value={credential} onFocus={e=>e.target.select()} style={{width:"100%",marginBottom:8}}/><button type="button" onClick={()=>setCredential("")}>Dismiss credential</button></div>}
   {data.can_manage&&<div className={styles.toolbar} style={{margin:"12px 0"}}><label>Unregistered store<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Select store</option>{data.branches.filter(b=>!b.source_id).map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><label>Confirmed Touch365 source ID<input value={source} maxLength={100} onChange={e=>setSource(e.target.value)} placeholder="Provider-confirmed branch identifier"/></label><button type="button" disabled={busy||!selected||!source.trim()} onClick={()=>void action("register",Number(selected))}>Register connection</button></div>}
   <div className={styles.scroll}><table><thead><tr><th>Branch</th><th>Trading system</th><th>Source ID</th><th>Connection state</th><th>Last report received</th><th>Staged days</th>{data.can_manage&&<th>Controls</th>}</tr></thead><tbody>{data.branches.map(b=><tr key={b.id}><td>{b.name}</td><td>Touch365</td><td>{b.source_id||"—"}</td><td><span className={styles.pending}>{!b.source_id?"Not configured":!b.enabled?"Revoked":!data.intake_enabled?"Registered · intake disabled":b.last_received?"Reports received · unreconciled":"Awaiting first report"}</span></td><td>{b.last_received?new Date(b.last_received).toLocaleString("en-ZA",{timeZone:"Africa/Johannesburg"}):"—"}</td><td>{b.staged_days}</td>{data.can_manage&&<td>{b.source_id&&<><button type="button" disabled={busy} onClick={()=>void action("rotate",b.id)}>Rotate credential</button>{" "}<button type="button" disabled={busy||!b.enabled} onClick={()=>void action("revoke",b.id)}>Revoke</button></>}</td>}</tr>)}</tbody></table></div>
  </>}
 </section>;
}
