// Store validated, curated source images in the Hub's existing private R2 bucket.
// Never replace staff-uploaded photos or unrelated external references.
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {q,author,prefix,disposition,updateSql} from "./catalogue-photo-batch-policy.mjs";
const manifest=JSON.parse(readFileSync(new URL("../data/catalogue-photo-batch-01.json",import.meta.url),"utf8"));
const hosts=new Set(["hamiltonsbrush.co.za","lawnstar.co.za","kwikbuildcement.co.za"]);
const validUrl=value=>{const u=new URL(value);return u.protocol==="https:"&&hosts.has(u.hostname)&&!u.port&&!u.username&&!u.password&&u.pathname.startsWith("/wp-content/uploads/")&&/\.(jpg|jpeg|png)$/i.test(u.pathname);};
const seen=new Set();
for(const m of manifest){
 if(!m.code||seen.has(m.code)||!Array.isArray(m.names)||!m.names.length||m.names.some(n=>typeof n!=="string"||!n.trim())||!validUrl(m.url)||typeof m.source_page!=="string")throw Error("Invalid or duplicate manifest entry");
 seen.add(m.code);
}
const config=".deploy/wrangler.jsonc";
const parsed=JSON.parse(readFileSync(config,"utf8"));
const buckets=parsed.r2_buckets?.filter(b=>b.binding==="BUCKET")||[];
if(buckets.length!==1||buckets[0].bucket_name!=="maliks-group-hub-files")throw Error("Unexpected Hub image storage binding.");
const bucket=buckets[0].bucket_name;
const wrangler=args=>execFileSync("npx",["--no-install","wrangler",...args],{encoding:"utf8",stdio:["ignore","pipe","pipe"],timeout:90000,maxBuffer:4*1024*1024});
function query(sql){
 const result=JSON.parse(wrangler(["d1","execute","maliks-group-hub-db","--remote","--config",config,"--json","--command",sql]));
 if(!Array.isArray(result)||result.some(r=>!r.success||!Array.isArray(r.results)))throw Error("D1 query did not return successful results.");
 return result.flatMap(r=>r.results);
}
const columns="id,code,name,image_key,updated_by,updated_at";
const codes=manifest.map(m=>q(m.code.trim().toLowerCase())).join(",");
const loadRows=()=>query(`SELECT ${columns} FROM catalogue_products WHERE active=1 AND lower(trim(code)) IN (${codes}) ORDER BY id`);
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const folder=mkdtempSync(join(tmpdir(),"catalogue-photo-"));
const results=[],statements=[],verified=new Map();
async function fetchPhoto(url){
 const response=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(15000),headers:{"User-Agent":"PowerBuild-Catalogue/1.0","Accept":"image/jpeg,image/png"}});
 if(!response.ok||!response.body)throw Error("HTTP "+response.status);
 const mime=(response.headers.get("content-type")||"").split(";")[0].toLowerCase();
 if(!["image/jpeg","image/png"].includes(mime))throw Error("Non-raster image response");
 const reader=response.body.getReader();let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8*1024*1024){await reader.cancel();throw Error("Image exceeds size limit");}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 const bytes=Buffer.concat(chunks);
 if(size<512||!(mime==="image/jpeg"?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))))throw Error("Image signature check failed");
 return {bytes,mime};
}
try{
 const rows=loadRows();
 for(const m of manifest){
  const matching=rows.filter(r=>String(r.code).trim().toLowerCase()===m.code.trim().toLowerCase());
  if(matching.length!==1){results.push({code:m.code,status:matching.length?"ambiguous code":"no active matching code"});continue;}
  const row=matching[0],status=disposition(row,m);
  if(status!=="eligible"){
   if(status==="stored"){
    try{
     const existing=String(row.image_key);
     const expected=existing.match(/\/([a-f0-9]{64})\.(?:jpg|png)$/)?.[1];
     if(!expected)throw Error("Unexpected stored image key");
     const readback=join(folder,row.id+"-existing");
     wrangler(["r2","object","get",bucket+"/"+existing,"--remote","--config",config,"--file",readback]);
     if(hash(readFileSync(readback))!==expected)throw Error("Stored object digest mismatch");
     verified.set(row.id,existing);results.push({code:m.code,status:"already stored and verified"});
    }catch(e){results.push({code:m.code,status:"stored object verification failed",reason:String(e.message).slice(0,300)});}
   }else results.push({code:m.code,status});
   continue;
  }
  try{
   const {bytes,mime}=await fetchPhoto(m.url);
   const extension=mime==="image/png"?"png":"jpg",digest=hash(bytes);
   const key=prefix+row.id+"/"+digest+"."+extension;
   const file=join(folder,row.id+"."+extension),readback=join(folder,row.id+"-readback."+extension);
   writeFileSync(file,bytes);
   wrangler(["r2","object","put",bucket+"/"+key,"--remote","--config",config,"--file",file,"--content-type",mime]);
   wrangler(["r2","object","get",bucket+"/"+key,"--remote","--config",config,"--file",readback]);
   if(hash(readFileSync(readback))!==digest)throw Error("Stored object digest mismatch");
   statements.push(updateSql(row,m,key,mime,bytes.length,new URL(m.url).pathname.split("/").pop()));
   verified.set(row.id,key);
   results.push({code:m.code,status:"R2 object verified; assignment prepared",bytes:bytes.length});
  }catch(e){results.push({code:m.code,status:"skipped",reason:String(e.message).slice(0,300)});}
 }
 console.log(JSON.stringify(results,null,2));
 if(statements.length){
  const sql=join(folder,"photo-assignments.sql");writeFileSync(sql,statements.join("\n")+"\n");
  console.log(wrangler(["d1","execute","maliks-group-hub-db","--remote","--config",config,"--file",sql]));
 }
 const after=loadRows();
 const confirmed=after.filter(row=>verified.get(row.id)===row.image_key&&String(row.image_key).startsWith(prefix));
 console.log(JSON.stringify({verified_stored_photos:confirmed.length,product_codes:confirmed.map(r=>r.code),new_assignments_prepared:statements.length,author},null,2));
 if(confirmed.length===0)throw Error("No catalogue product points to a verified stored photo.");
 if(confirmed.length!==verified.size)throw Error("Some prepared assignments did not match the final database state. Review product conflicts.");
}finally{rmSync(folder,{recursive:true,force:true});}
