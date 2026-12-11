// Source-curated batches only. No guessing product image URLs and no broad scraping.
import {readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
const manifest=JSON.parse(readFileSync(new URL("../data/catalogue-photo-batch-01.json",import.meta.url),"utf8"));
const hosts=new Set(["hamiltonsbrush.co.za","lawnstar.co.za","kwikbuildcement.co.za"]);
const q=v=>"'"+String(v).replaceAll("'","''")+"'";
const validUrl=value=>{const u=new URL(value);return u.protocol==="https:"&&hosts.has(u.hostname)&&!u.port&&!u.username&&!u.password&&u.pathname.startsWith("/wp-content/uploads/")&&/\.(jpg|jpeg|png)$/i.test(u.pathname);};
const author="system:catalogue-photo-batch-01";
const seen=new Set();
for(const m of manifest){
 if(!m.code||seen.has(m.code)||!Array.isArray(m.names)||!m.names.length||m.names.some(n=>typeof n!=="string"||!n.trim())||!validUrl(m.url)||typeof m.source_page!=="string")throw Error("Invalid or duplicate manifest entry");
 seen.add(m.code);
}
const statements=[],results=[];
const missing="(length(trim(coalesce(image_key,'')))=0 OR lower(trim(image_key)) IN ('static:','external:','none','null','undefined'))";
for(const m of manifest){
 try{
  const response=await fetch(m.url,{redirect:"error",signal:AbortSignal.timeout(15000),headers:{"User-Agent":"PowerBuild-Catalogue/1.0","Accept":"image/jpeg,image/png"}});
  if(!response.ok||!response.body)throw Error("HTTP "+response.status);
  const mime=(response.headers.get("content-type")||"").split(";")[0].toLowerCase();
  if(!["image/jpeg","image/png"].includes(mime))throw Error("Non-raster image response");
  const reader=response.body.getReader();let size=0;const chunks=[];
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8*1024*1024){await reader.cancel();throw Error("Image exceeds size limit");}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
  const bytes=Buffer.concat(chunks);
  if(size<512||!(mime==="image/jpeg"?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))))throw Error("Image signature check failed");
  const filename=new URL(m.url).pathname.split("/").pop();
  const names=m.names.map(n=>q(n.trim().toLowerCase())).join(",");
  statements.push(`UPDATE catalogue_products SET image_key=${q("external:"+m.url)},image_name=${q(filename)},image_type=${q(mime)},image_size=${size},updated_by=${q(author)},updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE active=1 AND lower(trim(code))=lower(${q(m.code)}) AND lower(trim(name)) IN (${names}) AND ${missing};`);
  results.push({code:m.code,status:"source image accessible",bytes:size});
 }catch(error){results.push({code:m.code,status:"skipped",reason:String(error.message||error)});}
}
console.log(JSON.stringify(results,null,2));
if(!statements.length)throw Error("No candidate image passed network and raster signature checks; no catalogue rows changed.");
const sql=fileURLToPath(new URL("../.deploy/catalogue-photo-batch-01.sql",import.meta.url));
writeFileSync(sql,statements.join("\n")+"\n");
execFileSync("npx",["wrangler","d1","execute","maliks-group-hub-db","--remote","--config",".deploy/wrangler.jsonc","--file",sql],{stdio:"inherit"});
execFileSync("npx",["wrangler","d1","execute","maliks-group-hub-db","--remote","--config",".deploy/wrangler.jsonc","--command",`SELECT count(*) AS batch_01_photo_assignments FROM catalogue_products WHERE active=1 AND updated_by=${q(author)} AND image_key LIKE 'external:%';`],{stdio:"inherit"});
