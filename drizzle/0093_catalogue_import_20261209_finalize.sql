-- Preserve all existing active AND inactive products. Same code takes precedence,
-- then the same normalized name; different dimensions/pack sizes retain their identifiers.
UPDATE catalogue_import_20261209 AS i
SET status='existing_code',matched_product_id=(SELECT p.id FROM catalogue_products p WHERE lower(trim(p.code))=lower(trim(i.code)) ORDER BY p.active DESC,p.id LIMIT 1)
WHERE status='pending' AND EXISTS(SELECT 1 FROM catalogue_products p WHERE lower(trim(p.code))=lower(trim(i.code)));
UPDATE catalogue_import_20261209 AS i
SET status='existing_name',matched_product_id=(SELECT p.id FROM catalogue_products p WHERE lower(trim(replace(replace(replace(replace(p.name,char(9),' '),'  ',' '),'  ',' '),'  ',' ')))=i.name_key ORDER BY p.active DESC,p.id LIMIT 1)
WHERE status='pending' AND EXISTS(SELECT 1 FROM catalogue_products p WHERE lower(trim(replace(replace(replace(replace(p.name,char(9),' '),'  ',' '),'  ',' '),'  ',' ')))=i.name_key);
-- Select one representative per normalized source name AFTER filtering existing codes.
UPDATE catalogue_import_20261209 AS i SET status='duplicate_source_name'
WHERE status='pending' AND EXISTS(SELECT 1 FROM catalogue_import_20261209 earlier WHERE earlier.name_key=i.name_key AND earlier.line_no<i.line_no AND earlier.status IN ('pending','duplicate_source_name','existing_name','existing_code'));
INSERT INTO catalogue_products(code,name,description,category,image_name,image_type,image_size,image_key,active,created_by,created_at,updated_by,updated_at)
SELECT code,name,name,category,'','',0,'',1,'system:touch365-20261209-import',strftime('%Y-%m-%dT%H:%M:%fZ','now'),'system:touch365-20261209-import',strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM catalogue_import_20261209 i WHERE i.status='pending' AND NOT EXISTS(SELECT 1 FROM catalogue_products p WHERE lower(trim(p.code))=lower(trim(i.code)))
ORDER BY line_no;
UPDATE catalogue_import_20261209 AS i SET status='added',matched_product_id=(SELECT p.id FROM catalogue_products p WHERE p.code=i.code)
WHERE status='pending' AND EXISTS(SELECT 1 FROM catalogue_products p WHERE p.code=i.code AND p.created_by='system:touch365-20261209-import');
-- Any residual pending row must be investigated; it is not counted as imported.
