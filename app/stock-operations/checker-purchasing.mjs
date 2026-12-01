import {reportMonths} from '../api/stock-operations/checker-sales.mjs';
import {fields} from './checker-external-csv.mjs';
export const MAX_SALES_ROWS=2000;
export function parseSalesRows(rows,period){
 const header=['catalogue_code','supplier',...reportMonths(period)];
 if(!Array.isArray(rows)||rows.length<2||rows.length>MAX_SALES_ROWS+1)throw Error('Import 1–2000 data rows.');
 if(rows[0].length!==15||rows[0].some((v,i)=>String(v??'').trim().toLowerCase()!==header[i]))throw Error('Use the template with the exact selected month headers.');
 const seen=new Set();return rows.slice(1).map((r,i)=>{
  const code=String(r[0]??'').trim(),supplier=String(r[1]??'').trim();
  if(r.length!==15||!code||code.length>80||supplier.length>100||/[\u0000-\u001f\u007f]/.test(code+supplier)||seen.has(code.toLowerCase()))throw Error(`Data row ${i+1}: invalid or duplicate product code, supplier or column count.`);
  seen.add(code.toLowerCase());const months=r.slice(2).map(v=>{const s=String(v??'').trim();if(!/^-?\d+(?:\.\d{1,3})?$/.test(s))throw Error(`Data row ${i+1}: enter every month as a number with up to 3 decimals, including explicit zero.`);const m=Math.round(Number(s)*1000);if(!Number.isSafeInteger(m)||Math.abs(m)>1e9)throw Error(`Data row ${i+1}: quantity outside range.`);return m;});
  return {catalogue_code:code,supplier,months};
 });
}
export function parseBulkSalesCsv(text,period){if(typeof text!=='string'||text.length>1700000)throw Error('Report too large.');return parseSalesRows(text.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/).filter(r=>r.trim()).map(fields),period);}
export function batches(lines){return Array.from({length:Math.ceil(lines.length/100)},(_,i)=>lines.slice(i*100,i*100+100));}
export const defaultPolicy={leadDays:30,safetyDays:0,reviewDays:30,pack:1};
export function policyValid(p){return p&&['leadDays','safetyDays','reviewDays','pack'].every(k=>Number.isSafeInteger(p[k]))&&p.leadDays>=0&&p.leadDays<=365&&p.safetyDays>=0&&p.safetyDays<=365&&p.reviewDays>=1&&p.reviewDays<=365&&p.pack>=1&&p.pack<=100000;}
export function purchasingPlan(row,p,current,poChecked,manualPoReview=false){
 if(!policyValid(p))throw Error('Enter valid policy values.');
 const stock=row.qty_milli,monthly=row.total_milli/13000;
 const validStock=Number.isFinite(stock)&&stock>=0;
 const coverage=validStock&&monthly>0?stock/1000/monthly*30:null;
 const min=Math.ceil(monthly*(p.leadDays+p.safetyDays)/30),max=Math.ceil(monthly*(p.leadDays+p.safetyDays+p.reviewDays)/30);
 const review=row.negative_months>0||row.total_milli<6000;
 const excess=current&&validStock&&!review?Math.max(0,stock/1000-max):null;
 let reason='';if(!current)reason='Historical period';else if(review)reason='Sales review';else if(!validStock)reason='SOH review';else if(row.open_count>0)reason='Open branch order';else if(row.po_count>0)reason='Open supplier PO';else if(!poChecked&&!manualPoReview)reason='Check supplier POs';
 const qty=reason?null:stock/1000<min?Math.ceil((max-stock/1000)/p.pack)*p.pack:0;
 return {monthly,coverage,min:review?null:min,max:review?null:max,excess,qty,reason};
}
