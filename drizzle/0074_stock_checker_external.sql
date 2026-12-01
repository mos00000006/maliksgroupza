-- External POS observations are deliberately separate from stock_inventory_*.
CREATE TABLE IF NOT EXISTS stock_checker_external_imports (
 id TEXT PRIMARY KEY, branch_name TEXT NOT NULL, source TEXT NOT NULL,
 external_branch TEXT NOT NULL, as_of TEXT NOT NULL, imported_at TEXT NOT NULL,
 imported_by TEXT NOT NULL, row_count INTEGER NOT NULL CHECK(row_count BETWEEN 1 AND 250),
 fingerprint TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS stock_checker_external_lines (
 import_id TEXT NOT NULL REFERENCES stock_checker_external_imports(id),
 catalogue_product_id INTEGER NOT NULL REFERENCES catalogue_products(id),
 external_code TEXT NOT NULL, catalogue_code TEXT NOT NULL,
 qty_milli INTEGER NOT NULL CHECK(qty_milli BETWEEN -1000000000 AND 1000000000),
 PRIMARY KEY(import_id,catalogue_product_id), UNIQUE(import_id,external_code)
);
CREATE INDEX IF NOT EXISTS idx_checker_external_branch ON stock_checker_external_imports(branch_name,imported_at DESC);
CREATE INDEX IF NOT EXISTS idx_checker_external_product ON stock_checker_external_lines(catalogue_product_id,import_id);
CREATE TRIGGER IF NOT EXISTS checker_external_validate_product
BEFORE INSERT ON stock_checker_external_lines
WHEN NOT EXISTS(SELECT 1 FROM catalogue_products WHERE id=NEW.catalogue_product_id AND active=1 AND lower(code)=lower(NEW.catalogue_code))
 OR (SELECT count(*) FROM catalogue_products WHERE active=1 AND lower(code)=lower(NEW.catalogue_code))<>1
BEGIN SELECT RAISE(ABORT,'External product mapping changed'); END;
