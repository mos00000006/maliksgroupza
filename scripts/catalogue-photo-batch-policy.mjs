// Exact match and optimistic concurrency guard for the curated photo batch.
export const q=value=>"'"+String(value??"").replaceAll("'","''")+"'";
export const oldAuthor="system:catalogue-photo-batch-01";
export const author="system:catalogue-photo-batch-01-r2";
export const prefix="catalogue/supplier-batch-01/";
export function disposition(row,item){
 if(String(row.code).trim().toLowerCase()!==item.code.trim().toLowerCase()||!item.names.some(n=>n.trim().toLowerCase()===String(row.name).trim().toLowerCase()))return "name/code mismatch";
 const key=String(row.image_key??"").trim();
 if(key.startsWith(prefix))return "stored";
 if(["","static:","external:","none","null","undefined"].includes(key.toLowerCase()))return "eligible";
 if(row.updated_by===oldAuthor&&key==="external:"+item.url)return "eligible";
 return "existing photo preserved";
}
export function updateSql(row,item,key,mime,size,filename){
 if(disposition(row,item)!=="eligible"||!Number.isSafeInteger(row.id)||row.id<1||!key.startsWith(prefix)||!Number.isSafeInteger(size)||size<512)throw Error("Invalid photo assignment");
 return `UPDATE catalogue_products SET image_key=${q(key)},image_name=${q(filename)},image_type=${q(mime)},image_size=${size},updated_by=${q(author)},updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE active=1 AND id=${row.id} AND code=${q(row.code)} AND name=${q(row.name)} AND coalesce(image_key,'')=${q(row.image_key)} AND coalesce(updated_by,'')=${q(row.updated_by)} AND coalesce(updated_at,'')=${q(row.updated_at)};`;
}
