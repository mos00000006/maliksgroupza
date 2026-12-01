-- Sales history is analytical only; it never posts inventory or purchase orders.
CREATE TABLE IF NOT EXISTS stock_checker_sales_imports (
 seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, branch_name TEXT NOT NULL,
 period TEXT NOT NULL, source TEXT NOT NULL, imported_at TEXT NOT NULL, imported_by TEXT NOT NULL,
 row_count INTEGER NOT NULL CHECK(row_count BETWEEN 1 AND 100), fingerprint TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS stock_checker_sales_lines (
 import_id TEXT NOT NULL REFERENCES stock_checker_sales_imports(id), catalogue_product_id INTEGER NOT NULL REFERENCES catalogue_products(id),
 catalogue_code TEXT NOT NULL, supplier TEXT NOT NULL, months TEXT NOT NULL CHECK(json_valid(months) AND json_array_length(months)=13),
 total_milli INTEGER NOT NULL, negative_months INTEGER NOT NULL CHECK(negative_months BETWEEN 0 AND 13), PRIMARY KEY(import_id,catalogue_product_id)
);
CREATE INDEX IF NOT EXISTS idx_checker_sales_period ON stock_checker_sales_imports(branch_name,period,seq DESC);
CREATE INDEX IF NOT EXISTS idx_checker_sales_product ON stock_checker_sales_lines(catalogue_product_id,import_id);
CREATE TRIGGER IF NOT EXISTS checker_sales_validate_product BEFORE INSERT ON stock_checker_sales_lines
WHEN NOT EXISTS(SELECT 1 FROM catalogue_products WHERE id=NEW.catalogue_product_id AND active=1 AND lower(code)=lower(NEW.catalogue_code))
 OR (SELECT count(*) FROM catalogue_products WHERE active=1 AND lower(code)=lower(NEW.catalogue_code))<>1
BEGIN SELECT RAISE(ABORT,'Sales product mapping changed'); END;
