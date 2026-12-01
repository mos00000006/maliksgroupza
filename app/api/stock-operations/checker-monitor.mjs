// One authorised branch per query. Uninitialised items are unknown, never out of stock.
const base = `WITH monitored AS (
 SELECT p.id,p.code,p.name,coalesce(p.category,'') AS category,
 CASE WHEN c.active=1 THEN b.qty_milli ELSE NULL END AS qty_milli,
 t.minimum_milli,t.updated_at,t.updated_by,
 CASE WHEN coalesce(c.active,0)<>1 OR b.qty_milli IS NULL THEN 'unknown'
 WHEN b.qty_milli=0 THEN 'zero'
 WHEN t.minimum_milli IS NULL THEN 'unconfigured'
 WHEN b.qty_milli<t.minimum_milli THEN 'low' ELSE 'healthy' END AS status
 FROM catalogue_products p
 LEFT JOIN stock_inventory_branches c ON c.branch_name=?
 LEFT JOIN stock_inventory_balances b ON b.branch_name=? AND b.catalogue_product_id=p.id
 LEFT JOIN stock_checker_minimums t ON t.branch_name=? AND t.catalogue_product_id=p.id
 WHERE p.active=1 AND (?='' OR instr(lower(p.code),?)>0 OR instr(lower(p.name),?)>0 OR instr(lower(coalesce(p.source_sku,'')),?)>0)
 AND (?='' OR instr(lower(coalesce(p.category,'')),?)>0)
)`;
export const monitorSummarySql=base+` SELECT status,count(*) AS n FROM monitored GROUP BY status`;
export const monitorRowsSql=base+` SELECT * FROM monitored WHERE (?='all' OR status=?) ORDER BY CASE status WHEN 'zero' THEN 0 WHEN 'low' THEN 1 WHEN 'unknown' THEN 2 WHEN 'unconfigured' THEN 3 ELSE 4 END, name, id LIMIT 51 OFFSET ?`;
export const monitorBindings=(branch,q,category)=>[branch,branch,branch,q,q,q,q,category,category];
export const monitorStatuses=['all','zero','low','unknown','unconfigured','healthy'];
export const saveMinimumSql=`INSERT INTO stock_checker_minimums(branch_name,catalogue_product_id,minimum_milli,updated_by,updated_at,reason) VALUES(?,?,?,?,?,?) ON CONFLICT(branch_name,catalogue_product_id) DO UPDATE SET minimum_milli=excluded.minimum_milli,updated_by=excluded.updated_by,updated_at=excluded.updated_at,reason=excluded.reason`;
export const validMinimum=value=>value===null||(typeof value==='number'&&Number.isSafeInteger(value)&&value>=1&&value<=1000000000);
