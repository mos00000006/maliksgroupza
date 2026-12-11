import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("photo batch source links are curated and scoped to exact product variants",()=>{
 const entries=JSON.parse(read("data/catalogue-photo-batch-01.json"));
 assert.equal(entries.length,15);assert.equal(new Set(entries.map(x=>x.code)).size,15);
 for(const e of entries){assert.ok(e.names.length);const u=new URL(e.url);assert.equal(u.protocol,"https:");assert.ok(["hamiltonsbrush.co.za","lawnstar.co.za","kwikbuildcement.co.za"].includes(u.hostname));assert.ok(u.pathname.startsWith("/wp-content/uploads/"));assert.ok(e.source_page.startsWith("https://"));}
 const s=read("scripts/apply-catalogue-photo-batch-01.mjs");
 assert.match(s,/WHERE active=1 AND lower\(trim\(code\)\)=lower/);
 assert.match(s,/lower\(trim\(name\)\) IN/);
 assert.match(s,/length\(trim\(coalesce\(image_key/);
 assert.match(s,/if\(!statements.length\)throw Error/);
 assert.doesNotMatch(s,/DELETE FROM|INSERT INTO catalogue_products/);
});
