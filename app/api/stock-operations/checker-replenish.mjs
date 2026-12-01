// Replenishment uses confirmed ledger balances, configured minimums and the existing branch order register.
// An open order is a review flag, not a guaranteed incoming quantity.
const base=`WITH open_orders AS (
 SELECT l.catalogue_product_id, count(DISTINCT o.id) AS open_count, sum(l.quantity_requested) AS open_requested
 FROM branch_stock_orders o JOIN branch_stock_order_lines l ON l.order_id=o.id
 WHERE o.branch_workspace=? AND o.status NOT IN ('Completed','Cancelled') GROUP BY l.catalogue_product_id
), candidates AS (
 SELECT p.id,p.code,p.name,coalesce(p.category,'') AS category,b.qty_milli,t.minimum_milli,
 t.minimum_milli-b.qty_milli AS gap_milli,coalesce(o.open_count,0) AS open_count,coalesce(o.open_requested,0) AS open_requested
 FROM stock_checker_minimums t JOIN catalogue_products p ON p.id=t.catalogue_product_id AND p.active=1
 JOIN stock_inventory_branches c ON c.branch_name=t.branch_name AND c.active=1
 JOIN stock_inventory_balances b ON b.branch_name=t.branch_name AND b.catalogue_product_id=t.catalogue_product_id
 LEFT JOIN open_orders o ON o.catalogue_product_id=p.id
 WHERE t.branch_name=? AND t.minimum_milli IS NOT NULL AND b.qty_milli>=0 AND b.qty_milli<t.minimum_milli
)`;
export const replenishmentRowsSql=base+` SELECT *,CASE WHEN open_count=0 THEN gap_milli ELSE 0 END AS suggested_milli FROM candidates
 WHERE (?='' OR instr(lower(code),?)>0 OR instr(lower(name),?)>0) AND (?='' OR instr(lower(category),?)>0)
 ORDER BY open_count>0,qty_milli=0 DESC,name,id LIMIT 51 OFFSET ?`;
export const replenishmentBindings=(branch,q,category,offset)=>[branch,branch,q,q,q,category,category,offset];
export const isRetailReplenishment=(name,type)=>!/(head\s*office|wholesale|distribution\s*centre|distribution\s*center|\bdc\b|developments?|buyer workspace)/i.test(`${name} ${type}`);
export function validateReplenishmentLines(value){
 if(!Array.isArray(value)||value.length<1||value.length>40)throw Error('Select 1–40 recommendations.');
 const seen=new Set();return value.map(l=>{const id=l?.product_id,qty=l?.qty_milli;if(!Number.isSafeInteger(id)||id<1||seen.has(id)||!Number.isSafeInteger(qty)||qty<1||qty>1000000000)throw Error('Select unique products and positive quantities (up to three decimals).');seen.add(id);return {product_id:id,qty_milli:qty};});
}
// This guard is inside the write transaction: concurrent submissions and stale quantities are rejected.
export const createReplenishmentSql=base+`, wanted AS (SELECT json_extract(value,'$.product_id') AS product_id,json_extract(value,'$.qty_milli') AS qty_milli FROM json_each(?))
 INSERT INTO branch_stock_orders(stock_order_number,branch_workspace,requested_by_email,requested_by_name,order_date,priority,status,branch_notes,sent_at,created_at,updated_at)
 SELECT ?,?,?,?,? ,?,'Sent to Warehouse',?,?,?,?
 WHERE (SELECT count(*) FROM wanted JOIN candidates c ON c.id=wanted.product_id AND c.open_count=0 AND wanted.qty_milli BETWEEN 1 AND c.gap_milli)=(SELECT count(*) FROM wanted)
 ON CONFLICT(stock_order_number) DO NOTHING`;
export const createReplenishmentLinesSql=`INSERT INTO branch_stock_order_lines(order_id,line_no,catalogue_product_id,product_code,description,category,quantity_requested,unit,branch_notes)
 SELECT o.id,CAST(j.key AS INTEGER)+1,p.id,p.code,p.name,coalesce(p.category,''),json_extract(j.value,'$.qty_milli')/1000.0,'EA','Stock Checker V6 minimum-stock recommendation'
 FROM branch_stock_orders o JOIN json_each(?) j JOIN catalogue_products p ON p.id=json_extract(j.value,'$.product_id')
 WHERE o.stock_order_number=? AND o.branch_workspace=? AND o.requested_by_email=? AND o.status='Sent to Warehouse'
 AND NOT EXISTS (SELECT 1 FROM branch_stock_order_lines l WHERE l.order_id=o.id)`;
