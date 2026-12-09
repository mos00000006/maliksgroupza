"use client";
import { useEffect, useState } from "react";
import { periods, southAfricaDate, safeCsvCell, type Period } from "./lib/branch-intelligence-policy";
import styles from "./branch-intelligence.module.css";

type Branch={id:number;name:string;region:string};
type Row=Branch&{connection:"not_configured";erp:null;last_sync:null;tasks:number|null;completed:number|null;checklists:number|null;issues:number|null;audits:number|null;orders:number|null;archived:number|null;captured_pnl:{turnover:number;gross_profit:number;budget:number}|null};
type Report={period:Period;range:{start:string;end:string;periodEnd:string;today:string};branches:Branch[];rows:Row[];checked_at:string;sources:Record<string,boolean|null>;trading:{connected:number;turnover:number|null;gross_profit:number|null;margin:number|null;target:number|null}};
type Outcome={key:string;data:Report|null;error:string};
const sections=[["Overview","Branch performance"],["Sales & GP","Turnover, profit, targets and discounts"],["Stock & purchasing","Stock value, movement and supplier orders"],["Cash & debtors","Cash-ups, credit and overdue balances"],["Receiving & dispatch","Goods received, delivery and collection"],["Salespeople","Individual targets and sales performance"],["Finance","Expenses, budgets and profitability"],["Connections","ERP links, coverage and last successful sync"]] as const;
type Section=typeof sections[number][0];
const num=(value:number|null)=>value===null?"—":value.toLocaleString("en-ZA");
const rand=(value:number)=>value.toLocaleString("en-ZA",{style:"currency",currency:"ZAR",maximumFractionDigits:0});
const totals=(rows:Row[],field:"tasks"|"completed"|"checklists"|"issues"|"audits"|"orders"|"archived")=>rows.length&&rows.every(row=>row[field]!==null)?rows.reduce((sum,row)=>sum+(row[field]??0),0):null;
export default function BranchIntelligence(){
  const [period,setPeriod]=useState<Period>("Monthly"),[date,setDate]=useState(southAfricaDate),[branch,setBranch]=useState("all"),[section,setSection]=useState<Section>("Overview"),[refresh,setRefresh]=useState(0),[outcome,setOutcome]=useState<Outcome|null>(null);
  const key=JSON.stringify([period,date,branch,refresh]),current=outcome?.key===key?outcome:null;
  const data=current?.data??null;
  const available=outcome?.data?.branches??[];
  const busy=!current;
  useEffect(()=>{
    const controller=new AbortController();
    const timer=window.setTimeout(()=>controller.abort("timeout"),20000);
    const params=new URLSearchParams({period,date,branch});
    fetch("/api/branch-intelligence?"+params,{cache:"no-store",signal:controller.signal}).then(async response=>{
      const body=await response.json();
      if(!response.ok||!Array.isArray(body.rows)||!Array.isArray(body.branches)||!body.range)throw Error(body.error||"Invalid branch report.");
      if(!controller.signal.aborted)setOutcome({key,data:body,error:""});
    }).catch(error=>{
      if(!controller.signal.aborted||controller.signal.reason==="timeout")setOutcome({key,data:null,error:controller.signal.reason==="timeout"?"Report timed out. Retry.":error instanceof Error?error.message:"Report unavailable."});
    }).finally(()=>window.clearTimeout(timer));
    return()=>{window.clearTimeout(timer);controller.abort();};
  },[key,period,date,branch]);
  const rows=data?.rows??[];
  const max=Math.max(1,...rows.map(row=>row.checklists??0));
  const unavailable=Object.entries(data?.sources??{}).filter(([,ok])=>ok===false).map(([name])=>name==="pnl"?"captured P&L":name);
  const download=()=>{
    if(!data)return;
    const values=[["Reporting start","Reporting end","Branch","Tasks created","Of these currently complete","Finalised checklists","Checklist issues","Audits recorded","POs sent (incl archived)","Of these archived","ERP connection","ERP turnover","ERP gross profit"],...rows.map(row=>[data.range.start,data.range.end,row.name,row.tasks,row.completed,row.checklists,row.issues,row.audits,row.orders,row.archived,"Not configured","",""])];
    const content="\ufeff"+values.map(row=>row.map(safeCsvCell).join(",")).join("\r\n");
    const url=URL.createObjectURL(new Blob([content],{type:"text/csv;charset=utf-8"}));
    const link=document.createElement("a");link.href=url;link.download="branch-intelligence-"+data.range.start+"-"+data.range.end+".csv";link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const captured=rows.filter(row=>row.captured_pnl!==null);
  const metrics=[["Trading turnover","—","Awaiting ERP sales"],["Gross profit","—","Awaiting ERP cost and sales"],["Target achieved","—","Awaiting ERP turnover and target"],["ERP connected",data?"0 / "+rows.length:"—","No Touch365/Klipboard link configured"]];
  return <div className={styles.root}>
    <section className={styles.hero}><div><small>MALIKS GROUP HUB · GROUP REPORTING</small><h2>Branch Intelligence</h2><p>Trading & operational performance across your authorised stores.</p></div><div className={styles.heroStatus}><i/>ERP integration pending</div></section>
    <section className={styles.toolbar} aria-label="Report filters">
      <div className={styles.periods}>{periods.map(item=><button type="button" key={item} aria-pressed={item===period} className={item===period?styles.selected:""} onClick={()=>setPeriod(item)}>{item}</button>)}</div>
      <label>Reporting date<input type="date" min="2000-01-01" max={southAfricaDate()} value={date} onChange={e=>{if(e.target.value)setDate(e.target.value);}}/></label>
      <label>Branch<select value={branch} onChange={e=>setBranch(e.target.value)}><option value="all">All accessible branches</option>{available.map(row=><option value={String(row.id)} key={row.id}>{row.name}</option>)}</select></label>
      <div className={styles.actions}><button type="button" disabled={busy} onClick={()=>setRefresh(n=>n+1)}>Refresh</button><button type="button" disabled={!data} onClick={download}>Export CSV</button></div>
    </section>
    <nav className={styles.tabs} aria-label="Branch intelligence sections">{sections.map(([title])=><button type="button" key={title} aria-current={section===title?"page":undefined} onClick={()=>setSection(title)}>{title}</button>)}</nav>
    {busy?<div className={styles.notice} role="status">Loading authorised branch records…</div>:current?.error?<div className={styles.notice} role="alert">{current.error} <button type="button" onClick={()=>setRefresh(n=>n+1)}>Retry</button></div>:data&&<>
      <div className={styles.periodNote}><b>{data.range.start} — {data.range.end}</b><span>{data.rows.length} selected stores · refreshed {new Date(data.checked_at).toLocaleString("en-ZA",{timeZone:"Africa/Johannesburg"})} SAST</span></div>
      {!!unavailable.length&&<p role="alert" className={styles.notice}>Source unavailable: {unavailable.join(", ")}. A dash means unavailable, not zero.</p>}
      {!rows.length&&<p className={styles.notice}>No active stores are assigned to this account. Ask an administrator to review workspace access.</p>}
      {section==="Overview"&&<>
        <div className={styles.kpis}>{metrics.map(([label,value,note])=><article key={label}><small>{label}</small><strong>{value}</strong><span>{note}</span></article>)}</div>
        <div className={styles.notice}><b>Trading data is not connected yet.</b> Below is actual operational activity from the Hub, not Touch365 sales. No estimated revenue or profit is displayed.</div>
        <div className={styles.kpis}>{([["Finalised checklists","checklists"],["Recorded checklist issues","issues"],["Audits recorded","audits"],["POs sent","orders"]] as const).map(([label,field])=><article key={field}><small>{label}</small><strong>{num(totals(rows,field))}</strong><span>Selected period · Hub records</span></article>)}</div>
        <div className={styles.panel}><h3>Branch checklist activity</h3><p>Finalised checklists in the selected period; not a sales ranking.</p>{rows.map(row=><button key={row.id} type="button" className={styles.barRow} onClick={()=>setBranch(String(row.id))}><span>{row.name}</span><span className={styles.track}><span style={{width:row.checklists===null?"0%":(100*row.checklists/max)+"%"}}/></span><b>{num(row.checklists)}</b></button>)}</div>
        <div className={styles.panel}><h3>Branch performance monitor</h3><p>Select a branch to drill down. Completed tasks are the current status of tasks created during the selected period. PO counts include archived orders.</p><div className={styles.scroll}><table><thead><tr>{["Branch","ERP turnover","GP %","Checklists","Issues","Audits","Tasks complete / created","POs sent","ERP status"].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.id}><td><button type="button" className={styles.branchLink} onClick={()=>setBranch(String(row.id))}>{row.name}</button></td><td>—</td><td>—</td><td>{num(row.checklists)}</td><td>{num(row.issues)}</td><td>{num(row.audits)}</td><td>{num(row.completed)} / {num(row.tasks)}</td><td>{num(row.orders)}</td><td><span className={styles.pending}>Not connected</span></td></tr>)}</tbody></table></div></div>
        <div className={styles.tiles}>{sections.slice(1).map(([title,description])=><button key={title} type="button" onClick={()=>setSection(title)}><strong>{title}</strong><span>{description}</span><small>View section →</small></button>)}</div>
      </>}
      {section==="Connections"&&<div className={styles.panel}><h3>Branch connection register</h3><p>All registered, active retail stores within your access scope. Each connection requires an approved provider, source company/branch ID and read-only credentials. Nothing is being written to the stores.</p><div className={styles.scroll}><table><thead><tr><th>Branch</th><th>Trading system</th><th>Status</th><th>Last successful sync</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}><td>{row.name}</td><td>Awaiting provider confirmation</td><td><span className={styles.pending}>Not configured</span></td><td>—</td></tr>)}</tbody></table></div><p>Next integration: Touch365, subject to its supported API or reporting export method. Klipboard can be added as a separate connector if required.</p></div>}
      {section==="Finance"&&<div className={styles.panel}><h3>Financial reporting</h3><p>Live financial figures are not connected. Monthly P&amp;L records already captured in the Hub are shown separately below, not as verified Touch365 data.</p>{period!=="Monthly"?<button type="button" onClick={()=>setPeriod("Monthly")}>Show monthly captured P&amp;L</button>:data.sources.pnl===false?<p>Captured P&amp;L source unavailable.</p>:<><p>{captured.length} of {rows.length} selected branches have captured reports. No missing branch is counted as zero.</p><div className={styles.scroll}><table><thead><tr><th>Branch</th><th>Captured turnover</th><th>Captured GP</th><th>Budget turnover</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}><td>{row.name}</td><td>{row.captured_pnl?rand(row.captured_pnl.turnover):"—"}</td><td>{row.captured_pnl?rand(row.captured_pnl.gross_profit):"—"}</td><td>{row.captured_pnl?rand(row.captured_pnl.budget):"—"}</td></tr>)}</tbody></table></div></>}</div>}
      {!["Overview","Connections","Finance"].includes(section)&&<div className={styles.panel}><h3>{section}</h3><p>{sections.find(([title])=>title===section)?.[1]}</p><div className={styles.notice}><b>Awaiting trading-system connection.</b> This section will be populated after the source fields, branch mappings and figures have been verified. No unverified numbers are shown.</div>{section==="Stock & purchasing"&&<><h4>Hub purchase-order activity</h4><div className={styles.scroll}><table><thead><tr><th>Branch</th><th>POs sent</th><th>Of these archived</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}><td>{row.name}</td><td>{num(row.orders)}</td><td>{num(row.archived)}</td></tr>)}</tbody></table></div></>}<button type="button" onClick={()=>setSection("Connections")}>View connection register</button></div>}
    </>}
  </div>;
}
