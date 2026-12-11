import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {disposition,updateSql,oldAuthor,author,prefix} from "../scripts/catalogue-photo-batch-policy.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("photo batch is curated and verifies R2 bytes before assigning",()=>{
 const entries=JSON.parse(read("data/catalogue-photo-batch-01.json"));
 assert.equal(entries.length,15);assert.equal(new Set(entries.map(x=>x.code)).size,15);
 for(const e of entries){const u=new URL(e.url);assert.ok(e.names.length);assert.equal(u.protocol,"https:");assert.ok(["hamiltonsbrush.co.za","lawnstar.co.za","kwikbuildcement.co.za"].includes(u.hostname));assert.ok(u.pathname.startsWith("/wp-content/uploads/"));}
 const s=read("scripts/apply-catalogue-photo-batch-01.mjs");
 assert.match(s,/\["r2","object","put"/);assert.match(s,/\["r2","object","get"/);assert.match(s,/hash\(readFileSync\(readback\)\)!==digest/);
 assert.match(s,/verified_stored_photos:confirmed.length/);assert.match(s,/if\(confirmed.length===0\)throw Error/);
});
test("only missing images or this batch's exact external link can be changed; concurrent staff edits survive",()=>{
 const item={code:"100043",names:["CEMENT 32.5 KBC"],url:"https://example.invalid/photo.png"};
 const row={id:1,code:item.code,name:item.names[0],image_key:"external:"+item.url,updated_by:oldAuthor,updated_at:"old"};
 assert.equal(disposition(row,item),"eligible");assert.equal(disposition({...row,updated_by:"staff"},item),"existing photo preserved");assert.equal(disposition({...row,image_key:"static:/own.png"},item),"existing photo preserved");assert.equal(disposition({...row,name:"different"},item),"name/code mismatch");
 const db=new DatabaseSync(":memory:");
 db.exec("CREATE TABLE catalogue_products(id INTEGER PRIMARY KEY,code TEXT,name TEXT,image_key TEXT,image_name TEXT,image_type TEXT,image_size INTEGER,updated_by TEXT,updated_at TEXT,active INTEGER);");
 db.prepare("INSERT INTO catalogue_products VALUES(?,?,?,?,?,?,?, ?,?,1)").run(1,row.code,row.name,row.image_key,"old.png","image/png",600,row.updated_by,row.updated_at);
 const key=prefix+"1/"+"a".repeat(64)+".png";
 const sql=updateSql(row,item,key,"image/png",700,"source.png");
 db.exec("UPDATE catalogue_products SET updated_at='staff-change',image_key='catalogue/manual.png'");
 db.exec(sql);assert.equal(db.prepare("SELECT image_key FROM catalogue_products").get().image_key,"catalogue/manual.png");
 db.prepare("UPDATE catalogue_products SET image_key=?,updated_at=?").run(row.image_key,row.updated_at);
 db.exec(sql);assert.equal(db.prepare("SELECT image_key,updated_by FROM catalogue_products").get().image_key,key);assert.equal(db.prepare("SELECT updated_by FROM catalogue_products").get().updated_by,author);db.close();
});
