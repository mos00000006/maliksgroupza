import {fields} from './checker-external-csv.mjs';
import {reportMonths} from '../api/stock-operations/checker-sales.mjs';
export function salesHeader(period){return ['catalogue_code','supplier',...reportMonths(period)].join(',');}
export function parseSalesCsv(text,period){
 if(typeof text!=='string'||text.length>85000)throw Error('CSV too large. Split into batches of up to 100 products.');
 const rows=text.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/).filter(r=>r.trim());
 if(rows.length<2||rows.length>101)throw Error('Import 1–100 data rows.');
 if(fields(rows[0]).map(v=>v.toLowerCase()).join(',')!==salesHeader(period))throw Error('CSV headers must match the selected 13 months. Download the template.');
 return rows.slice(1).map((r,i)=>{const f=fields(r);if(f.length!==15||!f[0]||f[0].length>80||f[1].length>100)throw Error(`Row ${i+1}: enter product code, optional supplier and 13 quantities.`);const months=f.slice(2).map(v=>{if(!/^-?\d+(?:\.\d{1,3})?$/.test(v))throw Error(`Row ${i+1}: blank or invalid monthly quantity. Enter explicit zero for no sales.`);const m=Math.round(Number(v)*1000);if(!Number.isSafeInteger(m)||Math.abs(m)>1e9)throw Error(`Row ${i+1}: quantity outside range.`);return m;});return {catalogue_code:f[0],supplier:f[1],months};});
}
