// Read-only stock checker. Missing balances must never be interpreted as zero.
export const searchSql = `SELECT id,code,name,category,source_sku FROM catalogue_products
 WHERE active=1 AND (instr(lower(code),?)>0 OR instr(lower(name),?)>0 OR instr(lower(source_sku),?)>0)
 ORDER BY CASE WHEN lower(code)=? THEN 0 WHEN lower(source_sku)=? THEN 1 ELSE 2 END,name,id LIMIT 41`;
export const comparisonSql = `SELECT w.name AS branch_name,w.type AS branch_type,
 coalesce(c.active,0) AS ledger_active,b.qty_milli,b.initialized_at,
 (SELECT m.posted_at FROM stock_inventory_movements m WHERE m.branch_name=w.name AND m.catalogue_product_id=? ORDER BY m.id DESC LIMIT 1) AS last_movement_at
 FROM workspaces w LEFT JOIN stock_inventory_branches c ON c.branch_name=w.name
 LEFT JOIN stock_inventory_balances b ON b.branch_name=w.name AND b.catalogue_product_id=?
 WHERE w.active=1 AND w.name IN (SELECT value FROM json_each(?)) ORDER BY w.name`;

// Scanned values must match a catalogue reference exactly; never guess from a substring.
export const barcodeSql = `SELECT id,code,name,category,source_sku FROM catalogue_products WHERE active=1 AND (lower(code)=? OR lower(source_sku)=?) ORDER BY name,id LIMIT 41`;
