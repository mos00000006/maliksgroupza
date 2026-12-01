const ref=(v,max)=>typeof v==='string'&&v.trim().length<=max&&!/[\u0000-\u001f\u007f]/.test(v)?v.trim():null;
export function latestClosedMonth(now=Date.now()){
 const d=new Date(now+7200000);d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-1);return d.toISOString().slice(0,7);
}
export function reportMonths(end){
 if(typeof end!=='string'||!/^20\d\d-(0[1-9]|1[0-2])$/.test(end))throw Error('Choose a valid final report month.');
 const [y,m]=end.split('-').map(Number);return Array.from({length:13},(_,i)=>new Date(Date.UTC(y,m-13+i,1)).toISOString().slice(0,7));
}
export function validateSales(body,now=Date.now()){
 const period=body.period;reportMonths(period);if(period>latestClosedMonth(now))throw Error('Use 13 completed months only.');
 const source=ref(body.source,80);if(!source)throw Error('Enter a report source or reference.');
 if(!Array.isArray(body.lines)||body.lines.length<1||body.lines.length>100)throw Error('Import 1–100 products per batch.');
 const seen=new Set();const lines=body.lines.map((l,i)=>{const catalogue_code=ref(l?.catalogue_code,80),supplier=ref(l?.supplier,100),months=l?.months;
 if(!catalogue_code||supplier===null||seen.has(catalogue_code.toLowerCase())||!Array.isArray(months)||months.length!==13||!months.every(n=>Number.isSafeInteger(n)&&Math.abs(n)<=1e9))throw Error(`Row ${i+1}: duplicate or invalid code, supplier or monthly quantities.`);
 seen.add(catalogue_code.toLowerCase());return {catalogue_code,supplier,months};});return {period,source,lines};
}
export const salesMappingSql=`SELECT CAST(j.key AS INTEGER) AS line_index,p.id,p.code,p.name FROM json_each(?) j JOIN catalogue_products p ON lower(p.code)=lower(json_extract(j.value,'$.catalogue_code')) AND p.active=1 ORDER BY line_index,p.id`;
export function resolveSales(lines,matches){const groups=new Map();for(const m of matches){const a=groups.get(m.line_index)||[];a.push(m);groups.set(m.line_index,a);}const seen=new Set();return lines.map((l,i)=>{const a=groups.get(i)||[];if(a.length!==1||seen.has(a[0]?.id))throw Error(`Row ${i+1}: ${l.catalogue_code} must match exactly one unique active catalogue product.`);seen.add(a[0].id);return {...l,catalogue_product_id:a[0].id,name:a[0].name};});}
export const salesInsertSql=`INSERT INTO stock_checker_sales_lines(import_id,catalogue_product_id,catalogue_code,supplier,months,total_milli,negative_months) SELECT ?,json_extract(j.value,'$.catalogue_product_id'),json_extract(j.value,'$.catalogue_code'),json_extract(j.value,'$.supplier'),json_extract(j.value,'$.months'),(SELECT sum(value) FROM json_each(j.value,'$.months')),(SELECT count(*) FROM json_each(j.value,'$.months') WHERE value<0) FROM json_each(?) j`;
// Latest committed import per branch/product/period. All quantities are milli-units.
const base=`WITH ranked AS (
 SELECT i.branch_name,i.period,i.source,i.imported_at,i.id AS import_id,l.*,row_number() OVER(PARTITION BY i.branch_name,l.catalogue_product_id ORDER BY i.seq DESC) AS rn
 FROM stock_checker_sales_imports i JOIN stock_checker_sales_lines l ON l.import_id=i.id
 WHERE i.period=? AND i.branch_name IN (SELECT value FROM json_each(?)) AND (?=0 OR l.catalogue_product_id=?)
), balances AS (
 SELECT r.branch_name,r.period,r.source,r.imported_at,r.import_id,r.supplier,r.months,r.total_milli,r.negative_months,p.id,p.code,p.name,coalesce(p.category,'') AS category,
 CASE WHEN c.active=1 THEN b.qty_milli ELSE NULL END AS qty_milli,
 CASE WHEN r.negative_months>0 THEN 'review' WHEN r.total_milli=0 THEN 'dead' WHEN r.total_milli<6000 THEN 'slow' WHEN r.total_milli<13000 THEN 'regular' ELSE 'fast' END AS movement,
 CASE WHEN r.negative_months=0 AND r.total_milli>=6000 THEN ((r.total_milli+12999)/13000)*1000 ELSE NULL END AS min_milli,
 CASE WHEN r.negative_months=0 AND r.total_milli>=6000 THEN ((r.total_milli*2+12999)/13000)*1000 ELSE NULL END AS max_milli,
 (SELECT count(DISTINCT o.id) FROM branch_stock_orders o JOIN branch_stock_order_lines ol ON ol.order_id=o.id WHERE o.branch_workspace=r.branch_name AND ol.catalogue_product_id=p.id AND o.status NOT IN ('Completed','Cancelled')) AS open_count
 FROM ranked r JOIN catalogue_products p ON p.id=r.catalogue_product_id AND p.active=1
 LEFT JOIN stock_inventory_branches c ON c.branch_name=r.branch_name
 LEFT JOIN stock_inventory_balances b ON b.branch_name=r.branch_name AND b.catalogue_product_id=p.id WHERE r.rn=1
), evaluated AS (
 SELECT *,CASE WHEN qty_milli IS NULL OR qty_milli<0 OR min_milli IS NULL OR ?=0 OR open_count>0 THEN NULL WHEN qty_milli<min_milli THEN max_milli-qty_milli ELSE 0 END AS reorder_milli,
 CASE WHEN qty_milli IS NULL OR qty_milli<0 OR max_milli IS NULL OR ?=0 THEN NULL ELSE max(0,qty_milli-max_milli) END AS excess_milli
 FROM balances
), filtered AS (SELECT * FROM evaluated WHERE (?='' OR instr(lower(code),?)>0 OR instr(lower(name),?)>0) AND (?='' OR instr(lower(category),?)>0) AND (?='' OR instr(lower(supplier),?)>0))`;
export const salesBindings=(period,branches,id,current,q='',category='',supplier='')=>[period,JSON.stringify(branches),id,id,current?1:0,current?1:0,q,q,q,category,category,supplier,supplier];
export const salesFilters=['all','dead','slow','regular','fast','review','reorder','excess','unknown'];
export const salesRowsSql=base+` SELECT * FROM filtered WHERE (?='all' OR movement=? OR (?='reorder' AND reorder_milli>0) OR (?='excess' AND excess_milli>0) OR (?='unknown' AND (qty_milli IS NULL OR qty_milli<0))) ORDER BY total_milli DESC,name,id LIMIT 51 OFFSET ?`;
export const salesSummarySql=base+` SELECT count(*) AS products,coalesce(sum(movement='dead'),0) AS dead,coalesce(sum(movement='slow'),0) AS slow,coalesce(sum(movement='regular'),0) AS regular,coalesce(sum(movement='fast'),0) AS fast,coalesce(sum(movement='review'),0) AS review,coalesce(sum(reorder_milli>0),0) AS reorder,coalesce(sum(excess_milli>0),0) AS excess,coalesce(sum(qty_milli IS NULL OR qty_milli<0),0) AS unknown FROM filtered`;
export const salesRedistributeSql=base+` SELECT * FROM filtered ORDER BY branch_name`;
export function redistribution(rows,destination){const target=rows.find(r=>r.branch_name===destination);if(!target||!(target.reorder_milli>0))return [];return rows.filter(r=>r.branch_name!==destination&&r.excess_milli>0).sort((a,b)=>b.excess_milli-a.excess_milli||a.branch_name.localeCompare(b.branch_name)).map(r=>({branch_name:r.branch_name,qty_milli:r.qty_milli,excess_milli:r.excess_milli,suggested_milli:Math.min(r.excess_milli,target.reorder_milli)}));}

// Exact catalogue-code matching only. The buyer register has no verified per-line receipt quantity.
export const salesOpenPoSql=`SELECT lower(trim(l.product_code)) AS code,count(DISTINCT o.id) AS po_count FROM buyer_orders o JOIN buyer_order_lines l ON l.order_id=o.id WHERE lower(o.store_workspace)=lower(?) AND lower(trim(l.product_code)) IN (SELECT lower(value) FROM json_each(?)) AND lower(o.status) NOT IN ('received','cancelled') AND lower(o.delivery_status)<>'received' GROUP BY lower(trim(l.product_code))`;
