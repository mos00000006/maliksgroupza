-- 2026-12-09 Touch365 catalogue list. Source rows are retained for an auditable insert-only import.
CREATE TABLE IF NOT EXISTS catalogue_import_20261209 (
 line_no INTEGER PRIMARY KEY, code TEXT NOT NULL, name TEXT NOT NULL, source_category TEXT NOT NULL,
 category TEXT NOT NULL, name_key TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
 matched_product_id INTEGER
);
CREATE INDEX IF NOT EXISTS catalogue_import_20261209_name_idx ON catalogue_import_20261209(name_key,line_no);
CREATE INDEX IF NOT EXISTS catalogue_products_import_code_key_idx ON catalogue_products(lower(trim(code)));
CREATE INDEX IF NOT EXISTS catalogue_products_import_name_key_idx ON catalogue_products(lower(trim(replace(replace(replace(replace(name,char(9),' '),'  ',' '),'  ',' '),'  ',' '))));
