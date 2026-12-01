const ref = (v,max) => typeof v==='string'&&v.trim().length>0&&v.trim().length<=max&&!/[\u0000-\u001f\u007f]/.test(v)?v.trim():null;
export function validateExternal(body,now=Date.now()){
 const source=ref(body.source,40)?.toUpperCase(),external_branch=ref(body.external_branch,80),as_of=body.as_of;
 if(!source||!external_branch||typeof as_of!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(as_of)||!Number.isFinite(Date.parse(as_of))||new Date(as_of).toISOString()!==as_of||Date.parse(as_of)>now+300000)throw Error('Enter source, external branch reference and a valid report timestamp (not in the future).');
 if(!Array.isArray(body.lines)||body.lines.length<1||body.lines.length>250)throw Error('Import 1–250 rows per batch.');
 const lines=body.lines.map((l,i)=>{const external_code=ref(l?.external_code,80),catalogue_code=ref(l?.catalogue_code,80),qty_milli=l?.qty_milli;if(!external_code||!catalogue_code||!Number.isSafeInteger(qty_milli)||Math.abs(qty_milli)>1e9)throw Error(`Invalid code or quantity on row ${i+1}.`);return {external_code,catalogue_code,qty_milli};});
 if(new Set(lines.map(l=>l.external_code.toLowerCase())).size!==lines.length)throw Error('Duplicate external product code.');
 return {source,external_branch,as_of,lines};
}
export const externalMappingSql=`SELECT CAST(j.key AS INTEGER) AS line_index,p.id,p.code,p.name FROM json_each(?) j JOIN catalogue_products p ON lower(p.code)=lower(json_extract(j.value,'$.catalogue_code')) AND p.active=1 ORDER BY line_index,p.id`;
export function resolveExternal(lines,matches){
 const byIndex=new Map();for(const m of matches){const a=byIndex.get(m.line_index)||[];a.push(m);byIndex.set(m.line_index,a);}
 const mapped=lines.map((l,i)=>{const a=byIndex.get(i)||[];if(a.length!==1)throw Error(`Row ${i+1}: ${l.catalogue_code} ${a.length?'is ambiguous':'does not match an active catalogue code'}.`);return {...l,catalogue_product_id:a[0].id,name:a[0].name};});
 if(new Set(mapped.map(l=>l.catalogue_product_id)).size!==mapped.length)throw Error('Multiple rows map to the same catalogue product. Consolidate them first.');return mapped;
}
export const insertExternalLinesSql=`INSERT INTO stock_checker_external_lines(import_id,catalogue_product_id,external_code,catalogue_code,qty_milli) SELECT ?,json_extract(value,'$.catalogue_product_id'),json_extract(value,'$.external_code'),json_extract(value,'$.catalogue_code'),json_extract(value,'$.qty_milli') FROM json_each(?)`;
export const externalLookupSql=`WITH ranked AS (SELECT i.branch_name,i.source,i.external_branch,i.as_of,i.imported_at,i.id AS import_id,l.external_code,l.qty_milli,ROW_NUMBER() OVER(PARTITION BY i.branch_name,i.source,i.external_branch ORDER BY i.as_of DESC,i.imported_at DESC,i.id DESC) AS rank FROM stock_checker_external_lines l JOIN stock_checker_external_imports i ON i.id=l.import_id WHERE l.catalogue_product_id=? AND i.branch_name IN (SELECT value FROM json_each(?))) SELECT branch_name,source,external_branch,as_of,imported_at,import_id,external_code,qty_milli FROM ranked WHERE rank=1 ORDER BY branch_name,source,external_branch LIMIT 201`;
