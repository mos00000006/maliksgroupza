import {dailyChecks,workKinds,workStatuses,sastDay,validDay,workText,workActions,workInsertSql,workRowsSql,workSummarySql,workBindings,workUpdateSql,cycleEvidenceSql} from './checker-daily.mjs';
import {commandSummarySql,commandRowsSql,countSummarySql,supplierExceptionsSql,commandFilters,commandBindings,validReference,validCost,validSupplier,validPolicy} from './checker-command.mjs';
import { env } from 'cloudflare:workers';
import { getHubMember, allowedWorkspaces, canManageAccess, canWrite, canAccessStockOrders, canAccessBuyerWorkspace, type HubMember } from '../access';
import { isFullAccess, isStockManager, canCreate, canTransition, validateStockLines, STOCK_DUTIES } from './stock-domain.mjs';

import {monitorSummarySql,monitorRowsSql,monitorBindings,monitorStatuses,saveMinimumSql,validMinimum} from './checker-monitor.mjs';
import {replenishmentRowsSql,replenishmentBindings,isRetailReplenishment,validateReplenishmentLines,createReplenishmentSql,createReplenishmentLinesSql} from './checker-replenish.mjs';
import {validateExternal,resolveExternal,externalMappingSql,insertExternalLinesSql,externalLookupSql} from './checker-external.mjs';
import {latestClosedMonth,reportMonths,validateSales,resolveSales,salesMappingSql,salesInsertSql,salesBindings,salesRowsSql,salesSummarySql,salesRedistributeSql,salesFilters,redistribution,salesOpenPoSql} from './checker-sales.mjs';
import { searchSql, comparisonSql, barcodeSql } from './checker-domain.mjs';

type Row = Record<string, string | number | null>;
type Work = {name:string;type:string;active:number};
type Assignment = {email:string;branch_name:string;duty:string;active:number};
const clean = (x:unknown, max=160) => String(x??'').trim().slice(0,max);
const err = (message:string,status=400) => Response.json({error:message},{status,headers:{'Cache-Control':'no-store'}});
const out = (data:unknown,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const today = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Johannesburg',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()).replaceAll('-','');

async function authorise(){
  const member = await getHubMember({allowBuyerAccess:true,allowStockOrdersAccess:true});
  if(!member) return null;
  const allLocations = await env.DB.prepare("SELECT name,type,active FROM workspaces WHERE active=1 ORDER BY name").all<Work>();
  const scope = allowedWorkspaces(member);
  const assign = await env.DB.prepare('SELECT email,branch_name,duty,active FROM stock_ops_assignments WHERE lower(email)=lower(?) AND active=1')
    .bind(member.email).all<Assignment>();
  const full = isFullAccess(member);
  const manager = isStockManager(member,'');
  const inScope = (branch:string) => scope===null || scope.some(v=>v.toLowerCase()===branch.toLowerCase());
  const assignments = assign.results.filter(a=>inScope(a.branch_name));
  const locations = allLocations.results.filter(w=>(full||((manager&&inScope(w.name))||assignments.some(a=>a.branch_name.toLowerCase()===w.name.toLowerCase()))));
  return {member,full,manager,assignments,locations,allLocations:allLocations.results,inScope};
}
function permission(ctx:NonNullable<Awaited<ReturnType<typeof authorise>>>,branch:string){
 const entry=ctx.assignments.find(a=>a.branch_name.toLowerCase()===branch.toLowerCase());
 const exists=ctx.locations.some(w=>w.name.toLowerCase()===branch.toLowerCase());
 return {exists,duty:entry?.duty||'',manager:exists&&(ctx.full||(ctx.manager&&ctx.inScope(branch))||entry?.duty==='Stock Manager')};
}
function accessibleDocument(ctx:NonNullable<Awaited<ReturnType<typeof authorise>>>,doc:Row){
 const branch=String(doc.branch_name||''),dest=String(doc.destination_branch||'');
 return permission(ctx,branch).exists || (dest.length>0 && permission(ctx,dest).exists);
}
async function fetchDoc(id:string){
 return env.DB.prepare('SELECT * FROM stock_ops_documents WHERE id=?').bind(id).first<Row>();
}
async function documentWithLines(row:Row){
 const lines=await env.DB.prepare('SELECT * FROM stock_ops_document_lines WHERE document_id=? ORDER BY line_no').bind(row.id).all<Row>();
 const audit=await env.DB.prepare('SELECT * FROM stock_ops_audit WHERE document_id=? ORDER BY id').bind(row.id).all<Row>();
 return {...row,lines:lines.results,audit:audit.results};
}

type WorkItem={id:string;branch_name:string;department:string;kind:string;title:string;due_date:string;assignee:string;status:string;version:number;created_by:string;created_at:string;last_actor:string;last_at:string;last_note:string;evidence:string;submitted_by:string};
function dailyPermission(ctx:NonNullable<Awaited<ReturnType<typeof authorise>>>,branch:string){
 const p=permission(ctx,branch);return {manager:p.manager,allowed:ctx.inScope(branch)&&p.exists&&(p.manager||p.duty==='Stock Controller')};
}
async function dailyAssignees(branch:string,actor:string){
 const rows=await env.DB.prepare("SELECT t.name,t.email,t.role,t.department,t.access_scope,t.workspace_access,a.duty FROM stock_ops_assignments a JOIN team_members t ON lower(t.email)=lower(a.email) AND t.active=1 WHERE a.branch_name=? AND a.active=1 AND a.duty IN ('Stock Controller','Stock Manager') ORDER BY t.email").bind(branch).all<HubMember & {duty:string}>();
 const eligible=rows.results.filter(m=>canWrite(m)&&(allowedWorkspaces(m)===null||allowedWorkspaces(m)?.some(w=>w.toLowerCase()===branch.toLowerCase()))).map(m=>({email:m.email,duty:m.duty}));
 return [...new Map([...eligible,{email:actor,duty:'Current manager'}].map(r=>[r.email.toLowerCase(),r])).values()];
}
export async function GET(req:Request){
 try{
  const ctx=await authorise(); if(!ctx)return err('Your Hub staff login is required.',403);
  if(!ctx.locations.length && !ctx.full)return err('Ask an administrator to assign your stock department and branch.',403);
  const url=new URL(req.url); const branch=clean(url.searchParams.get('branch'));
  if(branch && !ctx.locations.some(w=>w.name===branch))return err('Branch not permitted.',403);
  const kind=clean(url.searchParams.get('kind'));
  const q=clean(url.searchParams.get('q'),80);
  const page=Math.min(1000,Math.max(1,Number.parseInt(url.searchParams.get('page')||'1',10)||1));
  const id=clean(url.searchParams.get('id'),80);
  const mode=url.searchParams.get('mode');
  if(mode==='daily_work'){
   const p=dailyPermission(ctx,branch);
   if(!branch||!p.allowed)return err('Select an authorised stock controller or manager branch.',403);
   const day=url.searchParams.get('day')||sastDay(),filter=url.searchParams.get('status')||'all',department=clean(url.searchParams.get('department'),100).toLowerCase();
   if(!validDay(day)||!workStatuses.includes(filter))return err('Invalid date or work status.');
   const actor=ctx.member.email.toLowerCase(),self=p.manager?'':actor,write=canWrite(ctx.member);
   if(id){
    const row=await env.DB.prepare("SELECT * FROM stock_checker_work WHERE id=? AND branch_name=? AND (?='' OR lower(assignee)=?)").bind(id,branch,self,self).first<WorkItem>();
    if(!row)return err('Work item not found.',404);
    const audit=await env.DB.prepare('SELECT * FROM stock_checker_work_audit WHERE work_id=? ORDER BY seq DESC LIMIT 100').bind(id).all<Row>();
    return out({item:{...row,actions:workActions(row,actor,p.manager,write)},audit:audit.results});
   }
   const managed=p.manager?ctx.locations.filter(w=>dailyPermission(ctx,w.name).allowed&&dailyPermission(ctx,w.name).manager).map(w=>w.name):[branch];
   const [summary,rows]=await env.DB.batch<Row>([env.DB.prepare(workSummarySql).bind(...workBindings(managed,day,self),day),env.DB.prepare(workRowsSql).bind(...workBindings([branch],day,self),filter,filter,department,department,(page-1)*50)]);
   const assignees=p.manager&&write?await dailyAssignees(branch,actor):[];
   return out({summary:summary.results,rows:rows.results.slice(0,50),more:rows.results.length>50,assignees,manager_view:p.manager,can_manage:p.manager&&write,day,today:sastDay(),actor});
  }
  if(mode==='command_report'){
   const permitted=ctx.locations.filter(w=>ctx.inScope(w.name)&&permission(ctx,w.name).manager).map(w=>w.name);
   if(!permitted.length|| (branch&&!permitted.includes(branch)))return err('Stock manager access required.',403);
   const branches=branch?[branch]:permitted,category=clean(url.searchParams.get('category'),80).toLowerCase(),filter=clean(url.searchParams.get('status'))||'all';
   if(!commandFilters.includes(filter))return err('Invalid command filter.');
   const now=new Date().toISOString(),period=latestClosedMonth(),since=new Date(Date.now()-30*86400000).toISOString();
   const args=commandBindings(branches,period,now,category);
   const [summary,rows,counts]=await env.DB.batch<Row>([env.DB.prepare(commandSummarySql).bind(...args),env.DB.prepare(commandRowsSql).bind(...args,filter,filter,filter,filter,filter,q.toLowerCase(),q.toLowerCase(),q.toLowerCase(),(page-1)*50),env.DB.prepare(countSummarySql).bind(JSON.stringify(branches),since,now,category,category)]);
   const buyerChecked=canAccessBuyerWorkspace(ctx.member)&&ctx.member.role!=='Buyer';
   const supplier=buyerChecked?await env.DB.prepare(supplierExceptionsSql).bind(new Date(Date.now()+7200000).toISOString().slice(0,10),JSON.stringify(branches)).all<Row>():null;
   return out({summary:summary.results,rows:rows.results.slice(0,50),more:rows.results.length>50,counts:counts.results,supplier:supplier?.results.slice(0,100)??null,supplier_more:(supplier?.results.length??0)>100,branches:permitted,can_edit:canWrite(ctx.member),period,checked_at:now});
  }
  if(mode==='command_policy'){
   if(!branch||!ctx.inScope(branch)||!permission(ctx,branch).manager)return err('Stock manager access required.',403);
   const supplier=url.searchParams.get('supplier');if(!validSupplier(supplier))return err('Choose a supplier.');
   const policy=await env.DB.prepare('SELECT lead_days AS leadDays,safety_days AS safetyDays,review_days AS reviewDays,pack,reference,created_by,created_at FROM stock_checker_policy_history WHERE branch_name=? AND supplier=? COLLATE NOCASE ORDER BY seq DESC LIMIT 1').bind(branch,supplier.trim()).first<Row>();
   return out({policy,can_edit:canWrite(ctx.member)});
  }
  if(mode==='sales_report'||mode==='sales_history'||mode==='sales_donors'){
   if(!branch||!ctx.inScope(branch)||!permission(ctx,branch).exists)return err('Select an authorised branch.',403);
   const period=clean(url.searchParams.get('period'),7),current=latestClosedMonth();
   try{reportMonths(period);if(period>current)throw Error('Choose a completed month.');}catch(e){return err(e instanceof Error?e.message:'Invalid report period.');}
   if(mode==='sales_history'){
    const r=await env.DB.prepare('SELECT id,period,source,imported_at,imported_by,row_count FROM stock_checker_sales_imports WHERE branch_name=? AND period=? ORDER BY seq DESC LIMIT 51 OFFSET ?').bind(branch,period,(page-1)*50).all<Row>();
    return out({imports:r.results.slice(0,50),more:r.results.length>50});
   }
   if(mode==='sales_donors'){
    const productId=Number(url.searchParams.get('product_id'));
    if(!Number.isSafeInteger(productId)||productId<1)return err('Select a catalogue product.');
    if(period!==current)return out({rows:[]});
    const permitted=ctx.locations.filter(w=>ctx.inScope(w.name)).map(w=>w.name);
    type DonorRow={branch_name:string;qty_milli:number|null;excess_milli:number|null;reorder_milli:number|null};
    const r=await env.DB.prepare(salesRedistributeSql).bind(...salesBindings(period,permitted,productId,true)).all<DonorRow>();
    return out({rows:redistribution(r.results,branch)});
   }
   const filter=clean(url.searchParams.get('status'))||'all';if(!salesFilters.includes(filter))return err('Invalid sales filter.');
   const args=salesBindings(period,[branch],0,period===current,q.toLowerCase(),clean(url.searchParams.get('category'),80).toLowerCase(),clean(url.searchParams.get('supplier'),100).toLowerCase());
   const [summary,rows]=await env.DB.batch<Row>([env.DB.prepare(salesSummarySql).bind(...args),env.DB.prepare(salesRowsSql).bind(...args,filter,filter,filter,filter,filter,(page-1)*50)]);
   const visible=rows.results.slice(0,50);
   // A Buyer may see only their own orders, which is not a complete branch PO check.
   const poChecked=canAccessBuyerWorkspace(ctx.member)&&ctx.member.role!=='Buyer';
   const poRows=poChecked&&visible.length?await env.DB.prepare(salesOpenPoSql).bind(branch,JSON.stringify(visible.map(r=>String(r.code)))).all<{code:string;po_count:number}>():{results:[]};
   const poCounts=new Map(poRows.results.map(r=>[r.code,r.po_count]));
   return out({summary:summary.results[0],rows:visible.map(r=>({...r,po_count:poChecked?(poCounts.get(String(r.code).toLowerCase())??0):null})),po_checked:poChecked,more:rows.results.length>50,can_import:canWrite(ctx.member)&&permission(ctx,branch).manager,current:period===current,checked_at:new Date().toISOString()});
  }
  if(url.searchParams.get('mode')==='external_history'){
   if(!branch||!ctx.inScope(branch)||!permission(ctx,branch).exists)return err('Select an authorised branch.',403);
   const r=await env.DB.prepare('SELECT id,branch_name,source,external_branch,as_of,imported_at,imported_by,row_count FROM stock_checker_external_imports WHERE branch_name=? ORDER BY imported_at DESC,id DESC LIMIT 51 OFFSET ?').bind(branch,(page-1)*50).all<Row>();
   return out({imports:r.results.slice(0,50),more:r.results.length>50,can_import:canWrite(ctx.member)&&permission(ctx,branch).manager});
  }
  if(url.searchParams.get('mode')==='external_lookup'){
   const productId=Number(url.searchParams.get('product_id'));
   if(!Number.isSafeInteger(productId)||productId<1)return err('Select a catalogue product.');
   const permitted=ctx.locations.filter(w=>ctx.inScope(w.name)).map(w=>w.name);
   const r=await env.DB.prepare(externalLookupSql).bind(productId,JSON.stringify(permitted)).all<Row>();
   return out({rows:r.results.slice(0,200),more:r.results.length>200});
  }
  if(url.searchParams.get('mode')==='checker_replenish'){
   const location=ctx.locations.find(w=>w.name===branch);
   if(!location||!ctx.inScope(branch)||!isRetailReplenishment(location.name,location.type))return err('Select an authorised retail branch.',403);
   const result=await env.DB.prepare(replenishmentRowsSql).bind(...replenishmentBindings(branch,q.toLowerCase(),clean(url.searchParams.get('category'),80).toLowerCase(),(page-1)*50)).all<Row>();
   return out({rows:result.results.slice(0,50),more:result.results.length>50,page,can_submit:canWrite(ctx.member)&&permission(ctx,branch).manager&&canAccessStockOrders(ctx.member),checked_at:new Date().toISOString()});
  }
  if(url.searchParams.get('mode')==='checker_monitor'){
   if(!branch||!permission(ctx,branch).exists)return err('Select an authorised branch.',403);
   const filter=clean(url.searchParams.get('status'))||'all';
   if(!monitorStatuses.includes(filter))return err('Invalid monitoring filter.');
   const args=monitorBindings(branch,q.toLowerCase(),clean(url.searchParams.get('category'),80).toLowerCase());
   const [summary,rows]=await env.DB.batch<Row>([env.DB.prepare(monitorSummarySql).bind(...args),env.DB.prepare(monitorRowsSql).bind(...args,filter,filter,(page-1)*50)]);
   return out({summary:summary.results,rows:rows.results.slice(0,50),more:rows.results.length>50,page,can_edit:canWrite(ctx.member)&&permission(ctx,branch).manager,checked_at:new Date().toISOString()});
  }
  if(url.searchParams.get('mode')==='checker_requests'){
   const permitted=JSON.stringify(ctx.locations.map(w=>w.name));
   const result=await env.DB.prepare(`SELECT r.*,d.status AS transfer_status,d.document_number AS transfer_number,d.created_by AS transfer_creator,d.reviewed_by AS transfer_reviewer,d.received_by,d.received_at,d.decision_note AS transfer_note FROM stock_checker_requests r LEFT JOIN stock_ops_documents d ON d.id=r.id WHERE (r.source_branch IN (SELECT value FROM json_each(?)) OR r.destination_branch IN (SELECT value FROM json_each(?))) AND (?='' OR r.source_branch=? OR r.destination_branch=?) AND (?='' OR r.id=?) ORDER BY r.created_at DESC,r.id DESC LIMIT 51 OFFSET ?`).bind(permitted,permitted,branch,branch,branch,id,id,id?0:(page-1)*50).all<Row>();
   const requests=result.results.slice(0,50).map(r=>{const source=permission(ctx,String(r.source_branch)),dest=permission(ctx,String(r.destination_branch)),actor=ctx.member.email.toLowerCase(),write=canWrite(ctx.member);return {...r,can_review:write&&source.manager&&String(r.created_by).toLowerCase()!==actor&&r.status==='Submitted',can_transfer_review:write&&source.manager&&r.transfer_status==='Submitted'&&String(r.transfer_creator).toLowerCase()!==actor,can_dispatch:write&&source.exists&&(source.manager||source.duty==='DC / Transfers')&&r.transfer_status==='Approved'&&!r.dispatched_at,can_receive:write&&dest.exists&&(dest.manager||['Receiving / GRV','DC / Transfers'].includes(dest.duty))&&r.transfer_status==='Approved'&&!!r.dispatched_at&&String(r.transfer_creator).toLowerCase()!==actor&&String(r.transfer_reviewer).toLowerCase()!==actor};});
   const lines=id&&requests.length?await env.DB.prepare('SELECT * FROM stock_checker_request_lines WHERE request_id=? ORDER BY product_code').bind(id).all<Row>():{results:[]};
   return out({requests,lines:lines.results,more:result.results.length>50,can_create:canWrite(ctx.member)&&!!branch&&permission(ctx,branch).exists});
  }
  if(url.searchParams.get('mode')==='checker_search'){
   const term=q.toLowerCase();
   if(!term)return out({products:[],more:false});
   const result=await env.DB.prepare(searchSql).bind(term,term,term,term,term).all<Row>();
   return out({products:result.results.slice(0,40),more:result.results.length>40});
  }
  if(url.searchParams.get('mode')==='checker_barcode'){
   const raw=url.searchParams.get('q')||'';
   if(raw.length>80||!raw.trim()||/[\u0000-\u001f\u007f]/.test(raw.trim())||/^(?:[a-z][a-z0-9+.-]*:\/\/|www\.)/i.test(raw.trim()))return err('Enter a valid product barcode or reference.');
   const term=raw.trim().toLowerCase();
   const result=await env.DB.prepare(barcodeSql).bind(term,term).all<Row>();
   return out({products:result.results.slice(0,40),more:result.results.length>40});
  }
  if(url.searchParams.get('mode')==='checker_compare'){
   const productId=Number(url.searchParams.get('product_id'));
   if(!Number.isSafeInteger(productId)||productId<1)return err('Select a catalogue product.');
   const product=await env.DB.prepare('SELECT id,code,name,category,source_sku FROM catalogue_products WHERE id=? AND active=1').bind(productId).first<Row>();
   if(!product)return err('Product is no longer active.',404);
   // Never accept a client-provided list of branches. Derive scope from the authenticated member.
   const permitted=ctx.locations.filter(w=>ctx.inScope(w.name)).map(w=>w.name);
   const result=await env.DB.prepare(comparisonSql).bind(productId,productId,JSON.stringify(permitted)).all<Row>();
   return out({product,branches:result.results,checked_at:new Date().toISOString()});
  }
  if(url.searchParams.get('mode')==='products'){
   const totalRow=await env.DB.prepare(`SELECT COUNT(*) AS n FROM catalogue_products WHERE active=1 AND (lower(name) LIKE ? OR lower(code) LIKE ?)`)
     .bind(`%${q.toLowerCase()}%`,`%${q.toLowerCase()}%`).first<{n:number}>();
   const products=await env.DB.prepare(`SELECT id,code,name,category FROM catalogue_products WHERE active=1 AND (lower(name) LIKE ? OR lower(code) LIKE ?) ORDER BY name LIMIT 40 OFFSET ?`)
     .bind(`%${q.toLowerCase()}%`,`%${q.toLowerCase()}%`,(page-1)*40).all<Row>();
   return out({products:products.results,product_page:page,product_total:Number(totalRow?.n||0)});
  }
  const selectedWorkspaces=ctx.locations.map(w=>w.name);
  const branchFilter=branch? [branch] : selectedWorkspaces;
  const where=ctx.full&&!branch?'':`WHERE branch_name IN (${branchFilter.map(()=>'?').join(',')}) OR destination_branch IN (${branchFilter.map(()=>'?').join(',')})`;
  const documentsQuery=env.DB.prepare(`SELECT * FROM stock_ops_documents ${where} ORDER BY created_at DESC LIMIT 300`);
  const docs=await (where?documentsQuery.bind(...branchFilter,...branchFilter):documentsQuery).all<Row>();
  const visible=docs.results.filter(d=>accessibleDocument(ctx,d)&&(!branch||(String(d.branch_name)===branch||String(d.destination_branch)===branch))&&(!kind||String(d.kind)===kind))
    .map(d=>({...d,can_approve:permission(ctx,String(d.branch_name)).manager&&String(d.created_by)!==ctx.member.email,
      can_receive:(permission(ctx,String(d.destination_branch)).exists&&(permission(ctx,String(d.destination_branch)).manager||['Receiving / GRV','DC / Transfers'].includes(permission(ctx,String(d.destination_branch)).duty)))&&String(d.created_by)!==ctx.member.email&&String(d.reviewed_by)!==ctx.member.email}));
  const selected=id?visible.find(d=>d.id===id):undefined;
  const assignments=canManageAccess(ctx.member)?await env.DB.prepare('SELECT email,branch_name,duty,active FROM stock_ops_assignments ORDER BY branch_name,email').all<Assignment>():{results:[] as Assignment[]};
  return out({me:{email:ctx.member.email,name:ctx.member.name,role:ctx.member.role,full:ctx.full,manager:ctx.manager,can_assign:canManageAccess(ctx.member)},locations:ctx.locations.map(w=>({name:w.name,type:w.type})),assignments:assignments.results,my_assignments:ctx.assignments,documents:visible,document:selected?await documentWithLines(selected):null,notice:'Stock posting activates only after verified opening stock by branch. No accounting or sales integration is enabled.'});
 }catch(e){return err('Stock Operations could not load. Confirm the required stock migrations (0022, 0056, 0057, 0072–0077) were applied.',503);}
}

export async function POST(req:Request){
 try{
  if(!req.headers.get('content-type')?.toLowerCase().includes('application/json'))return err('Use JSON for stock operations.',415);
  const origin=req.headers.get('origin');if(origin&&new URL(origin).origin!==new URL(req.url).origin)return err('Origin is not trusted.',403);
  const raw=await req.text();if(raw.length>90000)return err('Document is too large.',413);
  const body=JSON.parse(raw) as Record<string,unknown>;
  const ctx=await authorise();if(!ctx)return err('Hub access required.',403);
  const action=clean(body.action,20);
  if(!canWrite(ctx.member))return err('Read-only Hub users cannot change stock documents.',403);
  if(action==='daily_generate'||action==='daily_create'||action==='daily_action'){
   const branch=clean(body.branch_name),p=dailyPermission(ctx,branch),actor=ctx.member.email.toLowerCase(),now=new Date().toISOString();
   if(!branch||!p.allowed||!ctx.locations.some(w=>w.name===branch))return err('Stock controller branch access required.',403);
   if(action==='daily_action'){
    const id=clean(body.id,80),transition=clean(body.transition,20);
    if(!Number.isSafeInteger(body.version)||!workText(body.note,4,1000))return err('Enter a supporting note and valid revision.');
    const row=await env.DB.prepare('SELECT * FROM stock_checker_work WHERE id=? AND branch_name=?').bind(id,branch).first<WorkItem>();
    if(!row||(!p.manager&&row.assignee.toLowerCase()!==actor))return err('Work item not found.',404);
    if(row.version!==body.version)return err('Work item changed. Refresh and try again.',409);
    if(!workActions(row,actor,p.manager,true).includes(transition))return err('This action is not permitted.',403);
    let status=row.status,assignee=row.assignee,evidence=row.evidence,submitted=row.submitted_by;
    if(transition==='submit'){
     if(!workText(body.evidence,4,200))return err('Enter a finding, document or count reference (4–200 characters).');
     evidence=body.evidence.trim();status='Submitted';submitted=actor;
    }else if(transition==='verify'){status='Verified';}
    else if(transition==='reopen'){status='Pending';evidence='';submitted='';}
    else if(transition==='cancel'){status='Cancelled';}
    else if(transition==='reassign'){
     assignee=clean(body.assignee,160).toLowerCase();const choices=await dailyAssignees(branch,actor);
     if(!choices.some(a=>a.email.toLowerCase()===assignee)||assignee===row.assignee.toLowerCase())return err('Select a different authorised stock employee.');
    }
    if(row.kind==='Cycle count'&&(transition==='submit'||transition==='verify')){
     const approved=await env.DB.prepare(cycleEvidenceSql).bind(branch,evidence,row.department,row.created_at).first<Row>();
     if(!approved)return err('Enter an approved Cycle stock-count reference for this branch and department, approved after the plan was created.',409);
     evidence=String(approved.reference);
     const used=await env.DB.prepare("SELECT id FROM stock_checker_work WHERE branch_name=? AND kind='Cycle count' AND evidence=? COLLATE NOCASE AND status IN ('Submitted','Verified') AND id<>?").bind(branch,evidence,id).first<Row>();if(used)return err('This cycle count reference is already linked to another work item.',409);
    }
    const saved=await env.DB.prepare(workUpdateSql).bind(status,assignee,actor,now,body.note.trim(),evidence,submitted,id,branch,row.version,row.status).run();
    if(!saved.meta.changes)return err('Work item changed. Refresh and try again.',409);
    return out({saved:true});
   }
   if(!p.manager)return err('Stock manager access required to assign work.',403);
   const day=body.due_date,department=body.department,assignee=clean(body.assignee,160).toLowerCase();
   if(!validDay(day)||day<sastDay()||!workText(department,1,100))return err('Choose today or a future due date and department.');
   const choices=await dailyAssignees(branch,actor);
   if(!choices.some(a=>a.email.toLowerCase()===assignee))return err('Choose an active branch stock employee.');
   if(action==='daily_generate'){
    const result=await env.DB.batch(dailyChecks.map(c=>env.DB.prepare(workInsertSql).bind(crypto.randomUUID(),branch,department.trim(),'Daily',c.key,c.title,day,assignee,actor,now,actor,now,'Daily departmental checklist generated.')));
    return out({created:result.reduce((n,r)=>n+(r.meta.changes||0),0)},201);
   }
   if(typeof body.kind!=='string'||!workKinds.includes(body.kind)||!workText(body.title,4,200))return err('Choose a valid work type and enter a description.');
   // Client-supplied UUID makes retry after an uncertain response idempotent.
   if(typeof body.client_id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.client_id))return err('Invalid work request reference.');
   const saved=await env.DB.prepare(workInsertSql).bind(body.client_id,branch,department.trim(),body.kind,'',body.title.trim(),day,assignee,actor,now,actor,now,'Work assigned.').run();
   if(!saved.meta.changes){const existing=await env.DB.prepare('SELECT id FROM stock_checker_work WHERE id=? AND branch_name=? AND created_by=? AND kind=? AND department=? AND title=? AND due_date=? AND assignee=?').bind(body.client_id,branch,actor,body.kind,department.trim(),body.title.trim(),day,assignee).first<Row>();if(!existing)return err('Request reference already used.',409);}
   return out({created:saved.meta.changes||0,id:body.client_id},201);
  }
  if(action==='command_cost'||action==='command_policy'){
   const branch=clean(body.branch_name);
   if(!ctx.locations.some(w=>w.name===branch)||!ctx.inScope(branch)||!permission(ctx,branch).manager)return err('Stock manager access required.',403);
   if(!validReference(body.reference))return err('Enter a source or reason (4–160 characters).');
   const now=new Date().toISOString(),actor=ctx.member.email;
   if(action==='command_cost'){
    if(typeof body.product_id!=='number'||!Number.isSafeInteger(body.product_id)||body.product_id<1||!validCost(body.unit_cost_cents))return err('Enter a valid product and cost in cents.');
    const saved=await env.DB.prepare('INSERT INTO stock_checker_cost_history(branch_name,product_id,unit_cost_cents,reference,created_by,created_at) SELECT ?,p.id,?,?,?,? FROM catalogue_products p JOIN stock_inventory_balances b ON b.catalogue_product_id=p.id AND b.branch_name=? JOIN stock_inventory_branches a ON a.branch_name=b.branch_name AND a.active=1 WHERE p.id=?').bind(branch,body.unit_cost_cents,body.reference.trim(),actor,now,branch,body.product_id).run();
    if(!saved.meta.changes)return err('No recorded active branch balance for this product.',409);
   }else{
    if(!validSupplier(body.supplier)||!validPolicy(body))return err('Enter a valid supplier and policy.');
    await env.DB.prepare('INSERT INTO stock_checker_policy_history(branch_name,supplier,lead_days,safety_days,review_days,pack,reference,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?)').bind(branch,body.supplier.trim(),Number(body.leadDays),Number(body.safetyDays),Number(body.reviewDays),Number(body.pack),body.reference.trim(),actor,now).run();
   }
   return out({saved:true},201);
  }
  if(action==='sales_preview'||action==='sales_commit'){
   const branch=clean(body.branch_name);
   if(!ctx.locations.some(w=>w.name===branch)||!ctx.inScope(branch)||!permission(ctx,branch).manager)return err('An authorised branch stock manager is required.',403);
   let data:ReturnType<typeof validateSales>,mapped:ReturnType<typeof resolveSales>;
   try{data=validateSales(body);const matches=await env.DB.prepare(salesMappingSql).bind(JSON.stringify(data.lines)).all<{line_index:number;id:number;code:string;name:string}>();mapped=resolveSales(data.lines,matches.results);}catch(e){return err(e instanceof Error?e.message:'Invalid sales report.');}
   if(action==='sales_preview')return out({mapped});
   const id=clean(body.client_request_id,64),actor=ctx.member.email;
   if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)||!Array.isArray(body.expected_ids)||JSON.stringify(body.expected_ids)!==JSON.stringify(mapped.map(l=>l.catalogue_product_id)))return err('Preview current product mapping before importing.',409);
   const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([branch,data,mapped.map(l=>l.catalogue_product_id)]))))).map(b=>b.toString(16).padStart(2,'0')).join('');
   const lookup=()=>env.DB.prepare('SELECT id,branch_name,imported_by,fingerprint FROM stock_checker_sales_imports WHERE id=?').bind(id).first<Row>();
   const existing=await lookup();if(existing)return existing.branch_name===branch&&existing.imported_by===actor&&existing.fingerprint===fingerprint?out({id,duplicate:true}):err('Import reference already used.',409);
   try{await env.DB.batch([env.DB.prepare('INSERT INTO stock_checker_sales_imports(id,branch_name,period,source,imported_at,imported_by,row_count,fingerprint) VALUES(?,?,?,?,?,?,?,?)').bind(id,branch,data.period,data.source,new Date().toISOString(),actor,mapped.length,fingerprint),env.DB.prepare(salesInsertSql).bind(id,JSON.stringify(mapped))]);}catch(e){const retry=await lookup();if(retry&&retry.branch_name===branch&&retry.imported_by===actor&&retry.fingerprint===fingerprint)return out({id,duplicate:true});throw e;}
   return out({id},201);
  }
  if(action==='external_preview'||action==='external_commit'){
   const branch=clean(body.branch_name);
   if(!ctx.locations.some(w=>w.name===branch)||!ctx.inScope(branch)||!permission(ctx,branch).manager)return err('An authorised branch stock manager is required.',403);
   let data:ReturnType<typeof validateExternal>,mapped:ReturnType<typeof resolveExternal>;
   try{data=validateExternal(body);}catch(e){return err(e instanceof Error?e.message:'Invalid stock import.');}
   const matches=await env.DB.prepare(externalMappingSql).bind(JSON.stringify(data.lines)).all<{line_index:number;id:number;code:string;name:string}>();
   try{mapped=resolveExternal(data.lines,matches.results);}catch(e){return err(e instanceof Error?e.message:'Invalid product mapping.');}
   if(action==='external_preview')return out({mapped});
   const id=clean(body.client_request_id,64),actor=ctx.member.email;
   if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)||!Array.isArray(body.expected_ids)||JSON.stringify(body.expected_ids)!==JSON.stringify(mapped.map(l=>l.catalogue_product_id)))return err('Preview the current product mapping before importing.',409);
   const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([branch,data,mapped.map(l=>l.catalogue_product_id)]))))).map(b=>b.toString(16).padStart(2,'0')).join('');
   const lookup=()=>env.DB.prepare('SELECT id,branch_name,imported_by,fingerprint FROM stock_checker_external_imports WHERE id=?').bind(id).first<Row>();
   const existing=await lookup();
   if(existing)return existing.branch_name===branch&&existing.imported_by===actor&&existing.fingerprint===fingerprint?out({id,duplicate:true}):err('Import reference already used.',409);
   try{await env.DB.batch([env.DB.prepare('INSERT INTO stock_checker_external_imports(id,branch_name,source,external_branch,as_of,imported_at,imported_by,row_count,fingerprint) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,branch,data.source,data.external_branch,data.as_of,new Date().toISOString(),actor,mapped.length,fingerprint),env.DB.prepare(insertExternalLinesSql).bind(id,JSON.stringify(mapped))]);}catch(e){const retry=await lookup();if(retry&&retry.branch_name===branch&&retry.imported_by===actor&&retry.fingerprint===fingerprint)return out({id,duplicate:true});throw e;}
   return out({id},201);
  }
  if(action==='replenish_submit'){
   const branch=clean(body.branch_name),location=ctx.locations.find(w=>w.name===branch),requestId=clean(body.client_request_id,64),notes=clean(body.notes,600),priority=clean(body.priority);
   if(!location||!ctx.inScope(branch)||!isRetailReplenishment(location.name,location.type)||!permission(ctx,branch).manager||!canAccessStockOrders(ctx.member))return err('Authorised retail branch manager with Stock Orders access required.',403);
   if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)||!notes||!['Low','Normal','High','Urgent'].includes(priority))return err('Enter a request reference, priority and reason.');
   let lines:ReturnType<typeof validateReplenishmentLines>;
   try{lines=validateReplenishmentLines(body.lines);}catch(e){return err(e instanceof Error?e.message:'Invalid requisition lines.');}
   const number=`PB-SO-SC-${requestId.toUpperCase()}`,actor=ctx.member.email,now=new Date().toISOString(),orderDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Johannesburg',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
   const lookup=()=>env.DB.prepare('SELECT id,stock_order_number,branch_workspace,requested_by_email,status FROM branch_stock_orders WHERE stock_order_number=?').bind(number).first<Row>();
   const existing=await lookup();
   if(existing)return existing.branch_workspace===branch&&existing.requested_by_email===actor?out({order:existing,duplicate:true}):err('Request reference already used.',409);
   const json=JSON.stringify(lines);
   await env.DB.batch([env.DB.prepare(createReplenishmentSql).bind(branch,branch,json,number,branch,actor,ctx.member.name,orderDate,priority,notes,now,now,now),env.DB.prepare(createReplenishmentLinesSql).bind(json,number,branch,actor)]);
   const saved=await lookup();
   if(!saved||saved.branch_workspace!==branch||saved.requested_by_email!==actor)return err('Stock, policy or open orders changed. Refresh recommendations before submitting.',409);
   return out({order:saved},201);
  }
  if(action==='minimum_save'){
   const branch=clean(body.branch_name),productId=body.product_id,minimum=body.minimum_milli,reason=clean(body.reason,600);
   if(!ctx.locations.some(w=>w.name===branch)||!permission(ctx,branch).manager)return err('Only an authorised branch stock manager may change minimums.',403);
   if(typeof productId!=='number'||!Number.isSafeInteger(productId)||productId<1||!validMinimum(minimum)||!reason)return err('Enter a valid product, positive minimum or disable, and reason.');
   const product=await env.DB.prepare('SELECT id FROM catalogue_products WHERE id=? AND active=1').bind(productId).first<Row>();
   if(!product)return err('Product is no longer active.',404);
   await env.DB.prepare(saveMinimumSql).bind(branch,productId,minimum,ctx.member.email,new Date().toISOString(),reason).run();
   return out({ok:true});
  }
  if(action==='request_create'){
   const dest=clean(body.destination_branch),source=clean(body.source_branch),id=clean(body.client_request_id,64),notes=clean(body.notes,600);
   if(!ctx.locations.some(w=>w.name===dest)||!ctx.locations.some(w=>w.name===source)||source===dest)return err('Select two different authorised branches.',403);
   if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)||!notes)return err('Request ID and reason are required.');
   const existing=await env.DB.prepare('SELECT id,created_by,source_branch,destination_branch FROM stock_checker_requests WHERE id=?').bind(id).first<Row>();
   if(existing)return existing.created_by===ctx.member.email&&existing.source_branch===source&&existing.destination_branch===dest?out({ok:true,id,duplicate:true}):err('Request ID already exists.',409);
   if(!Array.isArray(body.lines)||body.lines.length<1||body.lines.length>40)return err('Select 1–40 catalogue products.');
   const lines=body.lines.map((l:{catalogue_product_id:unknown;qty_milli:unknown})=>({catalogue_product_id:Number(l?.catalogue_product_id),qty_milli:Number(l?.qty_milli)}));
   if(lines.some(l=>!Number.isSafeInteger(l.catalogue_product_id)||l.catalogue_product_id<1||!Number.isSafeInteger(l.qty_milli)||l.qty_milli<1||l.qty_milli>1000000000)||new Set(lines.map(l=>l.catalogue_product_id)).size!==lines.length)return err('Select unique catalogue products and valid quantities.');
   const ids=lines.map(l=>l.catalogue_product_id);
   const products=await env.DB.prepare('SELECT id,code,name FROM catalogue_products WHERE active=1 AND id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(ids)).all<{id:number;code:string;name:string}>();
   const lookup=new Map(products.results.map(p=>[p.id,p]));if(ids.some(i=>!lookup.has(i)))return err('Request contains inactive catalogue products.',409);
   const now=new Date().toISOString(),number=`REQ-${today()}-${id.toUpperCase()}`;
   await env.DB.batch([env.DB.prepare('INSERT INTO stock_checker_requests(id,request_number,source_branch,destination_branch,created_by,created_at,notes) VALUES(?,?,?,?,?,?,?)').bind(id,number,source,dest,ctx.member.email,now,notes),...lines.map(l=>{const p=lookup.get(l.catalogue_product_id)!;return env.DB.prepare('INSERT INTO stock_checker_request_lines(request_id,catalogue_product_id,product_code,product_name,qty_milli) VALUES(?,?,?,?,?)').bind(id,p.id,p.code,p.name,l.qty_milli);})]);
   return out({ok:true,id},201);
  }
  if(['request_accept','request_reject','request_dispatch'].includes(action)){
   const id=clean(body.id,80),note=clean(body.note,600),actor=ctx.member.email,now=new Date().toISOString();
   const row=await env.DB.prepare('SELECT * FROM stock_checker_requests WHERE id=?').bind(id).first<Row>();
   if(!row)return err('Request not found.',404);
   const rights=permission(ctx,String(row.source_branch));
   if(!rights.exists)return err('Only authorised source branch staff may act on this request.',403);
   if(!note)return err('Enter a decision note or dispatch reference.');
   let result:Row|null;
   if(action==='request_dispatch'){
    if(!(rights.manager||rights.duty==='DC / Transfers'))return err('Source manager or transfer duty required.',403);
    result=await env.DB.prepare(`UPDATE stock_checker_requests SET dispatched_by=?,dispatched_at=?,dispatch_reference=? WHERE id=? AND status='Accepted' AND dispatched_at='' AND EXISTS(SELECT 1 FROM stock_ops_documents WHERE id=? AND status='Approved') RETURNING *`).bind(actor,now,note,id,id).first<Row>();
   }else{
    if(!rights.manager||String(row.created_by).toLowerCase()===actor.toLowerCase())return err('A different authorised source manager must review.',403);
    if(action==='request_accept'&&!ctx.allLocations.some(w=>w.name===row.destination_branch))return err('Destination branch is inactive.',409);
    result=await env.DB.prepare(`UPDATE stock_checker_requests SET status=?,reviewed_by=?,reviewed_at=?,decision_note=? WHERE id=? AND status='Submitted' RETURNING *`).bind(action==='request_accept'?'Accepted':'Rejected',actor,now,note,id).first<Row>();
   }
   if(!result)return err('Request changed or is not ready for that action. Refresh.',409);
   return out({ok:true,id});
  }
  if(action==='assign'){
   if(!canManageAccess(ctx.member))return err('Only Hub administrators assign stock duties.',403);
   const email=clean(body.email).toLowerCase(), branch=clean(body.branch_name),duty=clean(body.duty);
   if(!ctx.allLocations.some(w=>w.name===branch)||!STOCK_DUTIES.includes(duty))return err('Select a real workspace and stock duty.');
   const staff=await env.DB.prepare('SELECT name,email,role,department,access_scope,workspace_access FROM team_members WHERE lower(email)=? AND active=1').bind(email).first<HubMember>();
   if(!staff||staff.role==='Human Resource (HR)')return err('Select an invited, active non-HR staff member.',403);
   const staffScope=allowedWorkspaces(staff);
   if(staffScope!==null&&!staffScope.some(x=>x.toLowerCase()===branch.toLowerCase()))return err('Assign this branch to the employee in Hub Team Members first.',409);
   if(!ctx.full && !ctx.inScope(branch))return err('Outside your branch.',403);
   const enabled=body.active!==false?1:0;
   await env.DB.prepare(`INSERT INTO stock_ops_assignments(email,branch_name,duty,assigned_by,assigned_at,active) VALUES(?,?,?,?,?,?)
     ON CONFLICT(email,branch_name) DO UPDATE SET duty=excluded.duty,assigned_by=excluded.assigned_by,assigned_at=excluded.assigned_at,active=excluded.active`)
     .bind(email,branch,duty,ctx.member.email,new Date().toISOString(),enabled).run();
   return out({ok:true});
  }
  if(action==='create'){
   const kind=clean(body.kind),branch=clean(body.branch_name),dest=clean(body.destination_branch);
   const rights=permission(ctx,branch);
   if(!rights.exists)return err('You are not assigned to this branch.',403);
   if(!canCreate(kind,rights.duty,rights.manager))return err('Your stock duty cannot create this document.',403);
   if(kind==='TRANSFER'&&(!dest||dest===branch||!ctx.allLocations.some(w=>w.name===dest)))return err('Select another valid destination branch.');
   if(kind!=='TRANSFER'&&dest)return err('Destination is only used for transfers.');
   const ref=clean(body.external_reference,90),supplier=clean(body.supplier,100),invoice=clean(body.supplier_invoice,100);
   if((kind==='GRV'||kind==='SUPPLIER_RETURN')&&(!supplier||!ref))return err('Supplier and delivery/return reference are required.');
   if((kind==='ADJUSTMENT'||kind==='COUNT')&&!clean(body.notes,600))return err('A reason or count-sheet reference is required.');
   const lines=validateStockLines(body.lines,kind);
   const productIds=lines.map(l=>l.catalogue_product_id);
   const fetched=await env.DB.prepare(`SELECT id,code,name FROM catalogue_products WHERE active=1 AND id IN (${productIds.map(()=>'?').join(',')})`).bind(...productIds).all<{id:number,code:string,name:string}>();
   const lookup=new Map(fetched.results.map(r=>[Number(r.id),r]));
   if(productIds.some(id=>!lookup.has(id)))return err('One or more catalogue products are inactive or missing.',409);
   const requestId=clean(body.client_request_id,64);
   if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId))return err('Valid unique request ID required.');
   const dupe=await env.DB.prepare('SELECT id FROM stock_ops_documents WHERE created_by=? AND client_request_id=?').bind(ctx.member.email,requestId).first<{id:string}>();
   if(dupe)return out({ok:true,duplicate:true,document:await documentWithLines((await fetchDoc(dupe.id))!)});
   const id=crypto.randomUUID(),date=today(),code=kind==='SUPPLIER_RETURN'?'RTN':kind==='ADJUSTMENT'?'ADJ':kind==='TRANSFER'?'TRF':kind==='COUNT'?'CNT':'GRV';
   const number=`ST-${code}-${date}-${id.slice(0,8).toUpperCase()}`,now=new Date().toISOString();
   const statements=[env.DB.prepare(`INSERT INTO stock_ops_documents(id,document_number,client_request_id,kind,branch_name,destination_branch,status,external_reference,supplier,supplier_invoice,driver_name,time_in,time_out,labelled,labelled_by,notes,created_by,created_at,last_action_by)
     VALUES(?,?,?,?,?,?,'Draft',?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id,number,requestId,kind,branch,dest,ref,supplier,invoice,clean(body.driver_name),clean(body.time_in,12),clean(body.time_out,12),body.labelled==='Yes'?'Yes':'No',clean(body.labelled_by),clean(body.notes,600),ctx.member.email,now,ctx.member.email),
     ...lines.map((line,i)=>{const p=lookup.get(line.catalogue_product_id)!;return env.DB.prepare('INSERT INTO stock_ops_document_lines(document_id,line_no,catalogue_product_id,product_code,product_name,unit,document_quantity,expected_quantity,rejected_quantity,reason) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id,i+1,p.id,p.code,p.name,'EA',line.document_quantity,line.expected_quantity,line.rejected_quantity,line.reason);})];
   await env.DB.batch(statements);
   return out({ok:true,document:await documentWithLines((await fetchDoc(id))!)},201);
  }
  if(['submit','approve','reject','receive'].includes(action)){
   const doc=await fetchDoc(clean(body.id,80));if(!doc)return err('Document not found.',404);
   if(!accessibleDocument(ctx,doc))return err('You cannot access this branch document.',403);
   const branch=String(doc.branch_name||''),dest=String(doc.destination_branch||''),reviewer=String(doc.reviewed_by||''),kind=String(doc.kind||''),creator=String(doc.created_by||''),actor=ctx.member.email;
   if(!canTransition(String(doc.status),action,kind,creator,actor,reviewer))return err('Action not permitted for this document status or employee.',409);
   if(action==='submit'&&creator!==actor)return err('Only the author submits the draft.',403);
   if((action==='approve'||action==='reject')&&!permission(ctx,branch).manager)return err('An authorised branch manager must review.',403);
   if(action==='receive'){const destRights=permission(ctx,dest);
    if(!destRights.exists||!(destRights.manager||['Receiving / GRV','DC / Transfers'].includes(destRights.duty)))return err('Only authorised destination receiving or transfer staff can acknowledge this transfer.',403);}
   if(action==='receive'){const linked=await env.DB.prepare('SELECT dispatched_at FROM stock_checker_requests WHERE id=?').bind(doc.id).first<Row>();if(linked&&!linked.dispatched_at)return err('Record dispatch in Stock Checker before receipt.',409);}
   const status=action==='submit'?'Submitted':action==='approve'?'Approved':action==='reject'?'Rejected':'Received';
   const now=new Date().toISOString(),note=clean(body.note,600);
   if((action==='reject'||action==='receive')&&!note)return err('Enter a rejection reason or receipt acknowledgement.');
   const result=await env.DB.prepare(`UPDATE stock_ops_documents SET status=?,last_action_by=?,decision_note=?,submitted_at=CASE WHEN ?='Submitted' THEN ? ELSE submitted_at END,
       reviewed_by=CASE WHEN ? IN ('Approved','Rejected') THEN ? ELSE reviewed_by END,
       reviewed_at=CASE WHEN ? IN ('Approved','Rejected') THEN ? ELSE reviewed_at END,
       received_by=CASE WHEN ?='Received' THEN ? ELSE received_by END,
       received_at=CASE WHEN ?='Received' THEN ? ELSE received_at END
       WHERE id=? AND status=? RETURNING *`)
      .bind(status,actor,note,status,now,status,actor,status,now,status,actor,status,now,doc.id,doc.status).first<Row>();
   if(!result)return err('Document changed. Refresh before continuing.',409);
   return out({ok:true,document:await documentWithLines(result)});
  }
  return err('Unknown stock operations action.');
 }catch(e){
  const message=e instanceof Error?e.message:'Unexpected error';
  if(message.includes('UNIQUE constraint')||message.includes('unique constraint'))return err('Duplicate submission detected. Refresh the register.',409);
  if(['Invalid stock work transition','Invalid request transition','Request contains inactive catalogue products','Record dispatch in Stock Checker before receipt'].some(v=>message.includes(v)))return err(message,409);
  if(message.includes('Invalid stock document transition'))return err('The document changed or requires a different approver.',409);
  if(['Both transfer branches must be activated','Cannot post a stock document','Missing verified opening balance','Destination SKU has no opening balance','Stock changed since counted','Insufficient available stock','Cannot receive old transfer','Missing destination opening balances'].some(s=>message.includes(s)))return err(message,409);
  if(message.includes('Stock operations')||message.includes('Quantit')||message.includes('document type')||message.includes('catalogue')||message.includes('Rejected')||message.includes('Give a reason')||message.includes('Select 1'))return err(message);
  return err('Stock document was not saved. Check migration and branch access.',500);
 }
}
