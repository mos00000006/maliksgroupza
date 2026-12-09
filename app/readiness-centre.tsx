"use client";
import { useCallback, useEffect, useState } from "react";
import type { ReadinessCheck } from "./lib/readiness";

type Result={checked_at:string;checks:ReadinessCheck[];approved:boolean};
export default function ReadinessCentre(){
  const [result,setResult]=useState<Result|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState("");
  const load=useCallback(async(signal?:AbortSignal)=>{
    try{
      const response=await fetch("/api/system-control-centre/readiness",{cache:"no-store",signal});
      const body=await response.json();
      if(!response.ok||!Array.isArray(body.checks))throw Error(body.error||"Readiness checks unavailable.");
      if(!signal?.aborted)setResult(body);
    }catch(e){if(!signal?.aborted){setResult(null);setError(e instanceof Error?e.message:"Readiness checks unavailable.");}}
    finally{if(!signal?.aborted)setBusy(false);}
  },[]);
  useEffect(()=>{const controller=new AbortController();const timer=window.setTimeout(()=>void load(controller.signal),0);return()=>{window.clearTimeout(timer);controller.abort();};},[load]);
  const count=(value:ReadinessCheck["status"])=>result?.checks.filter(check=>check.status===value).length??0;
  return <section className="sysPanel" aria-label="2027 readiness checks">
    <div className="sysPanelHeader"><div><h3>2027 Operational Readiness</h3><p>Read-only production diagnostics. Passing technical checks does not certify the business workflow.</p></div><button type="button" disabled={busy} onClick={()=>{setBusy(true);setError("");void load();}}>{busy?"Checking…":"Refresh checks"}</button></div>
    {busy&&<p role="status">Checking live data sources…</p>}
    {error&&<p role="alert">{error}</p>}
    {!busy&&result&&<>
      <p><strong>{count("pass")} passed · {count("attention")} need attention · {count("unverified")} unverified</strong></p>
      <p>Checked {new Date(result.checked_at).toLocaleString("en-ZA",{timeZone:"Africa/Johannesburg"})} SAST</p>
      <div className="sysHealthList">{result.checks.map(check=><div className="sysHealthRow" key={check.name}>
        <div><strong>{check.name}</strong><small>{check.detail}</small></div>
        <div className="sysHealthValue"><i className={`sysDot ${check.status==="pass"?"good":"bad"}`}/>{check.status==="pass"?"Passed":check.status==="attention"?"Review":"Unverified"}</div>
      </div>)}</div>
      <p role="status"><strong>Go-live sign-off outstanding.</strong> Live workflow, reconciliation and restore testing require documented evidence and management approval.</p>
    </>}
  </section>;
}
