// V7: add as a NEW Apps Script file. Existing Code.gs, credentials and report tabs stay unchanged.
// Sheet identity is (branch, SPO number), NOT the physical row or a hidden Hub ID.
// V7.2: archive previously synchronized orders after two valid identity scans, independently of unrelated field errors.
// V7.3: map approved branch aliases and preserve existing dropdown choices.
// Replace PO_V7.gs in full; retain Code.gs and existing triggers.
const PO_V7_BRANCHES=['Power Build Carletonville','Best Build Groblersdal','Best Build Kanyamazane','Best Build Matsulu','Best Build Nelspruit','Buster Build','Power Build Azaadville','Power Build Chamdor','Power Build Ext 3 / Jackal Creek','Power Build Ext 6 / Cosmo City','Power Build Kagiso Mall','Power Build Krugersdorp','Power Build Lanseria','Power Build Midway','Power Build Mohlakeng','Power Build Munsieville','Power Build Randfontein','Power Build Roodepoort','Powerbuild Sungate'];
const PO_V7_OPTIONAL=['response_date','description','outstanding_status','followup_date','supplier'];
const PO_V7_LEDGER='PO V7 Sync State';
// V7.3: explicit aliases for approved branch names; never guess unknown branches.
function poV7Branch_(s){
  const n=norm_(s).replace(/^powerbuild(?= )/,'power build');
  const aliases={
    'active build carletonville':'power build carletonville',
    'active build carltonville':'power build carletonville',
    'power build carltonville':'power build carletonville',
    'power build cosmo city':'power build ext 6 / cosmo city',
    'power build jackel creek':'power build ext 3 / jackal creek',
    'power build jackal creek':'power build ext 3 / jackal creek',
    'power build ext 3 / jackel creek':'power build ext 3 / jackal creek',
    'power build roodeport':'power build roodepoort',
    'power build sungate':'powerbuild sungate'
  };
  return Object.prototype.hasOwnProperty.call(aliases,n)?aliases[n]:n;
}
// Choose an existing allowed dropdown spelling for imported orders, without changing validation.
function poV73SheetBranch_(cell,hubBranch){
  const key=poV7Branch_(hubBranch);
  const current=poV7Text_(cell.getValue());
  if(current&&poV7Branch_(current)===key)return current;
  const preferred={
    'power build carletonville':'Power Build Carltonville',
    'power build ext 6 / cosmo city':'Power Build Cosmo City',
    'power build ext 3 / jackal creek':'Power Build Jackel Creek',
    'power build roodepoort':'Power Build Roodeport',
    'powerbuild sungate':'Power Build Sungate'
  };
  const name=preferred[key]||PO_V7_BRANCHES.find(b=>poV7Branch_(b)===key)||hubBranch;
  const rule=cell.getDataValidation();
  if(!rule)return name;
  const type=rule.getCriteriaType(),args=rule.getCriteriaValues(),types=SpreadsheetApp.DataValidationCriteria;
  let list=null;
  if(type===types.VALUE_IN_LIST)list=args[0];
  else if(type===types.VALUE_IN_RANGE)list=args[0].getDisplayValues().flat();
  if(list){
    const matches=list.map(poV7Text_).filter(b=>b&&poV7Branch_(b)===key);
    if(matches.length)return matches.includes(name)?name:matches[0];
    throw Error('Existing branch dropdown has no matching option for '+hubBranch+'; no row values overwritten.');
  }
  return name;
}
function poV7Key_(o){return JSON.stringify([poV7Branch_(o.branch),norm_(o.po_number)]);}
function poV7Text_(v){return String(v??'').trim();}
function poV7Digest_(v){return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(v)));}
function poV7Context_(){
  const cfg=settings_(),{book,sheet}=getSheet_(cfg),tz=book.getSpreadsheetTimeZone();
  if(!['P/O Register','PO Register'].includes(sheet.getName()))throw Error('Unexpected register tab.');
  const width=sheet.getLastColumn(), headers=sheet.getRange(3,1,1,width).getDisplayValues()[0];
  const aliases={po_number:['SPO No :','PO / Request No.','SPO No','PO Number'],notes:['Response / comments','Notes'],expected_date:['Expected delivery','Expected delivery / ETA'],receipt_reference:['Store GRV No:','GRV / delivery reference'],outstanding_items:['Outstanding items / notes','Outstanding items'],response_date:['HO response date','Date of HO response'],description:['Description','Order description','PO details'],outstanding_status:['Outstanding item status'],followup_date:['Follow up date','Follow-up'],supplier:['Supplier','HO contact']};
  const map={}, cols=[];
  for(const [k,label] of PO_FIELDS){
    const names=[label,...(aliases[k]||[])].map(norm_), matches=headers.map((h,i)=>names.includes(norm_(h))?i+1:0).filter(Boolean);
    if(matches.length>1)throw Error('Ambiguous header: '+label);
    if(!matches.length){if(!PO_V7_OPTIONAL.includes(k))throw Error('Missing original register column: '+label);continue;}
    // Technical optional columns left behind by previous patches are not trusted after visible-only sorting.
    if(PO_V7_OPTIONAL.includes(k)&&sheet.isColumnHiddenByUser(matches[0]))continue;
    map[k]=matches[0];cols.push(k);
  }
  if(new Set(Object.values(map)).size!==cols.length)throw Error('Two fields map to the same column.');
  const meta={};for(const k of PO_META){const hits=headers.map((h,i)=>norm_(h)===norm_(k)?i+1:0).filter(Boolean);if(hits.length===1)meta[k]=hits[0];}
  const data=api_(cfg);if(!Array.isArray(data.orders)||!Array.isArray(data.branches))throw Error('Invalid Hub response.');
  const expected=new Set(PO_V7_BRANCHES.map(poV7Branch_)), branches=new Map();
  for(const b of data.branches){const n=poV7Branch_(b);if(!expected.has(n))continue;if(branches.has(n))throw Error('Duplicate Hub branch identity: '+b);branches.set(n,b);}
  const absent=PO_V7_BRANCHES.filter(b=>!branches.has(poV7Branch_(b)));
  return {cfg,book,sheet,tz,width,headers,map,cols,meta,data,branches,absent,schema:poV7Digest_(cols)};
}
function poV7Normalize_(o){
  const receipts={'received in full':'Complete','complete':'Complete','part received':'Partial','partial':'Partial','not received':'Not received'};
  const states=Object.fromEntries(PO_STATES.map(s=>[norm_(s),s]));
  const rec=norm_(o.receipt_status), state=norm_(o.workflow_status);
  o.receipt_status=receipts[rec]||o.receipt_status||'';
  o.workflow_status=states[state]||o.workflow_status||'';
  if(!o.workflow_status)o.workflow_status=o.receipt_status==='Complete'?'Received in full':o.receipt_status==='Partial'?'Part received':o.response_date?'Response received':'Awaiting HO response';
  if(!o.receipt_status)o.receipt_status=o.workflow_status==='Received in full'?'Complete':o.workflow_status==='Part received'?'Partial':'Not received';
  return o;
}
function poV7Project_(c,o){const out={};for(const k of c.cols)out[k]=k==='branch'?poV7Branch_(o[k]):k==='po_number'?norm_(o[k]):poV7Text_(o[k]);return poV7Normalize_(out);}
function poV7Hash_(c,o){return poV7Digest_(poV7Project_(c,o));}
function poV7ReadRow_(c,v,f,row){
  const o={};for(const k of c.cols)o[k]=PO_DATES.includes(k)?dateValue_(v[c.map[k]-1],c.tz):poV7Text_(v[c.map[k]-1]);
  poV7Normalize_(o);
  const response=norm_(o.response_notes);
  if(o.receipt_status==='Not received'){
    if(['Awaiting HO response','Response received'].includes(o.workflow_status)&&['pulling stock','completed'].includes(response))o.workflow_status='Awaiting stock';
    else if(o.workflow_status==='Awaiting HO response'&&['received','approved'].includes(response))o.workflow_status='Response received';
  }
  return {row,o,k:poV7Key_(o),raw:c.cols.map(k=>v[c.map[k]-1]),forms:c.cols.map(k=>f[c.map[k]-1]),id:c.meta['Hub ID']?poV7Text_(v[c.meta['Hub ID']-1]):'',baseline:c.meta['Hub sync baseline']?poV7Text_(v[c.meta['Hub sync baseline']-1]):''};
}
function poV7Scan_(c){
  const last=c.sheet.getLastRow(), issues=[],rows=[], keys=new Map(),evidence=new Map();if(last<4)return {last,issues,rows,keys,evidence};
  const range=c.sheet.getRange(4,1,last-3,c.width),v=range.getValues(),f=range.getFormulas();
  for(let i=0;i<v.length;i++){
    const p=poV7Text_(v[i][c.map.po_number-1]),b=poV7Text_(v[i][c.map.branch-1]);
    const id=c.meta['Hub ID']?poV7Text_(v[i][c.meta['Hub ID']-1]):'', h=c.meta['Hub sync baseline']?poV7Text_(v[i][c.meta['Hub sync baseline']-1]):'';
    if(id&&h){if(!evidence.has(id))evidence.set(id,new Set());evidence.get(id).add(h);}
    // Ignore fully cleared PO rows, but reserve any nonempty PO key even when parsing fails.
    if(!p&&!b){const meaningful=c.cols.filter(k=>!['po_number','branch','workflow_status','receipt_status','outstanding_status'].includes(k)).some(k=>poV7Text_(v[i][c.map[k]-1]));if(meaningful)issues.push('Row '+(i+4)+': incomplete PO identity; fill in or clear all order details.');continue;}
    if(poV7Branch_(b)==='power build kya sands')continue; // historical records remain untouched
    if(!p||!b){issues.push('Row '+(i+4)+': incomplete PO identity.');continue;}
    const k=poV7Key_({branch:b,po_number:p});keys.set(k,(keys.get(k)||0)+1);
    try{const r=poV7ReadRow_(c,v[i],f[i],i+4);if(!c.branches.has(poV7Branch_(b)))throw Error('Branch not authorised: '+b);rows.push(r);}catch(e){issues.push('Row '+(i+4)+' '+p+': '+e.message);}
  }
  for(const [k,n] of keys)if(n>1)issues.push('Duplicate branch/SPO: '+k);
  return {last,issues,rows,keys,evidence};
}
function poV7Unchanged_(c,r){
  if(c.sheet.getLastColumn()!==c.width||JSON.stringify(c.sheet.getRange(3,1,1,c.width).getDisplayValues()[0])!==JSON.stringify(c.headers))throw Error('Headers changed during sync. Retry.');
  const range=c.sheet.getRange(r.row,1,1,c.width), current=poV7ReadRow_(c,range.getValues()[0],range.getFormulas()[0],r.row);
  if(current.k!==r.k||JSON.stringify(current.raw)!==JSON.stringify(r.raw)||JSON.stringify(current.forms)!==JSON.stringify(r.forms))throw Error('Row changed or moved during sync. Retry.');
}
function poV7Ledger_(c){
  let tab=c.book.getSheetByName(PO_V7_LEDGER),created=false;
  if(!tab){tab=c.book.insertSheet(PO_V7_LEDGER);tab.getRange(1,1,1,2).setValues([['PO identity','Sync state JSON']]);tab.hideSheet();created=true;}
  if(tab.getRange('A1').getDisplayValue()!=='PO identity'||tab.getRange('B1').getDisplayValue()!=='Sync state JSON')throw Error('Unexpected sync-state sheet.');
  const prior=new Map();if(tab.getLastRow()>1)for(const [k,v] of tab.getRange(2,1,tab.getLastRow()-1,2).getValues()){if(k&&v){if(prior.has(k))throw Error('Duplicate sync-state identity.');prior.set(k,JSON.parse(v));}}
  return {tab,prior,created};
}
function poV7SaveLedger_(ledger,entries){
  const pack=m=>[...m.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([k,v])=>[k,JSON.stringify(v)]);
  const rows=pack(entries);if(JSON.stringify(rows)===JSON.stringify(pack(ledger.prior)))return;
  const n=Math.max(rows.length,ledger.tab.getLastRow()-1);if(!n)return;
  if(n+1>ledger.tab.getMaxRows())ledger.tab.insertRowsAfter(ledger.tab.getMaxRows(),n+1-ledger.tab.getMaxRows());
  ledger.tab.getRange(2,1,n,2).setValues(rows.concat(Array.from({length:n-rows.length},()=>['',''])));
}
function poV7Payload_(c,r,hub){
  const o={};for(const [k] of PO_FIELDS)o[k]=poV7Text_(hub&&hub[k]);
  for(const k of c.cols)o[k]=r.o[k]||'';
  o.branch=hub?hub.branch:c.branches.get(poV7Branch_(r.o.branch));
  if(hub&&norm_(hub.po_number)===norm_(o.po_number))o.po_number=hub.po_number;
  poV7Normalize_(o);
  if(!c.map.outstanding_status){const items=poV7Text_(o.outstanding_items);o.outstanding_status=items?(o.workflow_status==='Backordered'||o.outstanding_status==='Backordered'?'Backordered':'Outstanding'):(hub&&['Outstanding','Backordered','Resolved'].includes(hub.outstanding_status)?'Resolved':'No outstanding items');}
  return {...o,id:hub?hub.id:'',revision:hub?hub.revision:0,cancelled:o.workflow_status==='Cancelled'?1:0,...(hub&&hub.archived_at?{restore_archived:true}:{})};
}
function poV7Write_(c,row,hub,existing){
  if(existing)poV7Unchanged_(c,existing);
  if(row>c.sheet.getMaxRows())c.sheet.insertRowsAfter(c.sheet.getMaxRows(),row-c.sheet.getMaxRows());
  const rg=c.sheet.getRange(row,1,1,c.width),f=rg.getFormulas()[0],v=rg.getValues()[0];
  const changes=[];
  for(const k of c.cols){
    const col=c.map[k],value=k==='branch'?poV73SheetBranch_(c.sheet.getRange(row,col),hub.branch):poV7Text_(hub[k]);
    const old=PO_DATES.includes(k)?dateValue_(v[col-1],c.tz):poV7Text_(v[col-1]);
    if(old===value||(k==='branch'&&poV7Branch_(old)===poV7Branch_(value)))continue;
    if(f[col-1])throw Error('Formula in '+k+' differs from Hub; original formula preserved.');
    const cell=c.sheet.getRange(row,col),validation=cell.getDataValidation();
    if(validation&&!validation.getAllowInvalid()&&validation.getCriteriaType()===SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST&&value){const list=validation.getCriteriaValues()[0];if(!list.some(x=>poV7Text_(x)===value))throw Error('Existing dropdown does not accept '+k+' = '+value+'; no row values overwritten.');}
    changes.push([cell,k,value]);
  }
  for(const [cell,k,value] of changes){if(PO_DATES.includes(k)&&value)cell.setValue(Utilities.parseDate(value,c.tz,'yyyy-MM-dd'));else setText_(cell,value);}
  SpreadsheetApp.flush();
}
function poV7Evidence_(c,scan){
  // Old hidden metadata is evidence of previous synchronization, never the current row identity.
  const evidence=scan.evidence;
  for(const tab of c.book.getSheets()){
    if(tab.getSheetId()===c.sheet.getSheetId()||!/backup/i.test(tab.getName())||tab.getLastRow()<4)continue;
    const w=tab.getLastColumn();if(!w)continue;
    const hs=tab.getRange(3,1,1,w).getDisplayValues()[0],i=hs.findIndex(h=>norm_(h)==='hub id'),j=hs.findIndex(h=>norm_(h)==='hub sync baseline');if(i<0||j<0)continue;
    for(const r of tab.getRange(4,1,tab.getLastRow()-3,w).getValues()){const id=poV7Text_(r[i]),h=poV7Text_(r[j]);if(id&&h){if(!evidence.has(id))evidence.set(id,new Set());evidence.get(id).add(h);}}
  }
  return evidence;
}
function poV7Entry_(c,h){return {id:h.id,revision:Number(h.revision),hash:poV7Hash_(c,h),schema:c.schema,missingSince:0};}
// Read every row, including filtered/hidden rows. A partially entered SPO protects
// any matching PO number until the branch is supplied. Non-identity errors do not block deletion.
function poV72Identities_(c){
  if(c.sheet.getLastColumn()!==c.width||JSON.stringify(c.sheet.getRange(3,1,1,c.width).getDisplayValues()[0])!==JSON.stringify(c.headers))throw Error('Headers changed; archive stopped.');
  const n=c.sheet.getLastRow()-3,keys=new Set(),uncertain=new Set();
  if(n>0){
    const rows=c.sheet.getRange(4,1,n,c.width).getDisplayValues();
    for(const r of rows){
      const p=poV7Text_(r[c.map.po_number-1]),b=poV7Text_(r[c.map.branch-1]);
      if([p,b].some(x=>/^#(?:REF!|N\/A|VALUE!|ERROR!|NAME\?|NUM!|DIV\/0!|NULL!)/i.test(x)))throw Error('Identity cell contains a spreadsheet error; archive stopped.');
      if(!p)continue;
      if(!b||!c.branches.has(poV7Branch_(b)))uncertain.add(norm_(p));
      if(b)keys.add(poV7Key_({branch:b,po_number:p}));
    }
  }
  return {keys,uncertain};
}
function poV72Absent_(snapshot,h){return !snapshot.keys.has(poV7Key_(h))&&!snapshot.uncertain.has(norm_(h.po_number));}
function poV72Review_(){
  try{const r=JSON.parse(PropertiesService.getScriptProperties().getProperty('PO_V72_REVIEW')||'null');return r&&Date.now()-r.at<900000?r:null;}catch(_){return null;}
}
function poV72Ready_(c){if(c.absent.length||!c.data.archive_supported)throw Error('All 19 authorised branches and archive API are required.');}
// Review the exact existing Hub-only records once. No orders or sheet values are modified.
function previewMissingPoOrders(){
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try{
    const c=poV7Context_();poV72Ready_(c);const snapshot=poV72Identities_(c);
    const list=c.data.orders.filter(h=>c.branches.has(poV7Branch_(h.branch))&&poV72Absent_(snapshot,h)).map(h=>({id:h.id,revision:h.revision,branch:h.branch,po_number:h.po_number}));
    if(list.length>40)throw Error('More than 40 Hub-only orders. Do not bulk-confirm; inspect the register and automatic ledger first.');
    PropertiesService.getScriptProperties().setProperty('PO_V72_REVIEW',JSON.stringify({at:Date.now(),list}));
    console.log('REVIEW ONLY: '+list.length+' active Hub orders absent from Google Sheets.');
    for(const h of list)console.log(h.branch+' / '+h.po_number);
    console.log('Run archiveReviewedPoOrders only if EVERY listed order should be removed. Review expires after 15 minutes.');
  }finally{lock.releaseLock();}
}
function archiveReviewedPoOrders(){
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try{
    const review=poV72Review_();if(!review)throw Error('Run previewMissingPoOrders first. Review expired or missing.');
    const c=poV7Context_();poV72Ready_(c);const snapshot=poV72Identities_(c);
    const byId=new Map(c.data.orders.map(h=>[h.id,h]));const current=[];
    for(const h of review.list){const live=byId.get(h.id);if(!live)continue;if(live.revision!==h.revision||poV7Key_(live)!==poV7Key_(h)||!poV72Absent_(snapshot,live))throw Error('Reviewed order changed or reappeared: '+h.po_number+'. Preview again.');current.push(live);}
    let count=0;
    for(const h of current){if(!poV72Absent_(poV72Identities_(c),h))throw Error('Order reappeared: '+h.po_number+'. Archived so far: '+count);api_(c.cfg,{action:'archive',id:h.id,revision:h.revision,branch:h.branch,po_number:h.po_number});count++;console.log('Archived: '+h.branch+' / '+h.po_number);}
    PropertiesService.getScriptProperties().deleteProperty('PO_V72_REVIEW');console.log('REVIEW COMPLETE: '+count+' archived.');
  }finally{lock.releaseLock();}
}
function poV7Reconcile_(c,issues,mode){
  const scan=poV7Scan_(c), ledger=poV7Ledger_(c), next=new Map(ledger.prior), now=Date.now();
  issues.push(...scan.issues);const stats={pushed:0,pulled:0,linked:0,archived:0,pending:0};
  const active=new Map(), archived=new Map();
  for(const h of c.data.orders){if(!c.branches.has(poV7Branch_(h.branch)))continue;const k=poV7Key_(h);if(active.has(k))throw Error('Duplicate Hub PO key: '+k);active.set(k,h);}
  for(const h of c.data.archived_orders||[]){if(!c.branches.has(poV7Branch_(h.branch)))continue;const k=poV7Key_(h);if(archived.has(k)||active.has(k))throw Error('Duplicate archived Hub PO key: '+k);archived.set(k,h);}
  if(ledger.created){c.sheet.copyTo(c.book).setName('PO V7 Backup '+now);console.log('Initial register backup created.');}
  const priorEvidence=(ledger.created||mode==='manual')?poV7Evidence_(c,scan):scan.evidence;
  for(const r of scan.rows){
    if(scan.keys.get(r.k)!==1)continue;
    try{
      let h=active.get(r.k), oldArchived=archived.get(r.k), base=ledger.prior.get(r.k), sh=poV7Hash_(c,r.o);
      if(h){
        const hh=poV7Hash_(c,h);
        if(sh===hh){next.set(r.k,poV7Entry_(c,h));if(!base||base.id!==h.id)stats.linked++;continue;}
        if(base&&base.id===h.id&&base.schema===c.schema){const sc=sh!==base.hash,hc=hh!==base.hash;if(sc&&hc)throw Error('Both systems changed this PO; compare manually.');if(!sc&&hc){poV7Write_(c,r.row,h,r);next.set(r.k,poV7Entry_(c,h));stats.pulled++;continue;}if(!sc)continue;}
        else console.log('Initial link / changed visible columns: using current Sheet fields for '+r.o.po_number+'; preserving Hub-only fields.');
      }else if(oldArchived){h=oldArchived;console.log('Restoring re-entered PO '+r.o.po_number);}
      poV7Unchanged_(c,r);
      api_(c.cfg,poV7Payload_(c,r,h));
      const saved=api_(c.cfg).orders.find(x=>poV7Key_(x)===r.k);
      if(!saved||poV7Hash_(c,saved)!==sh)throw Error('Hub save could not be verified; review before retry.');
      active.set(r.k,saved);next.set(r.k,poV7Entry_(c,saved));stats.pushed++;
    }catch(e){issues.push('Row '+r.row+' '+r.o.po_number+': '+e.message);}
  }
  // Reappearance resets pending deletion even when the row has unrelated field errors.
  for(const [k,entry] of next)if(scan.keys.has(k)&&entry.missingSince)next.set(k,{...entry,missingSince:0});
  // Deletions are never inferred from the row number or a new, unlinked Hub record.
  // First scan marks missing; a second valid scan >= 60 seconds later confirms removal.
  const clean=c.absent.length===0&&!!c.data.archive_supported;
  const identitySnapshot=poV72Identities_(c),review=poV72Review_();
  const reviewing=new Set(review?review.list.map(h=>h.id):[]);
  for(const [k,h] of active){
    if(!poV72Absent_(identitySnapshot,h)){const entry=next.get(k);if(entry&&entry.missingSince)next.set(k,{...entry,missingSince:0});continue;}
    try{
      let base=ledger.prior.get(k);
      if(!base&&priorEvidence.has(h.id)&&priorEvidence.get(h.id).has(hash_(h)))base={...poV7Entry_(c,h),missingSince:0};
      if(base&&base.id===h.id){
        // A confirmed Sheet deletion wins over a Hub field amendment. The API still enforces current revision.
        if(!clean){next.set(k,{...base,missingSince:0});stats.pending++;continue;}
        if(c.sheet.getLastColumn()!==c.width||JSON.stringify(c.sheet.getRange(3,1,1,c.width).getDisplayValues()[0])!==JSON.stringify(c.headers))throw Error('Headers changed; archive stopped.');
        const fresh=poV72Identities_(c);if(!poV72Absent_(fresh,h)){next.set(k,{...base,missingSince:0});continue;}
        if(!base.missingSince||now-base.missingSince<60000){next.set(k,{...base,missingSince:base.missingSince||now});stats.pending++;continue;}
        if(stats.archived>=25){stats.pending++;continue;}
        api_(c.cfg,{action:'archive',id:h.id,revision:h.revision,branch:h.branch,po_number:h.po_number});next.delete(k);stats.archived++;console.log('Archived removed Sheet PO: '+h.branch+' / '+h.po_number);continue;
      }
      // No previous link: treat as a new Hub order. On initial recovery, historical deletions
      // with no reliable evidence may also fall here; they can be removed once linked.
      if(reviewing.has(h.id)){stats.pending++;continue;}
      const fresh=poV7Scan_(c);if(fresh.keys.has(k))continue;
      if(fresh.issues.length)throw Error('Register has invalid or incomplete identities; Hub-only append deferred.');
      // Append only if the register still has all required original headers.
      if(c.sheet.getLastColumn()!==c.width||JSON.stringify(c.sheet.getRange(3,1,1,c.width).getDisplayValues()[0])!==JSON.stringify(c.headers))throw Error('Headers changed; append stopped.');
      const row=Math.max(4,c.sheet.getLastRow()+1);poV7Write_(c,row,h,null);next.set(k,poV7Entry_(c,h));stats.pulled++;
    }catch(e){issues.push('Hub PO '+h.po_number+': '+e.message);}
  }
  // Remove ledger records only when Hub confirms archive; never erase state on scope changes.
  for(const [k,h] of archived){if(!scan.keys.has(k)&&next.get(k)?.id===h.id)next.delete(k);}
  poV7SaveLedger_(ledger,next);
  return stats;
}
function poV7EditStatus_(c,e){
  if(!e||!e.range||e.range.getNumRows()!==1||e.range.getNumColumns()!==1||e.range.getRow()<4)return;
  const row=e.range.getRow(), col=e.range.getColumn(), sheet=c.sheet;
  const read=k=>c.map[k]?poV7Text_(sheet.getRange(row,c.map[k]).getValue()):'';
  const put=(k,value)=>{if(!c.map[k])return;const cell=sheet.getRange(row,c.map[k]);if(cell.getFormula()||poV7Text_(cell.getValue())===value)return;const rule=cell.getDataValidation();if(rule&&!rule.getAllowInvalid()&&rule.getCriteriaType()===SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST&&!rule.getCriteriaValues()[0].some(v=>poV7Text_(v)===value))return;cell.setValue(value);};
  if(col===c.map.receipt_status){const r=norm_(read('receipt_status')),w=read('workflow_status');if(['complete','received in full'].includes(r))put('workflow_status','Received in full');else if(['partial','part received'].includes(r))put('workflow_status','Part received');else if(r==='not received'&&['Part received','Received in full'].includes(w))put('workflow_status','Awaiting stock');}
  else if(col===c.map.workflow_status){const w=read('workflow_status');if(PO_STATES.includes(w))put('receipt_status',w==='Received in full'?'Complete':w==='Part received'?'Partial':'Not received');}
  else if(col===c.map.outstanding_items&&c.map.outstanding_status){const items=read('outstanding_items');put('outstanding_status',items?(read('outstanding_status')==='Backordered'?'Backordered':'Outstanding'):(e.oldValue?'Resolved':'No outstanding items'));}
  SpreadsheetApp.flush();
}
function poV7Run_(mode,e){
  const started=Date.now(),lock=LockService.getScriptLock();if(!lock.tryLock(mode==='timer'?100:20000)){console.log('Another sync is running; next scheduled run will retry.');return;}
  const p=PropertiesService.getScriptProperties();let b,book,stats,issues=[],failed,ran=false;
  try{
    try{b=JSON.parse(p.getProperty('PO_V7_BUDGET')||'{}');}catch(_){b={};}if(!b.start||started-b.start>=86400000)b={start:started,ms:0,ticks:0,tickMs:0,lastTick:0};
    if(mode!=='manual'&&b.ms>=65*60000){p.setProperty('PO_V7_MODE','Runtime budget reached; manual sync available');return;}
    const slow=b.ticks>=20&&b.tickMs/b.ticks>2500;if(mode==='timer'&&slow&&started-b.lastTick<290000)return;
    const c=poV7Context_();book=c.book;ran=true;
    if(mode==='edit')poV7EditStatus_(c,e);
    stats=poV7Reconcile_(c,issues,mode);
    if(c.absent.length)issues.push('Missing authorised branches: '+c.absent.join(', ')+'. Automatic archive disabled until all 19 are authorised.');
    const msg='V7.3: '+stats.pushed+' sent, '+stats.pulled+' received, '+stats.linked+' linked, '+stats.archived+' archived, '+stats.pending+' deletion checks pending, '+issues.length+' issues.';
    p.setProperty('PO_V7_LAST_RESULT',msg);p.setProperty('PO_V7_LAST_RUN',new Date().toISOString());p.setProperty('PO_V7_MODE',slow?'5-minute fallback; edits remain active':'1-minute timer + edit sync');
    if(mode==='manual'||issues.length||stats.pushed||stats.pulled||stats.archived||stats.pending){console.log(msg);for(const issue of issues)console.log(issue);log_(book,[msg,...issues]);}
  }catch(err){failed=err;console.log('V7 stopped: '+err.message);p.setProperty('PO_V7_LAST_RESULT','Failed: '+err.message);}
  finally{try{if(b&&mode!=='manual'){const ms=Date.now()-started;b.ms+=ms;if(mode==='timer'&&ran){b.ticks++;b.tickMs+=ms;b.lastTick=started;}p.setProperty('PO_V7_BUDGET',JSON.stringify(b));}}finally{lock.releaseLock();}}
  if(failed)throw failed;
}
function syncPoV7Now(){poV7Run_('manual');}
function poV7Tick(){poV7Run_('timer');}
function poV7OnEdit(e){if(e&&e.range&&e.range.getLastRow()>=4&&['P/O Register','PO Register'].includes(e.range.getSheet().getName())&&e.range.getSheet().getParent().getId()===settings_().book)poV7Run_('edit',e);}
function enablePoV7(){
  const c=poV7Context_();if(!c.data.archive_supported)throw Error('Deploy V7 Hub archive patch first.');
  if(!c.book.getSheetByName(PO_V7_LEDGER))throw Error('Run syncPoV7Now first.');
  const names=['syncPurchaseOrders','handlePoEdit','poV6Tick','poV6OnEdit','poV7Tick','poV7OnEdit'], old=ScriptApp.getProjectTriggers().filter(t=>names.includes(t.getHandlerFunction())),created=[];
  try{created.push(ScriptApp.newTrigger('poV7Tick').timeBased().everyMinutes(1).create());created.push(ScriptApp.newTrigger('poV7OnEdit').forSpreadsheet(c.cfg.book).onEdit().create());}catch(e){for(const t of created)ScriptApp.deleteTrigger(t);throw e;}
  for(const t of old)ScriptApp.deleteTrigger(t);console.log('V7 triggers installed; previous PO triggers removed.');diagnosePoV7();
}
function diagnosePoV7(){const c=poV7Context_(),p=PropertiesService.getScriptProperties();console.log('AUTHORISED ('+c.branches.size+'/19): '+[...c.branches.values()].join(', '));console.log('MISSING: '+(c.absent.join(', ')||'None'));console.log('Active Hub orders: '+c.data.orders.length);console.log('Archive API: '+!!c.data.archive_supported);console.log('Last result: '+(p.getProperty('PO_V7_LAST_RESULT')||'Not run'));console.log('Mode: '+(p.getProperty('PO_V7_MODE')||'Not run'));}

// Read-only diagnostic; includes hidden and filtered rows.
function checkPoBranchNames(){
  const c=poV7Context_(),last=c.sheet.getLastRow(),counts=new Map();
  if(last>=4){
    const rows=c.sheet.getRange(4,1,last-3,c.width).getDisplayValues();
    for(const r of rows){
      const po=poV7Text_(r[c.map.po_number-1]),branch=poV7Text_(r[c.map.branch-1]);
      if(!po)continue;
      counts.set(branch,(counts.get(branch)||0)+1);
    }
  }
  console.log('AUTHORISED: '+c.branches.size+'/19');
  console.log('MISSING HUB BRANCHES: '+(c.absent.join(', ')||'None'));
  for(const [branch,count] of [...counts].sort((a,b)=>a[0].localeCompare(b[0]))){
    const key=poV7Branch_(branch),mapped=c.branches.get(key);
    console.log((mapped?'OK: ':key==='power build kya sands'?'EXCLUDED: ':'UNMATCHED: ')+(branch||'(blank)')+' -> '+(mapped||'Not in active sync scope')+' | '+count+' order(s)');
  }
  console.log('Branch check only; no orders or dropdowns changed.');
}