export function availability(branch, need){
 if(branch.ledger_active!==1||branch.qty_milli===null)return 'unknown';
 if(branch.qty_milli===0)return 'zero';
 return branch.qty_milli>=need?'enough':'short';
}
export function upsertEnquiry(lines,line){
 const existing=lines.findIndex(x=>x.productId===line.productId&&x.branch===line.branch);
 return existing<0?[...lines,line]:lines.map((x,i)=>i===existing?line:x);
}
export function enquiryText(lines,origin){
 const fmt=m=>String(m/1000);
 return ['MALIKS GROUP HUB — STOCK ENQUIRY',`Requesting branch: ${origin||'Not selected'}`,'Please confirm physical stock and availability before committing to a customer.','This is an enquiry only, not a reservation or transfer.','',...lines.flatMap((l,i)=>[`${i+1}. ${l.code} — ${l.name}`,`   Confirm with: ${l.branch}`,`   Required: ${fmt(l.requiredMilli)} | Recorded: ${l.recordedMilli===null?'Unknown':fmt(l.recordedMilli)}`,`   Lookup time (UTC): ${l.checkedAt}`]),'','Please confirm actual available quantity and expected collection/transfer date.'].join('\n');
}
